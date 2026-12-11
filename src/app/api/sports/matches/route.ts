import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma, isDatabaseAvailable } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { SportsDataService } from "@/lib/sports/service";
import { getCacheStats } from "@/lib/sports/cache";
import type { LeagueKey, MatchStatus, SportKey } from "@/lib/sports/types";
import type { SportsProviderName } from "@/lib/env";

export async function GET(request: Request) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`matches:${ip}`, 90, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const sport = (searchParams.get("sport") || undefined) as SportKey | undefined;
  const league = (searchParams.get("league") || undefined) as LeagueKey | undefined;
  const status = (searchParams.get("status") || undefined) as MatchStatus | undefined;
  const provider = (searchParams.get("provider") || undefined) as SportsProviderName | undefined;
  const myTeamsOnly = searchParams.get("myTeamsOnly") === "true";

  const result = await SportsDataService.getMatches({
    sport,
    league,
    status,
    provider
  });

  let matches = result.data;
  if (myTeamsOnly) {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Sign in to filter by your favorite teams" },
        { status: 401 }
      );
    }

    let favTeamIds = new Set<string>();
    const dbUp = await isDatabaseAvailable();
    if (dbUp) {
      const favs = await prisma.favoriteTeam.findMany({
        where: { userId: session.user.id },
        select: { teamId: true, teamName: true }
      });
      favTeamIds = new Set(favs.map((f) => f.teamId.toLowerCase()));
    }
    matches = matches.filter(
      (m) =>
        favTeamIds.has(m.homeTeam.id.toLowerCase()) ||
        favTeamIds.has(m.awayTeam.id.toLowerCase())
    );
  }

  return NextResponse.json({
    matches,
    cacheStatus: result.cacheStatus,
    cacheStats: getCacheStats()
  });
}

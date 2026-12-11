import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { SportsDataService } from "@/lib/sports/service";
import type { LeagueKey } from "@/lib/sports/types";

export async function GET(request: Request) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`standings:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const league = (searchParams.get("league") || "epl") as LeagueKey;
  const result = await SportsDataService.getStandings(league);

  return NextResponse.json({
    league,
    standings: result.data,
    cacheStatus: result.cacheStatus
  });
}

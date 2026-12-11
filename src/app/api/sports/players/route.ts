import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { SportsDataService } from "@/lib/sports/service";
import type { SportKey } from "@/lib/sports/types";

export async function GET(request: Request) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`players:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const sport = (searchParams.get("sport") || undefined) as SportKey | undefined;
  const teamName = searchParams.get("teamName") || undefined;
  const query = searchParams.get("q") || undefined;

  const result = await SportsDataService.getPlayers({ sport, teamName, query });

  return NextResponse.json({
    players: result.data,
    cacheStatus: result.cacheStatus
  });
}

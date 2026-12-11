import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { SportsDataService } from "@/lib/sports/service";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`match-detail:${ip}`, 100, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const { id } = await context.params;
  const result = await SportsDataService.getMatchDetail(id);
  if (!result.data) {
    return NextResponse.json({ error: "Match not found" }, { status: 404 });
  }

  return NextResponse.json({
    match: result.data,
    cacheStatus: result.cacheStatus
  });
}

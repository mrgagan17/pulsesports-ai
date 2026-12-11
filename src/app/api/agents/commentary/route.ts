import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  analyzeMatchMomentumById,
  getRecentMomentumInsights
} from "@/lib/agents/momentum-agent";

const commentarySchema = z.object({
  matchId: z.string().min(1)
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const matchId = searchParams.get("matchId") ?? undefined;
  return NextResponse.json({
    insights: getRecentMomentumInsights(matchId)
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Sign in to trigger AI commentary analysis" },
      { status: 401 }
    );
  }

  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`agent-momentum:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = commentarySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "matchId is required" }, { status: 400 });
    }
    const insight = await analyzeMatchMomentumById(parsed.data.matchId);
    return NextResponse.json({ insight });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Momentum analysis failed" },
      { status: 500 }
    );
  }
}

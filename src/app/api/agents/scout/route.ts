import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma, isDatabaseAvailable } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { runScoutAgent } from "@/lib/agents/scout-agent";

const scoutBodySchema = z.object({
  matchId: z.string().min(1)
});

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Sign in to view AI Scout Briefings" },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const matchId = searchParams.get("matchId");
  if (!matchId) {
    return NextResponse.json({ error: "matchId is required" }, { status: 400 });
  }

  const dbUp = await isDatabaseAvailable();
  if (dbUp) {
    const existing = await prisma.agentReport.findFirst({
      where: { matchId, agentType: "SCOUT_PREGAME" },
      orderBy: { createdAt: "desc" }
    });
    if (existing) {
      return NextResponse.json({ report: existing.structuredData ?? existing });
    }
  }

  const report = await runScoutAgent(matchId, session.user.id);
  return NextResponse.json({ report });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Sign in to run the AI Scout Agent" },
      { status: 401 }
    );
  }

  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`agent-scout:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = scoutBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "matchId is required" }, { status: 400 });
    }
    const report = await runScoutAgent(parsed.data.matchId, session.user.id);
    return NextResponse.json({ report });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Scout agent failed" },
      { status: 500 }
    );
  }
}

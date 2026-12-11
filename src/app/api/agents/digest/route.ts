import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma, isDatabaseAvailable } from "@/lib/prisma";
import { generateGameDayDigestForUser } from "@/lib/agents/digest-agent";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Sign in to access your Game-Day Digest" },
      { status: 401 }
    );
  }

  const userId = session.user.id;
  const dbUp = await isDatabaseAvailable();

  if (dbUp) {
    const existing = await prisma.agentReport.findFirst({
      where: { userId, agentType: "GAMEDAY_DIGEST" },
      orderBy: { createdAt: "desc" }
    });
    if (existing?.structuredData) {
      return NextResponse.json({ digest: existing.structuredData });
    }
  }

  const digest = await generateGameDayDigestForUser(userId);
  return NextResponse.json({ digest });
}

export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Sign in to generate your Game-Day Digest" },
      { status: 401 }
    );
  }

  const digest = await generateGameDayDigestForUser(session.user.id);
  return NextResponse.json({ digest });
}

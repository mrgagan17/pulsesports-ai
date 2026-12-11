import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { runScheduledDigestForAllUsers } from "@/lib/agents/digest-agent";

/**
 * Autonomous Game-Day Digest Agent (Scheduled Cron Hook).
 * Invoke via Vercel Cron, GitHub Actions, or system scheduler with:
 *   Authorization: Bearer <CRON_SECRET>
 */
export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization");
  const token = authHeader?.replace("Bearer ", "").trim();

  if (!env.cronSecret || token !== env.cronSecret) {
    return NextResponse.json({ error: "Unauthorized cron trigger" }, { status: 401 });
  }

  const result = await runScheduledDigestForAllUsers();
  return NextResponse.json({
    ok: true,
    processedUsers: result.processedUsers,
    generatedAt: new Date().toISOString()
  });
}

export async function GET(request: Request) {
  return POST(request);
}

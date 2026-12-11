import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { runSportsQueryAgent } from "@/lib/agents/query-agent";

const askSchema = z.object({
  question: z.string().min(3).max(500)
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Sign in to ask the AI Sports Analyst" },
      { status: 401 }
    );
  }

  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`agent-ask:${ip}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = askSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid question (3-500 chars)." },
        { status: 400 }
      );
    }

    const response = await runSportsQueryAgent(
      parsed.data.question,
      session.user.id
    );

    return NextResponse.json(response);
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Analyst query failed" },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import {
  resetSimulator,
  tickSimulator,
  triggerCustomSimEvent
} from "@/lib/sports/simulator";
import { SportsDataService } from "@/lib/sports/service";
import { generateMomentumCommentary } from "@/lib/agents/momentum-agent";

const simActionSchema = z.object({
  action: z.enum(["tick", "reset", "trigger"]),
  matchId: z.string().optional(),
  eventType: z
    .enum(["GOAL", "RED_CARD", "COMEBACK", "SCORING_RUN"])
    .optional()
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = simActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid simulator action" }, { status: 400 });
    }

    const { action, matchId, eventType } = parsed.data;

    if (action === "reset") {
      const matches = resetSimulator();
      SportsDataService.invalidateAll();
      return NextResponse.json({ matches, action: "reset" });
    }

    if (action === "trigger" && matchId) {
      const triggered = triggerCustomSimEvent(
        matchId,
        eventType ?? "GOAL"
      );
      if (!triggered) {
        return NextResponse.json({ error: "Match not found" }, { status: 404 });
      }
      const insight = await generateMomentumCommentary(
        triggered.match,
        triggered.event
      );
      SportsDataService.invalidateAll();
      return NextResponse.json({
        match: triggered.match,
        event: triggered.event,
        insight
      });
    }

    const ticked = tickSimulator(matchId);
    const insights = [];
    for (const item of ticked.newEvents) {
      insights.push(
        await generateMomentumCommentary(item.match, item.event)
      );
    }
    SportsDataService.invalidateAll();

    return NextResponse.json({
      updatedCount: ticked.updatedMatches.length,
      newEventsCount: ticked.newEvents.length,
      insights
    });
  } catch {
    return NextResponse.json(
      { error: "Simulator action failed" },
      { status: 500 }
    );
  }
}

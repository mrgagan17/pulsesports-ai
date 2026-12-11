import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { AgentType, AlertType, Prisma } from "@prisma/client";
import { prisma, isDatabaseAvailable } from "@/lib/prisma";
import { SportsDataService } from "@/lib/sports/service";
import type {
  LiveMomentumInsight,
  MatchDetail,
  PlayEvent
} from "@/lib/sports/types";
import { resolveAgentModel } from "./llm";

const globalMomentum = globalThis as unknown as {
  __momentumInsights?: Map<string, LiveMomentumInsight[]>;
};

const insightCache =
  globalMomentum.__momentumInsights ?? new Map<string, LiveMomentumInsight[]>();
globalMomentum.__momentumInsights = insightCache;

export function getRecentMomentumInsights(matchId?: string): LiveMomentumInsight[] {
  if (matchId) {
    return insightCache.get(matchId) ?? [];
  }
  return Array.from(insightCache.values())
    .flat()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 15);
}

/**
 * Detects whether a play-by-play event represents a true tactical momentum shift.
 */
export function isMomentumTriggerEvent(event: PlayEvent): boolean {
  if (event.isMomentumShift) return true;
  return (
    event.type === "GOAL" ||
    event.type === "PENALTY_GOAL" ||
    event.type === "RED_CARD" ||
    event.type === "SCORING_RUN" ||
    event.type === "TOUCHDOWN"
  );
}

/**
 * Live Commentary & Momentum Agent (In-Game):
 * Generates concise tactical insights (not raw score repeats) when momentum shifts.
 */
export async function generateMomentumCommentary(
  match: MatchDetail,
  triggerEvent?: PlayEvent
): Promise<LiveMomentumInsight> {
  const event = triggerEvent ?? match.events[0];
  const { model } = await resolveAgentModel();

  const latestProb = match.winProbability[match.winProbability.length - 1];
  const prevProb = match.winProbability[Math.max(0, match.winProbability.length - 2)];
  const delta =
    latestProb && prevProb
      ? Math.abs(latestProb.homeWinPct - prevProb.homeWinPct)
      : 12;

  const fallbackInsight = event
    ? `${event.teamName} seize tactical leverage at ${event.minuteOrClock} (${match.homeTeam.abbreviation} ${match.homeScore}-${match.awayScore} ${match.awayTeam.abbreviation}). Win probability swung ${delta}% — expect the trailing side to push their line higher and open transition lanes.`
    : `${match.momentumReason ?? "Balanced tactical phase"} (${match.homeTeam.abbreviation} ${match.homeScore}-${match.awayScore} ${match.awayTeam.abbreviation}).`;

  let insightText = fallbackInsight;

  if (model) {
    try {
      const response = await model.invoke([
        new SystemMessage(
          "You are a Live Sports Momentum & Tactical Commentary Agent. Write 2 crisp, insightful tactical sentences explaining WHY this moment changes the match dynamics. Never just repeat the score."
        ),
        new HumanMessage(
          `Match: ${match.homeTeam.name} ${match.homeScore} - ${match.awayScore} ${match.awayTeam.name} (${match.clock}).
Event: ${event?.title ?? match.momentumReason ?? "Momentum swing"} — ${event?.description ?? ""}.
Win Prob Swing: ${prevProb?.homeWinPct ?? 50}% -> ${latestProb?.homeWinPct ?? 50}% home.`
        )
      ]);
      if (typeof response.content === "string" && response.content.trim()) {
        insightText = response.content.trim();
      }
    } catch {
      // Fallback already prepared
    }
  }

  const severity: LiveMomentumInsight["severity"] =
    event?.type === "RED_CARD" || delta >= 15
      ? "HIGH"
      : event?.isMomentumShift
        ? "MEDIUM"
        : "INFO";

  const insight: LiveMomentumInsight = {
    matchId: match.id,
    headline: event?.title ?? match.momentumReason ?? "Tactical Momentum Update",
    insight: insightText,
    impactTeam: event?.teamName ?? match.homeTeam.name,
    severity,
    clock: event?.minuteOrClock ?? match.clock,
    createdAt: new Date().toISOString()
  };

  const existing = insightCache.get(match.id) ?? [];
  insightCache.set(match.id, [insight, ...existing].slice(0, 12));

  const dbUp = await isDatabaseAvailable();
  if (dbUp) {
    await prisma.agentReport
      .create({
        data: {
          matchId: match.id,
          agentType: AgentType.LIVE_MOMENTUM,
          title: insight.headline,
          summary: insight.insight,
          contentMarkdown: `**${insight.clock} — ${insight.headline}**\n\n${insight.insight}`,
          structuredData: insight as unknown as Prisma.InputJsonValue,
          modelUsed: model ? "llm-live-momentum" : "deterministic-momentum"
        }
      })
      .catch(() => {});

    // Log alert for users who saved this match or favorited either team
    const subscribers = await prisma.favoriteTeam
      .findMany({
        where: {
          OR: [
            { teamId: match.homeTeam.id },
            { teamId: match.awayTeam.id }
          ]
        },
        select: { userId: true }
      })
      .catch(() => []);

    const uniqueUserIds = Array.from(new Set(subscribers.map((s) => s.userId)));
    for (const userId of uniqueUserIds) {
      await prisma.alertLog
        .create({
          data: {
            userId,
            matchId: match.id,
            alertType:
              event?.type === "GOAL" || event?.type === "TOUCHDOWN"
                ? AlertType.SCORE_CHANGE
                : AlertType.MOMENTUM_SHIFT,
            title: `${match.homeTeam.abbreviation} ${match.homeScore}-${match.awayScore} ${match.awayTeam.abbreviation} • ${insight.headline}`,
            message: insight.insight,
            metadata: { clock: insight.clock, severity: insight.severity }
          }
        })
        .catch(() => {});
    }
  }

  return insight;
}

export async function analyzeMatchMomentumById(matchId: string) {
  const detail = (await SportsDataService.getMatchDetail(matchId)).data;
  if (!detail) throw new Error(`Match ${matchId} not found`);
  return generateMomentumCommentary(detail);
}

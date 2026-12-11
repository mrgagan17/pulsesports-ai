import { AIMessage, HumanMessage, SystemMessage } from "@langchain/core/messages";
import { MessagesAnnotation, StateGraph } from "@langchain/langgraph";
import { ToolNode, toolsCondition } from "@langchain/langgraph/prebuilt";
import { AgentType, Prisma } from "@prisma/client";
import { prisma, isDatabaseAvailable } from "@/lib/prisma";
import { SportsDataService } from "@/lib/sports/service";
import type { MatchDetail } from "@/lib/sports/types";
import { resolveAgentModel } from "./llm";
import { SCOUT_TOOLS } from "./tools";

export interface ScoutBriefingResult {
  matchId: string;
  title: string;
  summary: string;
  contentMarkdown: string;
  keyMatchups: string[];
  xFactorPlayers: { name: string; team: string; reason: string }[];
  tacticalPrediction: string;
  modelUsed: string;
  toolsCalled: string[];
  createdAt: string;
}

async function runDeterministicScout(match: MatchDetail): Promise<ScoutBriefingResult> {
  const [homeForm, awayForm, h2h, homePlayers, awayPlayers] = await Promise.all([
    SportsDataService.getTeamForm(match.homeTeam.name),
    SportsDataService.getTeamForm(match.awayTeam.name),
    SportsDataService.getHeadToHead(match.homeTeam.name, match.awayTeam.name),
    SportsDataService.getPlayers({ teamName: match.homeTeam.name }),
    SportsDataService.getPlayers({ teamName: match.awayTeam.name })
  ]);

  const homeInjuries = SportsDataService.getInjuries(match.homeTeam.name);
  const awayInjuries = SportsDataService.getInjuries(match.awayTeam.name);

  const homeTop = homePlayers.data[0];
  const awayTop = awayPlayers.data[0];

  const xFactors = [
    {
      name: homeTop?.name ?? match.homeLineup[0]?.name ?? `${match.homeTeam.shortName} #10`,
      team: match.homeTeam.shortName,
      reason: homeTop
        ? `Averaging ${homeTop.seasonStats.goalsOrPpg} (${homeTop.seasonStats.keyMetricLabel}: ${homeTop.seasonStats.keyMetricValue}) with ${homeTop.seasonStats.rating} season rating.`
        : "Primary creative hub in transition and set-piece delivery."
    },
    {
      name: awayTop?.name ?? match.awayLineup[0]?.name ?? `${match.awayTeam.shortName} #9`,
      team: match.awayTeam.shortName,
      reason: awayTop
        ? `Posting ${awayTop.seasonStats.goalsOrPpg} and ${awayTop.seasonStats.assistsOrApg} assists/apg across ${awayTop.seasonStats.appearances} appearances.`
        : "Biggest counter-attacking threat against a high defensive line."
    }
  ];

  const keyMatchups = [
    `${match.homeTeam.shortName} Form (${homeForm.recentForm.join("-")}) vs ${match.awayTeam.shortName} Form (${awayForm.recentForm.join("-")})`,
    `Half-space progression: ${xFactors[0].name} targeting space behind ${match.awayTeam.shortName}'s fullbacks/perimeter`,
    `Availability watch: ${
      homeInjuries.length + awayInjuries.length > 0
        ? [...homeInjuries, ...awayInjuries]
            .map((i) => `${i.playerName} (${i.status})`)
            .join(", ")
        : "Both squads near full strength"
    }`
  ];

  const h2hLine = h2h.length
    ? `Recent H2H: ${h2h[0].homeTeam} ${h2h[0].homeScore}-${h2h[0].awayScore} ${h2h[0].awayTeam} (${h2h[0].date}).`
    : "First competitive meeting in current sample.";

  const tacticalPrediction =
    (homeForm.leagueRank ?? 99) <= (awayForm.leagueRank ?? 99)
      ? `${match.homeTeam.shortName} hold slight territorial edge at ${match.venue}; expect tight margins decided in the final 25 minutes.`
      : `${match.awayTeam.shortName} carry higher table momentum; ${match.homeTeam.shortName} must control transition tempo early.`;

  const contentMarkdown = [
    `### Pre-Match Tactical Briefing: ${match.homeTeam.name} vs ${match.awayTeam.name}`,
    `**League:** ${match.leagueName} • **Venue:** ${match.venue}`,
    "",
    `#### 1. Form & Table Trajectory`,
    `- **${match.homeTeam.name}** (#${homeForm.leagueRank ?? "-"}): Recent 5 = \`${homeForm.recentForm.join("-")}\` (${homeForm.record ?? "N/A"})`,
    `- **${match.awayTeam.name}** (#${awayForm.leagueRank ?? "-"}): Recent 5 = \`${awayForm.recentForm.join("-")}\` (${awayForm.record ?? "N/A"})`,
    `- ${h2hLine}`,
    "",
    `#### 2. Key Tactical Matchups`,
    ...keyMatchups.map((m) => `- ${m}`),
    "",
    `#### 3. Predicted X-Factor Players`,
    ...xFactors.map((x) => `- **${x.name}** (${x.team}): ${x.reason}`),
    "",
    `#### 4. Tactical Projection`,
    tacticalPrediction
  ].join("\n");

  return {
    matchId: match.id,
    title: `Scout Briefing: ${match.homeTeam.shortName} vs ${match.awayTeam.shortName}`,
    summary: tacticalPrediction,
    contentMarkdown,
    keyMatchups,
    xFactorPlayers: xFactors,
    tacticalPrediction,
    modelUsed: "sportsai-deterministic-scout",
    toolsCalled: ["getTeamForm", "getHeadToHead", "getPlayerStats", "getInjuries"],
    createdAt: new Date().toISOString()
  };
}

/**
 * Scout & Match Analyst Agent (Pre-Game)
 * Uses LangGraph StateGraph with tool calling (getTeamForm, getHeadToHead, getPlayerStats, getInjuries).
 */
export async function runScoutAgent(
  matchId: string,
  userId?: string
): Promise<ScoutBriefingResult> {
  const matchRes = await SportsDataService.getMatchDetail(matchId);
  const match = matchRes.data;
  if (!match) {
    throw new Error(`Match ${matchId} not found`);
  }

  const { model, providerLabel } = await resolveAgentModel();
  let result: ScoutBriefingResult;

  if (model && typeof model.bindTools === "function") {
    try {
      const boundModel = model.bindTools(SCOUT_TOOLS);
      const toolNode = new ToolNode(SCOUT_TOOLS);

      const graph = new StateGraph(MessagesAnnotation)
        .addNode("agent", async (state) => {
          const response = await boundModel.invoke(state.messages);
          return { messages: [response] };
        })
        .addNode("tools", toolNode)
        .addEdge("__start__", "agent")
        .addConditionalEdges("agent", toolsCondition)
        .addEdge("tools", "agent")
        .compile();

      const prompt = new HumanMessage(
        `Generate a Pre-Match Tactical Briefing for ${match.homeTeam.name} vs ${match.awayTeam.name} (${match.leagueName}, venue: ${match.venue}).
Call getTeamForm for both teams, getHeadToHead, getPlayerStats, and getInjuries before answering.
Respond with sections:
1. Form & Table Trajectory
2. Key Matchups
3. X-Factor Players
4. Tactical Prediction`
      );

      const output = await graph.invoke({
        messages: [
          new SystemMessage(
            "You are an elite Sports Scout & Tactical Analyst AI. Always gather live data via tools before synthesizing."
          ),
          prompt
        ]
      });

      const lastMsg = output.messages[output.messages.length - 1];
      const text =
        typeof lastMsg?.content === "string"
          ? lastMsg.content
          : JSON.stringify(lastMsg?.content ?? "");

      const toolsCalled = output.messages
        .filter((m): m is AIMessage => m._getType() === "ai")
        .flatMap((m) => (m.tool_calls ?? []).map((tc) => tc.name));

      const base = await runDeterministicScout(match);
      result = {
        ...base,
        contentMarkdown: text || base.contentMarkdown,
        modelUsed: providerLabel,
        toolsCalled: toolsCalled.length ? Array.from(new Set(toolsCalled)) : base.toolsCalled
      };
    } catch {
      result = await runDeterministicScout(match);
    }
  } else {
    result = await runDeterministicScout(match);
  }

  // Persist report to PostgreSQL
  const dbUp = await isDatabaseAvailable();
  if (dbUp) {
    await prisma.agentReport
      .create({
        data: {
          userId: userId ?? null,
          matchId: match.id,
          agentType: AgentType.SCOUT_PREGAME,
          title: result.title,
          summary: result.summary,
          contentMarkdown: result.contentMarkdown,
          structuredData: result as unknown as Prisma.InputJsonValue,
          modelUsed: result.modelUsed
        }
      })
      .catch(() => {});
  }

  return result;
}

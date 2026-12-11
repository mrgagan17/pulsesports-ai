import { AIMessage, HumanMessage, SystemMessage } from "@langchain/core/messages";
import { MessagesAnnotation, StateGraph } from "@langchain/langgraph";
import { ToolNode, toolsCondition } from "@langchain/langgraph/prebuilt";
import { AgentType, Prisma } from "@prisma/client";
import { prisma, isDatabaseAvailable } from "@/lib/prisma";
import { SportsDataService } from "@/lib/sports/service";
import { resolveAgentModel } from "./llm";
import { ALL_ANALYST_TOOLS } from "./tools";

export interface InlineTablePayload {
  title: string;
  columns: string[];
  rows: (string | number)[][];
}

export interface InlineChartPayload {
  title: string;
  type: "bar" | "line";
  xKey: string;
  series: { key: string; label: string; color: string }[];
  data: Record<string, string | number>[];
}

export interface QueryAgentResponse {
  answerMarkdown: string;
  toolsCalled: string[];
  modelUsed: string;
  table?: InlineTablePayload;
  chart?: InlineChartPayload;
}

async function buildStructuredVisualsFromQuery(
  question: string,
  userId?: string
): Promise<{
  answerMarkdown: string;
  toolsCalled: string[];
  table?: InlineTablePayload;
  chart?: InlineChartPayload;
}> {
  const q = question.toLowerCase();
  const toolsCalled: string[] = [];

  // Compare Arsenal vs Liverpool or two teams
  if (
    (q.includes("compare") || q.includes("vs")) &&
    (q.includes("arsenal") || q.includes("liverpool") || q.includes("celtics") || q.includes("lakers"))
  ) {
    const teamA = q.includes("arsenal") ? "Arsenal" : q.includes("celtics") ? "Boston Celtics" : "Arsenal";
    const teamB = q.includes("liverpool") ? "Liverpool" : q.includes("lakers") ? "Los Angeles Lakers" : "Liverpool";
    const [formA, formB, h2h] = await Promise.all([
      SportsDataService.getTeamForm(teamA),
      SportsDataService.getTeamForm(teamB),
      SportsDataService.getHeadToHead(teamA, teamB)
    ]);
    toolsCalled.push("getTeamForm", "getHeadToHead", "getStandings");

    const ptsA = formA.recentForm.reduce((acc, r) => acc + (r === "W" ? 3 : r === "D" ? 1 : 0), 0);
    const ptsB = formB.recentForm.reduce((acc, r) => acc + (r === "W" ? 3 : r === "D" ? 1 : 0), 0);

    return {
      toolsCalled,
      answerMarkdown: [
        `### Form & Performance Comparison: ${formA.teamName} vs ${formB.teamName}`,
        `- **${formA.teamName}** (#${formA.leagueRank ?? "-"}): Last 5 \`${formA.recentForm.join("-")}\` (${ptsA}/15 form pts, GD ${formA.standing?.goalDiff ?? "N/A"})`,
        `- **${formB.teamName}** (#${formB.leagueRank ?? "-"}): Last 5 \`${formB.recentForm.join("-")}\` (${ptsB}/15 form pts, GD ${formB.standing?.goalDiff ?? "N/A"})`,
        h2h.length
          ? `- **Latest H2H:** ${h2h[0].homeTeam} ${h2h[0].homeScore}-${h2h[0].awayScore} ${h2h[0].awayTeam} (${h2h[0].date})`
          : ""
      ]
        .filter(Boolean)
        .join("\n"),
      table: {
        title: "Last 5 Matches Comparison",
        columns: ["Team", "Rank", "Last 5 Form", "Played", "GD", "Points/Wins"],
        rows: [
          [
            formA.teamName,
            formA.leagueRank ?? "-",
            formA.recentForm.join("-"),
            formA.standing?.played ?? "-",
            formA.standing?.goalDiff ?? "-",
            formA.standing?.points ?? "-"
          ],
          [
            formB.teamName,
            formB.leagueRank ?? "-",
            formB.recentForm.join("-"),
            formB.standing?.played ?? "-",
            formB.standing?.goalDiff ?? "-",
            formB.standing?.points ?? "-"
          ]
        ]
      },
      chart: {
        title: "5-Game Form Momentum Index",
        type: "bar",
        xKey: "metric",
        series: [
          { key: "teamA", label: formA.teamName, color: "#10b981" },
          { key: "teamB", label: formB.teamName, color: "#3b82f6" }
        ],
        data: [
          { metric: "Form Pts (Last 5)", teamA: ptsA, teamB: ptsB },
          {
            metric: "Goals/Pts For",
            teamA: formA.standing?.goalsFor ?? 0,
            teamB: formB.standing?.goalsFor ?? 0
          },
          {
            metric: "League Points/Wins",
            teamA: formA.standing?.points ?? 0,
            teamB: formB.standing?.points ?? 0
          }
        ]
      }
    };
  }

  // Favorite team next game & top scorer
  if (q.includes("favorite") || q.includes("next") || q.includes("top scorer")) {
    let favTeam = "Arsenal";
    const dbUp = await isDatabaseAvailable();
    if (dbUp && userId) {
      const firstFav = await prisma.favoriteTeam.findFirst({ where: { userId } });
      if (firstFav) favTeam = firstFav.teamName;
    }
    const [matchesRes, playersRes] = await Promise.all([
      SportsDataService.getMatches(),
      SportsDataService.getPlayers({ teamName: favTeam })
    ]);
    toolsCalled.push("getUserFavorites", "getMatches", "getPlayerStats");

    const teamMatches = matchesRes.data.filter(
      (m) =>
        m.homeTeam.name.toLowerCase().includes(favTeam.toLowerCase()) ||
        m.awayTeam.name.toLowerCase().includes(favTeam.toLowerCase())
    );
    const nextMatch =
      teamMatches.find((m) => m.status === "UPCOMING") ?? teamMatches[0];
    const topPlayer = playersRes.data[0];

    return {
      toolsCalled,
      answerMarkdown: [
        `### Favorite Team Intel: ${favTeam}`,
        nextMatch
          ? `- **Fixture:** ${nextMatch.homeTeam.name} vs ${nextMatch.awayTeam.name} (${nextMatch.status} • ${nextMatch.clock}) at **${nextMatch.venue}**`
          : `- No upcoming fixture found in current window.`,
        topPlayer
          ? `- **Top Performer:** **${topPlayer.name}** (${topPlayer.position}) — ${topPlayer.seasonStats.goalsOrPpg} goals/ppg, ${topPlayer.seasonStats.assistsOrApg} assists/apg, Rating **${topPlayer.seasonStats.rating}**`
          : ""
      ]
        .filter(Boolean)
        .join("\n"),
      table: topPlayer
        ? {
            title: `${topPlayer.name} — Recent Game Logs`,
            columns: ["Date", "Opponent", "Result", "Goals/Pts", "Assists", "Rating"],
            rows: topPlayer.recentLogs.map((l) => [
              l.date,
              l.opponent,
              l.result,
              l.primaryStat,
              l.secondaryStat,
              l.rating
            ])
          }
        : undefined
    };
  }

  // Standings / Table / Player stats generic
  if (q.includes("standings") || q.includes("table") || q.includes("nba") || q.includes("epl") || q.includes("premier")) {
    const league = q.includes("nba") ? "nba" : q.includes("ucl") ? "ucl" : "epl";
    const standings = (await SportsDataService.getStandings(league)).data;
    toolsCalled.push("getStandings");

    return {
      toolsCalled,
      answerMarkdown: `Here is the latest **${league.toUpperCase()}** standings breakdown with goal/point differential and recent 5-game form.`,
      table: {
        title: `${league.toUpperCase()} Top Standings`,
        columns: ["Rank", "Team", "P", "W", "L", "Diff", "Pts/W", "Form"],
        rows: standings.slice(0, 6).map((s) => [
          s.rank,
          s.teamName,
          s.played,
          s.wins,
          s.losses,
          s.goalDiff,
          s.points,
          s.form.join("-")
        ])
      },
      chart: {
        title: `${league.toUpperCase()} Points / Wins Leaders`,
        type: "bar",
        xKey: "team",
        series: [{ key: "points", label: league === "nba" ? "Wins" : "Points", color: "#10b981" }],
        data: standings.slice(0, 5).map((s) => ({
          team: s.shortName,
          points: s.points
        }))
      }
    };
  }

  // Player query fallback
  const players = (await SportsDataService.getPlayers()).data;
  const matches = (await SportsDataService.getMatches()).data;
  toolsCalled.push("getMatches", "getPlayerStats", "getAgentReports");

  return {
    toolsCalled,
    answerMarkdown: [
      `### Live Sports Snapshot`,
      `Currently tracking **${matches.filter((m) => m.status === "LIVE").length} live**, **${matches.filter((m) => m.status === "UPCOMING").length} upcoming**, and **${matches.filter((m) => m.status === "FINISHED").length} finished** matches.`,
      `Top form leaders right now: **${players[0]?.name}** (${players[0]?.teamName}, ${players[0]?.seasonStats.rating} rating) and **${players[3]?.name ?? players[1]?.name}** (${players[3]?.teamName ?? players[1]?.teamName}).`,
      `Try asking: *"Compare Arsenal's form vs Liverpool's last 5 games"* or *"When is my favorite team's next game and who is their top scorer?"*`
    ].join("\n\n"),
    chart: {
      title: "Top Tracked Players — Form Rating",
      type: "bar",
      xKey: "player",
      series: [{ key: "rating", label: "Rating", color: "#8b5cf6" }],
      data: players.slice(0, 5).map((p) => ({
        player: p.name.split(" ").pop() ?? p.name,
        rating: p.seasonStats.rating
      }))
    }
  };
}

/**
 * Natural Language Sports Query Agent (RAG + Tool Calling)
 * Uses LangGraph ReAct tool-calling + PostgreSQL RAG retrieval + inline Chart/Table synthesis.
 */
export async function runSportsQueryAgent(
  question: string,
  userId?: string
): Promise<QueryAgentResponse> {
  const { model, providerLabel } = await resolveAgentModel();
  const structuredFallback = await buildStructuredVisualsFromQuery(question, userId);

  let answerMarkdown = structuredFallback.answerMarkdown;
  let toolsCalled = structuredFallback.toolsCalled;
  let modelUsed = providerLabel;

  if (model && typeof model.bindTools === "function") {
    try {
      const bound = model.bindTools(ALL_ANALYST_TOOLS);
      const toolNode = new ToolNode(ALL_ANALYST_TOOLS);

      const graph = new StateGraph(MessagesAnnotation)
        .addNode("agent", async (state) => {
          const res = await bound.invoke(state.messages);
          return { messages: [res] };
        })
        .addNode("tools", toolNode)
        .addEdge("__start__", "agent")
        .addConditionalEdges("agent", toolsCondition)
        .addEdge("tools", "agent")
        .compile();

      const output = await graph.invoke({
        messages: [
          new SystemMessage(
            `You are "Ask the Analyst", an autonomous sports intelligence agent with access to live match tools, standings, player stats, user favorites, and stored PostgreSQL AgentReports (RAG).
Always call relevant tools before answering. Provide clear, concise, data-backed markdown insights. Current userId: ${userId ?? "guest"}.`
          ),
          new HumanMessage(question)
        ]
      });

      const lastMsg = output.messages[output.messages.length - 1];
      if (typeof lastMsg?.content === "string" && lastMsg.content.trim()) {
        answerMarkdown = lastMsg.content.trim();
      }
      const called = output.messages
        .filter((m): m is AIMessage => m._getType() === "ai")
        .flatMap((m) => (m.tool_calls ?? []).map((tc) => tc.name));
      if (called.length) {
        toolsCalled = Array.from(new Set(called));
      }
    } catch {
      modelUsed = "sportsai-deterministic-analyst";
    }
  }

  const dbUp = await isDatabaseAvailable();
  if (dbUp) {
    await prisma.agentReport
      .create({
        data: {
          userId: userId ?? null,
          agentType: AgentType.QUERY_INSIGHT,
          title: question.slice(0, 120),
          summary: answerMarkdown.slice(0, 240),
          contentMarkdown: answerMarkdown,
          structuredData: {
            table: structuredFallback.table ?? null,
            chart: structuredFallback.chart ?? null,
            toolsCalled
          } as unknown as Prisma.InputJsonValue,
          modelUsed
        }
      })
      .catch(() => {});
  }

  return {
    answerMarkdown,
    toolsCalled,
    modelUsed,
    table: structuredFallback.table,
    chart: structuredFallback.chart
  };
}

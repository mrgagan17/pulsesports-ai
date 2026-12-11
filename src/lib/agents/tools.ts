import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { prisma, isDatabaseAvailable } from "@/lib/prisma";
import { SportsDataService } from "@/lib/sports/service";
import type { LeagueKey, SportKey } from "@/lib/sports/types";

export const getTeamFormTool = tool(
  async ({ teamName }) => {
    const data = await SportsDataService.getTeamForm(teamName);
    return JSON.stringify(data);
  },
  {
    name: "getTeamForm",
    description:
      "Fetch a team's recent 5-match form (W/D/L), record, league standing rank, and current/upcoming fixtures.",
    schema: z.object({
      teamName: z.string().describe("Team name or short code, e.g. Arsenal, Liverpool, Celtics")
    })
  }
);

export const getHeadToHeadTool = tool(
  async ({ teamA, teamB }) => {
    const h2h = await SportsDataService.getHeadToHead(teamA, teamB);
    return JSON.stringify(h2h);
  },
  {
    name: "getHeadToHead",
    description: "Fetch historical head-to-head results between two teams.",
    schema: z.object({
      teamA: z.string().describe("First team name"),
      teamB: z.string().describe("Second team name")
    })
  }
);

export const getPlayerStatsTool = tool(
  async ({ query, teamName, sport }) => {
    const res = await SportsDataService.getPlayers({
      query,
      teamName,
      sport: sport as SportKey | undefined
    });
    return JSON.stringify(res.data);
  },
  {
    name: "getPlayerStats",
    description:
      "Fetch player season averages, radar profile metrics, and recent game logs by player name, team, or sport.",
    schema: z.object({
      query: z.string().optional().describe("Player name search query"),
      teamName: z.string().optional().describe("Filter by team name"),
      sport: z.enum(["soccer", "basketball", "football"]).optional()
    })
  }
);

export const getInjuriesTool = tool(
  async ({ teamName }) => {
    const injuries = SportsDataService.getInjuries(teamName);
    return JSON.stringify(injuries);
  },
  {
    name: "getInjuries",
    description: "Get current injury report and player availability statuses for a team.",
    schema: z.object({
      teamName: z.string().describe("Team name or ID")
    })
  }
);

export const getStandingsTool = tool(
  async ({ league }) => {
    const res = await SportsDataService.getStandings(league as LeagueKey);
    return JSON.stringify(res.data);
  },
  {
    name: "getStandings",
    description: "Get current league table standings including points, goal/point differential, and form.",
    schema: z.object({
      league: z.enum(["epl", "ucl", "laliga", "nba", "nfl"]).describe("League identifier")
    })
  }
);

export const getMatchesTool = tool(
  async ({ league, status }) => {
    const res = await SportsDataService.getMatches({
      league: league as LeagueKey | undefined,
      status
    });
    return JSON.stringify(res.data);
  },
  {
    name: "getMatches",
    description: "Get live, upcoming, or finished matches across leagues.",
    schema: z.object({
      league: z.enum(["epl", "ucl", "laliga", "nba", "nfl"]).optional(),
      status: z.enum(["LIVE", "UPCOMING", "FINISHED"]).optional()
    })
  }
);

export const getUserFavoritesTool = tool(
  async ({ userId }) => {
    const dbUp = await isDatabaseAvailable();
    if (!dbUp || !userId) {
      return JSON.stringify({
        favoriteTeams: [],
        favoritePlayers: [],
        note: userId
          ? "No favorite teams saved yet."
          : "User is not signed in."
      });
    }

    const [teams, players] = await Promise.all([
      prisma.favoriteTeam.findMany({ where: { userId } }),
      prisma.favoritePlayer.findMany({ where: { userId } })
    ]);
    return JSON.stringify({ favoriteTeams: teams, favoritePlayers: players });
  },
  {
    name: "getUserFavorites",
    description: "Retrieve a user's saved favorite teams and players from PostgreSQL.",
    schema: z.object({
      userId: z.string().optional().describe("User ID if authenticated")
    })
  }
);

export const getAgentReportsTool = tool(
  async ({ matchId, limit }) => {
    const dbUp = await isDatabaseAvailable();
    if (!dbUp) return JSON.stringify([]);
    const reports = await prisma.agentReport.findMany({
      where: matchId ? { matchId } : undefined,
      orderBy: { createdAt: "desc" },
      take: limit ?? 5,
      select: {
        id: true,
        agentType: true,
        matchId: true,
        title: true,
        summary: true,
        createdAt: true
      }
    });
    return JSON.stringify(reports);
  },
  {
    name: "getAgentReports",
    description: "RAG lookup: fetch previously generated AI tactical reports, momentum insights, and digests from PostgreSQL.",
    schema: z.object({
      matchId: z.string().optional(),
      limit: z.number().optional()
    })
  }
);

export const SCOUT_TOOLS = [
  getTeamFormTool,
  getHeadToHeadTool,
  getPlayerStatsTool,
  getInjuriesTool
];

export const ALL_ANALYST_TOOLS = [
  getTeamFormTool,
  getHeadToHeadTool,
  getPlayerStatsTool,
  getInjuriesTool,
  getStandingsTool,
  getMatchesTool,
  getUserFavoritesTool,
  getAgentReportsTool
];

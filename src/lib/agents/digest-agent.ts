import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { AgentType, AlertType, Prisma } from "@prisma/client";
import { prisma, isDatabaseAvailable } from "@/lib/prisma";
import { SportsDataService } from "@/lib/sports/service";
import { resolveAgentModel } from "./llm";

export interface DigestEntry {
  teamName: string;
  league: string;
  fixtureSummary: string;
  stakesInsight: string;
}

export interface GameDayDigestResult {
  userId?: string;
  title: string;
  summary: string;
  contentMarkdown: string;
  entries: DigestEntry[];
  modelUsed: string;
  createdAt: string;
}

function computeStakes(
  teamName: string,
  rank?: number,
  points?: number,
  leaderPoints?: number,
  aboveTeam?: { teamName: string; points: number },
  sport?: string
): string {
  if (!rank || points === undefined) {
    return "Key opportunity to build positive form and momentum.";
  }
  if (sport === "basketball") {
    if (rank === 1) {
      return `Currently #1 seed (${points} wins) — a victory protects top conference seeding.`;
    }
    return `Sitting #${rank} (${points} wins) — a win closes the gap on #${rank - 1} ${aboveTeam?.teamName ?? "conference rivals"}.`;
  }
  if (rank === 1) {
    return `Top of the table (${points} pts) — a win strengthens their title cushion.`;
  }
  if (aboveTeam && points + 3 >= aboveTeam.points) {
    return `Currently #${rank} (${points} pts) — a win today moves ${teamName} level or ahead of #${rank - 1} ${aboveTeam.teamName} (${aboveTeam.points} pts)!`;
  }
  return `Sitting #${rank} (${points} pts, ${Math.max(0, (leaderPoints ?? points) - points)} pts off 1st) — crucial points in the top-4 race.`;
}

/**
 * Autonomous Game-Day Digest Agent (Scheduled / On-Demand):
 * Checks a user's favorite teams, gathers today's fixtures, computes standings stakes,
 * and stores a personalized morning briefing in PostgreSQL.
 */
export async function generateGameDayDigestForUser(
  userId?: string
): Promise<GameDayDigestResult> {
  const dbUp = await isDatabaseAvailable();
  let teams = [
    { teamId: "ars", teamName: "Arsenal", league: "epl", sport: "soccer" },
    { teamId: "bos", teamName: "Boston Celtics", league: "nba", sport: "basketball" },
    { teamId: "rma", teamName: "Real Madrid", league: "ucl", sport: "soccer" }
  ];

  if (dbUp && userId) {
    const dbTeams = await prisma.favoriteTeam.findMany({ where: { userId } });
    if (dbTeams.length > 0) {
      teams = dbTeams.map((t) => ({
        teamId: t.teamId,
        teamName: t.teamName,
        league: t.league,
        sport: t.sport
      }));
    }
  }

  const allMatches = (await SportsDataService.getMatches()).data;
  const entries: DigestEntry[] = [];

  for (const fav of teams) {
    const form = await SportsDataService.getTeamForm(fav.teamName);
    const standings = (await SportsDataService.getStandings(fav.league as "epl" | "nba" | "ucl" | "laliga" | "nfl")).data;
    const myRow = standings.find(
      (s) =>
        s.teamId.toLowerCase() === fav.teamId.toLowerCase() ||
        s.teamName.toLowerCase().includes(fav.teamName.toLowerCase())
    );
    const aboveRow = myRow
      ? standings.find((s) => s.rank === myRow.rank - 1)
      : undefined;
    const leader = standings[0];

    const match = allMatches.find(
      (m) =>
        m.homeTeam.id === fav.teamId ||
        m.awayTeam.id === fav.teamId ||
        m.homeTeam.name.toLowerCase().includes(fav.teamName.toLowerCase()) ||
        m.awayTeam.name.toLowerCase().includes(fav.teamName.toLowerCase())
    );

    const fixtureSummary = match
      ? `${match.homeTeam.shortName} vs ${match.awayTeam.shortName} (${match.status} • ${match.clock} @ ${match.venue})`
      : `No fixture scheduled today • Recent form: ${form.recentForm.join("-")}`;

    const stakesInsight = computeStakes(
      fav.teamName,
      myRow?.rank ?? form.leagueRank,
      myRow?.points,
      leader?.points,
      aboveRow ? { teamName: aboveRow.teamName, points: aboveRow.points } : undefined,
      fav.sport
    );

    entries.push({
      teamName: fav.teamName,
      league: fav.league.toUpperCase(),
      fixtureSummary,
      stakesInsight
    });
  }

  const { model, providerLabel } = await resolveAgentModel();
  let contentMarkdown = [
    `### Your Personalized Game-Day Briefing`,
    ...entries.map(
      (e) =>
        `- **${e.teamName} (${e.league}):** ${e.fixtureSummary}\n  *Stakes:* ${e.stakesInsight}`
    )
  ].join("\n\n");

  const summary =
    entries[0]?.stakesInsight ??
    `Monitoring ${entries.length} favorite teams for today's slate.`;
  let modelUsed = "sportsai-deterministic-digest";

  if (model) {
    try {
      const response = await model.invoke([
        new SystemMessage(
          "You are an Autonomous Morning Sports Digest Agent. Write a crisp, energetic morning briefing summarizing fixtures and exact standings stakes."
        ),
        new HumanMessage(
          `Compose a concise Game-Day Briefing from these verified entries:\n${JSON.stringify(entries, null, 2)}`
        )
      ]);
      if (typeof response.content === "string" && response.content.trim()) {
        contentMarkdown = response.content.trim();
        modelUsed = providerLabel;
      }
    } catch {
      // keep deterministic markdown
    }
  }

  const result: GameDayDigestResult = {
    userId,
    title: `Morning Game-Day Briefing (${new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric"
    })})`,
    summary,
    contentMarkdown,
    entries,
    modelUsed,
    createdAt: new Date().toISOString()
  };

  if (dbUp && userId) {
    await prisma.agentReport
      .create({
        data: {
          userId,
          agentType: AgentType.GAMEDAY_DIGEST,
          title: result.title,
          summary: result.summary,
          contentMarkdown: result.contentMarkdown,
          structuredData: result as unknown as Prisma.InputJsonValue,
          modelUsed: result.modelUsed
        }
      })
      .catch(() => {});

    await prisma.alertLog
      .create({
        data: {
          userId,
          alertType: AlertType.GAMEDAY_DIGEST,
          title: result.title,
          message: result.summary
        }
      })
      .catch(() => {});
  }

  return result;
}

export async function runScheduledDigestForAllUsers(): Promise<{
  processedUsers: number;
  digests: GameDayDigestResult[];
}> {
  const dbUp = await isDatabaseAvailable();
  if (!dbUp) {
    const demo = await generateGameDayDigestForUser(undefined);
    return { processedUsers: 1, digests: [demo] };
  }

  const users = await prisma.user.findMany({
    select: { id: true }
  });

  if (!users.length) {
    const demo = await generateGameDayDigestForUser(undefined);
    return { processedUsers: 1, digests: [demo] };
  }

  const digests: GameDayDigestResult[] = [];
  for (const u of users) {
    digests.push(await generateGameDayDigestForUser(u.id));
  }

  return { processedUsers: users.length, digests };
}

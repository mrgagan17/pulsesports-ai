import { env, SportsProviderName } from "@/lib/env";
import { withSmartCache, CacheResult, invalidateCachePrefix } from "./cache";
import { EspnSportsProvider } from "./providers/espn";
import { ExternalSportsApiProvider } from "./providers/api-sports";
import { MockSportsProvider } from "./providers/mock";
import { SportsProviderAdapter } from "./providers/base";
import {
  InjuryReport,
  LeagueKey,
  MatchDetail,
  MatchStatus,
  MatchSummary,
  PlayerProfile,
  SportKey,
  StandingRow
} from "./types";
import { getTeamInjuries } from "./simulator";

function resolveAdapter(provider?: SportsProviderName): SportsProviderAdapter {
  const chosen = provider ?? env.sportsProvider;
  switch (chosen) {
    case "espn":
      return new EspnSportsProvider();
    case "api-sports":
      return new ExternalSportsApiProvider("api-sports");
    case "football-data":
      return new ExternalSportsApiProvider("football-data");
    case "mock":
    default:
      return new MockSportsProvider();
  }
}

export class SportsDataService {
  static async getMatches(options?: {
    provider?: SportsProviderName;
    sport?: SportKey;
    league?: LeagueKey;
    status?: MatchStatus;
    bypassCache?: boolean;
  }): Promise<CacheResult<MatchSummary[]>> {
    const adapter = resolveAdapter(options?.provider);
    const cacheKey = `scoreboard:${adapter.name}:${options?.league ?? "all"}`;

    const cached = await withSmartCache(
      cacheKey,
      {
        kind: "scoreboard",
        sport: options?.sport ?? "all",
        league: options?.league ?? "all",
        provider: adapter.name,
        ttlSeconds: env.cacheTtlLiveSeconds,
        bypassMemory: options?.bypassCache || adapter.name === "mock-simulator"
      },
      async () => {
        const rows = await adapter.fetchMatches(options?.league);
        // Ensure demo matches are always available if external API returns empty
        if (!rows.length && adapter.name !== "mock-simulator") {
          return new MockSportsProvider().fetchMatches(options?.league);
        }
        return rows;
      }
    );

    const filtered = cached.data.filter((m) => {
      if (options?.sport && m.sport !== options.sport) return false;
      if (options?.league && m.league !== options.league) return false;
      if (options?.status && m.status !== options.status) return false;
      return true;
    });

    return { data: filtered, cacheStatus: cached.cacheStatus };
  }

  static async getMatchDetail(
    matchId: string,
    options?: { provider?: SportsProviderName; bypassCache?: boolean }
  ): Promise<CacheResult<MatchDetail | null>> {
    const inferredProvider: SportsProviderName | undefined =
      options?.provider ??
      (matchId.startsWith("espn-")
        ? "espn"
        : matchId.startsWith("sim-")
          ? "mock"
          : undefined);
    const adapter = resolveAdapter(inferredProvider);
    const cacheKey = `match:${adapter.name}:${matchId}`;

    return withSmartCache(
      cacheKey,
      {
        kind: "match",
        sport: "mixed",
        league: "mixed",
        matchId,
        provider: adapter.name,
        ttlSeconds: env.cacheTtlLiveSeconds,
        bypassMemory: options?.bypassCache || matchId.startsWith("sim-")
      },
      async () => {
        const detail = await adapter.fetchMatchDetail(matchId);
        if (!detail && adapter.name !== "mock-simulator") {
          return new MockSportsProvider().fetchMatchDetail(matchId);
        }
        return detail;
      }
    );
  }

  static async getStandings(
    league: LeagueKey,
    provider?: SportsProviderName
  ): Promise<CacheResult<StandingRow[]>> {
    const adapter = resolveAdapter(provider);
    const cacheKey = `standings:${adapter.name}:${league}`;

    return withSmartCache(
      cacheKey,
      {
        kind: "standings",
        sport: league === "nba" ? "basketball" : league === "nfl" ? "football" : "soccer",
        league,
        provider: adapter.name,
        ttlSeconds: env.cacheTtlStaticSeconds
      },
      async () => adapter.fetchStandings(league)
    );
  }

  static async getPlayers(filter?: {
    sport?: SportKey;
    teamName?: string;
    query?: string;
    provider?: SportsProviderName;
  }): Promise<CacheResult<PlayerProfile[]>> {
    const adapter = resolveAdapter(filter?.provider);
    const cacheKey = `players:${adapter.name}:${filter?.sport ?? "all"}:${filter?.teamName ?? "all"}:${filter?.query ?? ""}`;

    return withSmartCache(
      cacheKey,
      {
        kind: "players",
        sport: filter?.sport ?? "all",
        league: "all",
        provider: adapter.name,
        ttlSeconds: env.cacheTtlStaticSeconds
      },
      async () => adapter.fetchPlayers(filter)
    );
  }

  static async getTeamForm(teamNameOrId: string): Promise<{
    teamName: string;
    recentForm: ("W" | "D" | "L")[];
    record?: string;
    leagueRank?: number;
    recentMatches: MatchSummary[];
    standing?: StandingRow;
  }> {
    const allMatches = (await this.getMatches()).data;
    const needle = teamNameOrId.toLowerCase();

    const teamMatches = allMatches.filter(
      (m) =>
        m.homeTeam.id.toLowerCase() === needle ||
        m.awayTeam.id.toLowerCase() === needle ||
        m.homeTeam.name.toLowerCase().includes(needle) ||
        m.awayTeam.name.toLowerCase().includes(needle)
    );

    const sample = teamMatches[0];
    const teamRef = sample
      ? sample.homeTeam.name.toLowerCase().includes(needle) ||
        sample.homeTeam.id.toLowerCase() === needle
        ? sample.homeTeam
        : sample.awayTeam
      : undefined;

    const leagueToCheck: LeagueKey = sample?.league ?? "epl";
    const standings = (await this.getStandings(leagueToCheck)).data;
    const standing = standings.find(
      (s) =>
        s.teamId.toLowerCase() === needle ||
        s.teamName.toLowerCase().includes(needle)
    );

    return {
      teamName: standing?.teamName ?? teamRef?.name ?? teamNameOrId,
      recentForm: standing?.form ?? teamRef?.form ?? ["W", "D", "W", "W", "L"],
      record: teamRef?.record ?? (standing ? `${standing.wins}-${standing.draws}-${standing.losses}` : undefined),
      leagueRank: standing?.rank ?? teamRef?.rank,
      recentMatches: teamMatches,
      standing
    };
  }

  static async getHeadToHead(teamA: string, teamB: string) {
    const allMatches = (await this.getMatches()).data;
    const a = teamA.toLowerCase();
    const b = teamB.toLowerCase();
    const match = allMatches.find(
      (m) =>
        (m.homeTeam.name.toLowerCase().includes(a) &&
          m.awayTeam.name.toLowerCase().includes(b)) ||
        (m.homeTeam.name.toLowerCase().includes(b) &&
          m.awayTeam.name.toLowerCase().includes(a))
    );
    if (match) {
      const detail = (await this.getMatchDetail(match.id)).data;
      if (detail?.headToHead?.length) {
        return detail.headToHead;
      }
    }
    return [];
  }

  static getInjuries(teamNameOrId: string): InjuryReport[] {
    return getTeamInjuries(teamNameOrId);
  }

  static invalidateAll() {
    invalidateCachePrefix("");
  }
}

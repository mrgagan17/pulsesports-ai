import { env } from "@/lib/env";
import {
  LeagueKey,
  MatchDetail,
  MatchSummary,
  PlayerProfile,
  SportKey,
  StandingRow
} from "../types";
import { MockSportsProvider } from "./mock";
import { SportsProviderAdapter } from "./base";

const FOOTBALL_DATA_COMP_MAP: Partial<Record<LeagueKey, string>> = {
  epl: "PL",
  ucl: "CL",
  laliga: "PD"
};

/**
 * Configurable adapter for football-data.org and API-SPORTS.
 * Falls back cleanly to MockSportsProvider if keys are absent or upstream rate limits hit.
 */
export class ExternalSportsApiProvider implements SportsProviderAdapter {
  readonly name: string;
  private readonly fallback = new MockSportsProvider();

  constructor(mode: "api-sports" | "football-data") {
    this.name = mode;
  }

  async fetchMatches(league?: LeagueKey): Promise<MatchSummary[]> {
    if (this.name === "football-data" && env.footballDataApiKey) {
      const comp = (league && FOOTBALL_DATA_COMP_MAP[league]) || "PL";
      try {
        const res = await fetch(
          `https://api.football-data.org/v4/competitions/${comp}/matches?status=LIVE,SCHEDULED,FINISHED`,
          {
            headers: { "X-Auth-Token": env.footballDataApiKey },
            next: { revalidate: 30 }
          }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            matches?: {
              id: number;
              utcDate: string;
              status: string;
              homeTeam: { id: number; name: string; shortName?: string; tla?: string; crest?: string };
              awayTeam: { id: number; name: string; shortName?: string; tla?: string; crest?: string };
              score?: { fullTime?: { home: number | null; away: number | null } };
            }[];
          };
          if (data.matches?.length) {
            return data.matches.slice(0, 12).map((m) => ({
              id: `fd-${m.id}`,
              sport: "soccer",
              league: league ?? "epl",
              leagueName: comp === "CL" ? "UEFA Champions League" : comp === "PD" ? "La Liga" : "Premier League",
              status:
                m.status === "IN_PLAY" || m.status === "PAUSED"
                  ? "LIVE"
                  : m.status === "FINISHED"
                    ? "FINISHED"
                    : "UPCOMING",
              clock: m.status === "FINISHED" ? "FT" : m.status === "IN_PLAY" ? "Live" : "Scheduled",
              period: m.status,
              kickoffAt: m.utcDate,
              venue: "Official Venue",
              homeTeam: {
                id: String(m.homeTeam.id),
                name: m.homeTeam.name,
                shortName: m.homeTeam.shortName ?? m.homeTeam.name,
                abbreviation: m.homeTeam.tla ?? "HOM",
                logoUrl: m.homeTeam.crest
              },
              awayTeam: {
                id: String(m.awayTeam.id),
                name: m.awayTeam.name,
                shortName: m.awayTeam.shortName ?? m.awayTeam.name,
                abbreviation: m.awayTeam.tla ?? "AWY",
                logoUrl: m.awayTeam.crest
              },
              homeScore: m.score?.fullTime?.home ?? 0,
              awayScore: m.score?.fullTime?.away ?? 0,
              provider: "football-data"
            }));
          }
        }
      } catch {
        // Fallback below
      }
    }

    if (this.name === "api-sports" && env.apiSportsKey) {
      try {
        const res = await fetch(
          "https://v3.football.api-sports.io/fixtures?live=all",
          {
            headers: { "x-apisports-key": env.apiSportsKey },
            next: { revalidate: 25 }
          }
        );
        if (res.ok) {
          const json = (await res.json()) as {
            response?: {
              fixture: { id: number; date: string; status: { elapsed: number | null; short: string }; venue?: { name?: string } };
              league: { name: string };
              teams: { home: { id: number; name: string; logo?: string }; away: { id: number; name: string; logo?: string } };
              goals: { home: number | null; away: number | null };
            }[];
          };
          if (json.response?.length) {
            return json.response.slice(0, 12).map((item) => ({
              id: `apisports-${item.fixture.id}`,
              sport: "soccer",
              league: "epl",
              leagueName: item.league.name,
              status: "LIVE",
              clock: item.fixture.status.elapsed ? `${item.fixture.status.elapsed}'` : item.fixture.status.short,
              period: "In Play",
              kickoffAt: item.fixture.date,
              venue: item.fixture.venue?.name ?? "Stadium",
              homeTeam: {
                id: String(item.teams.home.id),
                name: item.teams.home.name,
                shortName: item.teams.home.name,
                abbreviation: item.teams.home.name.slice(0, 3).toUpperCase(),
                logoUrl: item.teams.home.logo
              },
              awayTeam: {
                id: String(item.teams.away.id),
                name: item.teams.away.name,
                shortName: item.teams.away.name,
                abbreviation: item.teams.away.name.slice(0, 3).toUpperCase(),
                logoUrl: item.teams.away.logo
              },
              homeScore: item.goals.home ?? 0,
              awayScore: item.goals.away ?? 0,
              provider: "api-sports"
            }));
          }
        }
      } catch {
        // Fallback below
      }
    }

    return this.fallback.fetchMatches(league);
  }

  async fetchMatchDetail(matchId: string): Promise<MatchDetail | null> {
    return this.fallback.fetchMatchDetail(matchId);
  }

  async fetchStandings(league: LeagueKey): Promise<StandingRow[]> {
    return this.fallback.fetchStandings(league);
  }

  async fetchPlayers(filter?: {
    sport?: SportKey;
    teamName?: string;
    query?: string;
  }): Promise<PlayerProfile[]> {
    return this.fallback.fetchPlayers(filter);
  }
}

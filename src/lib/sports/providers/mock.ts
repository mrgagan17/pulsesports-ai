import {
  LeagueKey,
  MatchDetail,
  MatchSummary,
  PlayerProfile,
  SportKey,
  StandingRow
} from "../types";
import {
  getSimulatedMatchDetail,
  getSimulatedMatches,
  getSimulatedPlayers,
  getSimulatedStandings
} from "../simulator";
import { SportsProviderAdapter } from "./base";

export class MockSportsProvider implements SportsProviderAdapter {
  readonly name = "mock-simulator";

  async fetchMatches(league?: LeagueKey): Promise<MatchSummary[]> {
    const all = getSimulatedMatches();
    return league ? all.filter((m) => m.league === league) : all;
  }

  async fetchMatchDetail(matchId: string): Promise<MatchDetail | null> {
    return getSimulatedMatchDetail(matchId);
  }

  async fetchStandings(league: LeagueKey): Promise<StandingRow[]> {
    return getSimulatedStandings(league);
  }

  async fetchPlayers(filter?: {
    sport?: SportKey;
    teamName?: string;
    query?: string;
  }): Promise<PlayerProfile[]> {
    return getSimulatedPlayers(filter);
  }
}

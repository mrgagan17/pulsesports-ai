import {
  LeagueKey,
  MatchDetail,
  MatchSummary,
  PlayerProfile,
  SportKey,
  StandingRow
} from "../types";

export interface SportsProviderAdapter {
  readonly name: string;
  fetchMatches(league?: LeagueKey): Promise<MatchSummary[]>;
  fetchMatchDetail(matchId: string): Promise<MatchDetail | null>;
  fetchStandings(league: LeagueKey): Promise<StandingRow[]>;
  fetchPlayers(filter?: {
    sport?: SportKey;
    teamName?: string;
    query?: string;
  }): Promise<PlayerProfile[]>;
}

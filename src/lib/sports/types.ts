export type SportKey = "soccer" | "basketball" | "football";

export type LeagueKey = "epl" | "ucl" | "laliga" | "nba" | "nfl";

export type MatchStatus = "LIVE" | "UPCOMING" | "FINISHED";

export interface TeamRef {
  id: string;
  name: string;
  shortName: string;
  abbreviation: string;
  logoUrl?: string;
  record?: string;
  form?: ("W" | "D" | "L")[];
  rank?: number;
  color?: string;
}

export interface PlayEvent {
  id: string;
  minuteOrClock: string;
  period: string;
  teamId: string;
  teamName: string;
  type:
    | "GOAL"
    | "PENALTY_GOAL"
    | "YELLOW_CARD"
    | "RED_CARD"
    | "SUBSTITUTION"
    | "THREE_POINTER"
    | "SCORING_RUN"
    | "TOUCHDOWN"
    | "TURNOVER"
    | "SHOT_ON_TARGET"
    | "KEY_PLAY";
  title: string;
  description: string;
  homeScoreAfter: number;
  awayScoreAfter: number;
  isMomentumShift?: boolean;
  playerName?: string;
  timestamp: string;
}

export interface WinProbabilityPoint {
  timeLabel: string;
  homeWinPct: number;
  awayWinPct: number;
  drawPct?: number;
  eventNote?: string;
}

export interface LineupPlayer {
  id: string;
  name: string;
  number: string;
  position: string;
  rating?: number;
  isStarter: boolean;
}

export interface MatchStatsSummary {
  possessionHome?: number;
  possessionAway?: number;
  shotsHome: number;
  shotsAway: number;
  shotsOnTargetHome: number;
  shotsOnTargetAway: number;
  xgOrEfficiencyHome: string;
  xgOrEfficiencyAway: string;
  foulsOrTurnoversHome: number;
  foulsOrTurnoversAway: number;
}

export interface HeadToHeadRecord {
  date: string;
  league: string;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  winner: string;
}

export interface InjuryReport {
  playerName: string;
  teamId: string;
  teamName: string;
  position: string;
  status: "OUT" | "DOUBTFUL" | "QUESTIONABLE";
  reason: string;
}

export interface MatchSummary {
  id: string;
  sport: SportKey;
  league: LeagueKey;
  leagueName: string;
  status: MatchStatus;
  clock: string;
  period: string;
  kickoffAt: string;
  venue: string;
  homeTeam: TeamRef;
  awayTeam: TeamRef;
  homeScore: number;
  awayScore: number;
  momentumTeamId?: string;
  momentumReason?: string;
  provider: string;
  isSimulated?: boolean;
}

export interface MatchDetail extends MatchSummary {
  events: PlayEvent[];
  winProbability: WinProbabilityPoint[];
  homeLineup: LineupPlayer[];
  awayLineup: LineupPlayer[];
  stats: MatchStatsSummary;
  headToHead: HeadToHeadRecord[];
  injuries: InjuryReport[];
}

export interface StandingRow {
  rank: number;
  teamId: string;
  teamName: string;
  shortName: string;
  league: LeagueKey;
  sport: SportKey;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  winPct?: number;
  form: ("W" | "D" | "L")[];
  zone?: "CHAMPIONS" | "PLAYOFFS" | "RELEGATION" | "NONE";
}

export interface PlayerGameLog {
  date: string;
  opponent: string;
  result: string;
  minutes: number;
  primaryStat: number; // goals or points
  secondaryStat: number; // assists or rebounds
  tertiaryStat: number; // shots or assists
  rating: number;
}

export interface PlayerRadarMetric {
  metric: string;
  value: number; // normalized 0-100
  fullMark: number;
}

export interface PlayerProfile {
  id: string;
  name: string;
  teamId: string;
  teamName: string;
  sport: SportKey;
  league: LeagueKey;
  position: string;
  nationality: string;
  age: number;
  jerseyNumber: string;
  seasonStats: {
    appearances: number;
    goalsOrPpg: number;
    assistsOrApg: number;
    keyMetricLabel: string;
    keyMetricValue: string;
    rating: number;
  };
  radarMetrics: PlayerRadarMetric[];
  recentLogs: PlayerGameLog[];
}

export interface LiveMomentumInsight {
  matchId: string;
  headline: string;
  insight: string;
  impactTeam: string;
  severity: "HIGH" | "MEDIUM" | "INFO";
  clock: string;
  createdAt: string;
}

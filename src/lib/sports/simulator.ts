import {
  InjuryReport,
  LeagueKey,
  MatchDetail,
  MatchStatus,
  MatchSummary,
  PlayEvent,
  PlayerProfile,
  SportKey,
  StandingRow
} from "./types";

interface SimulatorState {
  matches: Map<string, MatchDetail>;
  tickCount: number;
  lastTickAt: number;
}

const globalSim = globalThis as unknown as {
  __sportsSimulator?: SimulatorState;
};

function isoOffsetHours(hours: number): string {
  return new Date(Date.now() + hours * 3600 * 1000).toISOString();
}

function createInitialMatches(): Map<string, MatchDetail> {
  const map = new Map<string, MatchDetail>();

  const arsLiv: MatchDetail = {
    id: "sim-epl-ars-liv",
    sport: "soccer",
    league: "epl",
    leagueName: "Premier League",
    status: "LIVE",
    clock: "68'",
    period: "2nd Half",
    kickoffAt: isoOffsetHours(-1.2),
    venue: "Emirates Stadium, London",
    homeTeam: {
      id: "ars",
      name: "Arsenal",
      shortName: "Arsenal",
      abbreviation: "ARS",
      logoUrl: "https://a.espncdn.com/i/teamlogos/soccer/500/359.png",
      record: "17-5-3",
      form: ["W", "W", "D", "W", "W"],
      rank: 2,
      color: "#EF0107"
    },
    awayTeam: {
      id: "liv",
      name: "Liverpool",
      shortName: "Liverpool",
      abbreviation: "LIV",
      logoUrl: "https://a.espncdn.com/i/teamlogos/soccer/500/364.png",
      record: "18-5-2",
      form: ["W", "D", "W", "W", "W"],
      rank: 1,
      color: "#C8102E"
    },
    homeScore: 2,
    awayScore: 1,
    momentumTeamId: "ars",
    momentumReason: "Arsenal sustained high press (3 shots inside box in last 8 mins)",
    provider: "mock-simulator",
    isSimulated: true,
    events: [
      {
        id: "ev-ars-1",
        minuteOrClock: "14'",
        period: "1st Half",
        teamId: "liv",
        teamName: "Liverpool",
        type: "GOAL",
        title: "GOAL — Mohamed Salah",
        description:
          "Salah cuts inside onto his left foot and curls into the far corner from 16 yards after Trent Alexander-Arnold's diagonal switch.",
        homeScoreAfter: 0,
        awayScoreAfter: 1,
        playerName: "Mohamed Salah",
        isMomentumShift: true,
        timestamp: isoOffsetHours(-0.95)
      },
      {
        id: "ev-ars-2",
        minuteOrClock: "38'",
        period: "1st Half",
        teamId: "ars",
        teamName: "Arsenal",
        type: "GOAL",
        title: "GOAL — Bukayo Saka",
        description:
          "Odegaard threads a reverse pass between Van Dijk and Robertson; Saka fires low inside the near post.",
        homeScoreAfter: 1,
        awayScoreAfter: 1,
        playerName: "Bukayo Saka",
        isMomentumShift: true,
        timestamp: isoOffsetHours(-0.6)
      },
      {
        id: "ev-ars-3",
        minuteOrClock: "54'",
        period: "2nd Half",
        teamId: "liv",
        teamName: "Liverpool",
        type: "YELLOW_CARD",
        title: "Yellow Card — Alexis Mac Allister",
        description: "Tactical foul halting Arsenal counter-attack in midfield.",
        homeScoreAfter: 1,
        awayScoreAfter: 1,
        playerName: "Alexis Mac Allister",
        timestamp: isoOffsetHours(-0.3)
      },
      {
        id: "ev-ars-4",
        minuteOrClock: "63'",
        period: "2nd Half",
        teamId: "ars",
        teamName: "Arsenal",
        type: "GOAL",
        title: "GOAL — Kai Havertz",
        description:
          "Declan Rice delivers an in-swinging corner and Havertz powers a header past Alisson to complete the turnaround.",
        homeScoreAfter: 2,
        awayScoreAfter: 1,
        playerName: "Kai Havertz",
        isMomentumShift: true,
        timestamp: isoOffsetHours(-0.12)
      }
    ],
    winProbability: [
      { timeLabel: "KO", homeWinPct: 41, awayWinPct: 33, drawPct: 26 },
      { timeLabel: "15'", homeWinPct: 24, awayWinPct: 54, drawPct: 22, eventNote: "Salah 0-1" },
      { timeLabel: "30'", homeWinPct: 29, awayWinPct: 47, drawPct: 24 },
      { timeLabel: "40'", homeWinPct: 44, awayWinPct: 28, drawPct: 28, eventNote: "Saka 1-1" },
      { timeLabel: "HT", homeWinPct: 45, awayWinPct: 27, drawPct: 28 },
      { timeLabel: "64'", homeWinPct: 68, awayWinPct: 14, drawPct: 18, eventNote: "Havertz 2-1" },
      { timeLabel: "68'", homeWinPct: 71, awayWinPct: 12, drawPct: 17 }
    ],
    homeLineup: [
      { id: "p-raya", name: "David Raya", number: "22", position: "GK", rating: 7.4, isStarter: true },
      { id: "p-white", name: "Ben White", number: "4", position: "RB", rating: 7.3, isStarter: true },
      { id: "p-saliba", name: "William Saliba", number: "2", position: "CB", rating: 7.8, isStarter: true },
      { id: "p-gabriel", name: "Gabriel Magalhaes", number: "6", position: "CB", rating: 7.7, isStarter: true },
      { id: "p-timber", name: "Jurrien Timber", number: "12", position: "LB", rating: 7.2, isStarter: true },
      { id: "p-rice", name: "Declan Rice", number: "41", position: "CDM", rating: 8.1, isStarter: true },
      { id: "p-odegaard", name: "Martin Odegaard", number: "8", position: "CM", rating: 8.3, isStarter: true },
      { id: "p-saka", name: "Bukayo Saka", number: "7", position: "RW", rating: 8.6, isStarter: true },
      { id: "p-havertz", name: "Kai Havertz", number: "29", position: "ST", rating: 8.2, isStarter: true }
    ],
    awayLineup: [
      { id: "p-alisson", name: "Alisson Becker", number: "1", position: "GK", rating: 7.1, isStarter: true },
      { id: "p-taa", name: "Trent Alexander-Arnold", number: "66", position: "RB", rating: 7.5, isStarter: true },
      { id: "p-vvd", name: "Virgil van Dijk", number: "4", position: "CB", rating: 7.4, isStarter: true },
      { id: "p-konate", name: "Ibrahima Konate", number: "5", position: "CB", rating: 7.0, isStarter: true },
      { id: "p-robbo", name: "Andy Robertson", number: "26", position: "LB", rating: 6.9, isStarter: true },
      { id: "p-mac", name: "Alexis Mac Allister", number: "10", position: "CM", rating: 7.0, isStarter: true },
      { id: "p-grav", name: "Ryan Gravenberch", number: "38", position: "CDM", rating: 7.3, isStarter: true },
      { id: "p-salah", name: "Mohamed Salah", number: "11", position: "RW", rating: 8.0, isStarter: true },
      { id: "p-diaz", name: "Luis Diaz", number: "7", position: "LW", rating: 7.1, isStarter: true }
    ],
    stats: {
      possessionHome: 56,
      possessionAway: 44,
      shotsHome: 14,
      shotsAway: 9,
      shotsOnTargetHome: 6,
      shotsOnTargetAway: 4,
      xgOrEfficiencyHome: "2.18 xG",
      xgOrEfficiencyAway: "1.14 xG",
      foulsOrTurnoversHome: 8,
      foulsOrTurnoversAway: 11
    },
    headToHead: [
      { date: "2025-10-27", league: "Premier League", homeTeam: "Arsenal", awayTeam: "Liverpool", homeScore: 2, awayScore: 2, winner: "Draw" },
      { date: "2025-02-04", league: "Premier League", homeTeam: "Arsenal", awayTeam: "Liverpool", homeScore: 3, awayScore: 1, winner: "Arsenal" },
      { date: "2024-12-23", league: "Premier League", homeTeam: "Liverpool", awayTeam: "Arsenal", homeScore: 1, awayScore: 1, winner: "Draw" },
      { date: "2024-01-07", league: "FA Cup", homeTeam: "Arsenal", awayTeam: "Liverpool", homeScore: 0, awayScore: 2, winner: "Liverpool" }
    ],
    injuries: [
      { playerName: "Gabriel Jesus", teamId: "ars", teamName: "Arsenal", position: "ST", status: "OUT", reason: "Knee inflammation" },
      { playerName: "Diogo Jota", teamId: "liv", teamName: "Liverpool", position: "FW", status: "DOUBTFUL", reason: "Rib knock" }
    ]
  };

  const bosLal: MatchDetail = {
    id: "sim-nba-bos-lal",
    sport: "basketball",
    league: "nba",
    leagueName: "NBA",
    status: "LIVE",
    clock: "Q3 04:18",
    period: "3rd Quarter",
    kickoffAt: isoOffsetHours(-1.5),
    venue: "TD Garden, Boston",
    homeTeam: {
      id: "bos",
      name: "Boston Celtics",
      shortName: "Celtics",
      abbreviation: "BOS",
      logoUrl: "https://a.espncdn.com/i/teamlogos/nba/500/bos.png",
      record: "46-14",
      form: ["W", "W", "W", "L", "W"],
      rank: 1,
      color: "#007A33"
    },
    awayTeam: {
      id: "lal",
      name: "Los Angeles Lakers",
      shortName: "Lakers",
      abbreviation: "LAL",
      logoUrl: "https://a.espncdn.com/i/teamlogos/nba/500/lal.png",
      record: "39-22",
      form: ["W", "L", "W", "W", "L"],
      rank: 4,
      color: "#552583"
    },
    homeScore: 84,
    awayScore: 79,
    momentumTeamId: "bos",
    momentumReason: "Boston on an 11-2 scoring run behind 3 consecutive threes",
    provider: "mock-simulator",
    isSimulated: true,
    events: [
      {
        id: "ev-nba-1",
        minuteOrClock: "Q2 02:11",
        period: "2nd Quarter",
        teamId: "lal",
        teamName: "Los Angeles Lakers",
        type: "KEY_PLAY",
        title: "LeBron James Transition Dunk",
        description: "LeBron finishes the lob from Austin Reaves to tie the game before halftime.",
        homeScoreAfter: 54,
        awayScoreAfter: 54,
        playerName: "LeBron James",
        timestamp: isoOffsetHours(-0.5)
      },
      {
        id: "ev-nba-2",
        minuteOrClock: "Q3 06:05",
        period: "3rd Quarter",
        teamId: "bos",
        teamName: "Boston Celtics",
        type: "THREE_POINTER",
        title: "Jayson Tatum Step-Back Three",
        description: "Tatum drills a contested 27-footer over Rui Hachimura, forcing a Lakers timeout.",
        homeScoreAfter: 79,
        awayScoreAfter: 77,
        playerName: "Jayson Tatum",
        timestamp: isoOffsetHours(-0.15)
      },
      {
        id: "ev-nba-3",
        minuteOrClock: "Q3 04:18",
        period: "3rd Quarter",
        teamId: "bos",
        teamName: "Boston Celtics",
        type: "SCORING_RUN",
        title: "11-2 Boston Run — Derrick White Corner 3",
        description: "Celtics extend their perimeter barrage to 15/31 from three-point range.",
        homeScoreAfter: 84,
        awayScoreAfter: 79,
        playerName: "Derrick White",
        isMomentumShift: true,
        timestamp: isoOffsetHours(-0.04)
      }
    ],
    winProbability: [
      { timeLabel: "Tip", homeWinPct: 62, awayWinPct: 38 },
      { timeLabel: "Q1 End", homeWinPct: 58, awayWinPct: 42 },
      { timeLabel: "Half", homeWinPct: 54, awayWinPct: 46, eventNote: "54-54 Tie" },
      { timeLabel: "Q3 6:00", homeWinPct: 64, awayWinPct: 36, eventNote: "Tatum 3PT" },
      { timeLabel: "Q3 4:18", homeWinPct: 73, awayWinPct: 27, eventNote: "11-2 Run" }
    ],
    homeLineup: [
      { id: "p-tatum", name: "Jayson Tatum", number: "0", position: "SF", rating: 9.1, isStarter: true },
      { id: "p-brown", name: "Jaylen Brown", number: "7", position: "SG", rating: 8.4, isStarter: true },
      { id: "p-white", name: "Derrick White", number: "9", position: "PG", rating: 8.3, isStarter: true },
      { id: "p-holiday", name: "Jrue Holiday", number: "4", position: "PG", rating: 7.9, isStarter: true },
      { id: "p-kp", name: "Kristaps Porzingis", number: "8", position: "C", rating: 8.1, isStarter: true }
    ],
    awayLineup: [
      { id: "p-lebron", name: "LeBron James", number: "23", position: "SF", rating: 8.8, isStarter: true },
      { id: "p-ad", name: "Anthony Davis", number: "3", position: "C", rating: 8.6, isStarter: true },
      { id: "p-reaves", name: "Austin Reaves", number: "15", position: "SG", rating: 7.7, isStarter: true },
      { id: "p-rui", name: "Rui Hachimura", number: "28", position: "PF", rating: 7.2, isStarter: true },
      { id: "p-dlo", name: "Gabe Vincent", number: "7", position: "PG", rating: 7.0, isStarter: true }
    ],
    stats: {
      shotsHome: 64,
      shotsAway: 62,
      shotsOnTargetHome: 33,
      shotsOnTargetAway: 30,
      xgOrEfficiencyHome: "121.4 ORtg",
      xgOrEfficiencyAway: "113.8 ORtg",
      foulsOrTurnoversHome: 7,
      foulsOrTurnoversAway: 11
    },
    headToHead: [
      { date: "2025-12-25", league: "NBA", homeTeam: "Los Angeles Lakers", awayTeam: "Boston Celtics", homeScore: 115, awayScore: 126, winner: "Boston Celtics" },
      { date: "2025-02-01", league: "NBA", homeTeam: "Boston Celtics", awayTeam: "Los Angeles Lakers", homeScore: 105, awayScore: 114, winner: "Los Angeles Lakers" }
    ],
    injuries: [
      { playerName: "Jarred Vanderbilt", teamId: "lal", teamName: "Los Angeles Lakers", position: "PF", status: "OUT", reason: "Foot recovery" }
    ]
  };

  const rmaMci: MatchDetail = {
    id: "sim-ucl-rma-mci",
    sport: "soccer",
    league: "ucl",
    leagueName: "UEFA Champions League",
    status: "UPCOMING",
    clock: "Kickoff in 3h",
    period: "Pre-Match",
    kickoffAt: isoOffsetHours(3),
    venue: "Santiago Bernabeu, Madrid",
    homeTeam: {
      id: "rma",
      name: "Real Madrid",
      shortName: "Real Madrid",
      abbreviation: "RMA",
      logoUrl: "https://a.espncdn.com/i/teamlogos/soccer/500/86.png",
      record: "6-1-1 (UCL)",
      form: ["W", "W", "W", "D", "W"],
      rank: 1,
      color: "#FEBE10"
    },
    awayTeam: {
      id: "mci",
      name: "Manchester City",
      shortName: "Man City",
      abbreviation: "MCI",
      logoUrl: "https://a.espncdn.com/i/teamlogos/soccer/500/382.png",
      record: "5-2-1 (UCL)",
      form: ["W", "D", "W", "L", "W"],
      rank: 3,
      color: "#6CABDD"
    },
    homeScore: 0,
    awayScore: 0,
    provider: "mock-simulator",
    isSimulated: true,
    events: [],
    winProbability: [
      { timeLabel: "Pre", homeWinPct: 43, awayWinPct: 32, drawPct: 25 }
    ],
    homeLineup: [
      { id: "p-courtois", name: "Thibaut Courtois", number: "1", position: "GK", rating: 8.1, isStarter: true },
      { id: "p-rudiger", name: "Antonio Rudiger", number: "22", position: "CB", rating: 7.9, isStarter: true },
      { id: "p-valverde", name: "Federico Valverde", number: "8", position: "CM", rating: 8.3, isStarter: true },
      { id: "p-bellingham", name: "Jude Bellingham", number: "5", position: "CAM", rating: 8.7, isStarter: true },
      { id: "p-vini", name: "Vinicius Junior", number: "7", position: "LW", rating: 8.8, isStarter: true },
      { id: "p-mbappe", name: "Kylian Mbappe", number: "9", position: "ST", rating: 8.6, isStarter: true }
    ],
    awayLineup: [
      { id: "p-ederson", name: "Ederson", number: "31", position: "GK", rating: 7.7, isStarter: true },
      { id: "p-dias", name: "Ruben Dias", number: "3", position: "CB", rating: 7.9, isStarter: true },
      { id: "p-kdb", name: "Kevin De Bruyne", number: "17", position: "CAM", rating: 8.5, isStarter: true },
      { id: "p-foden", name: "Phil Foden", number: "47", position: "RW", rating: 8.4, isStarter: true },
      { id: "p-haaland", name: "Erling Haaland", number: "9", position: "ST", rating: 8.9, isStarter: true }
    ],
    stats: {
      possessionHome: 50,
      possessionAway: 50,
      shotsHome: 0,
      shotsAway: 0,
      shotsOnTargetHome: 0,
      shotsOnTargetAway: 0,
      xgOrEfficiencyHome: "0.00 xG",
      xgOrEfficiencyAway: "0.00 xG",
      foulsOrTurnoversHome: 0,
      foulsOrTurnoversAway: 0
    },
    headToHead: [
      { date: "2025-04-17", league: "UCL", homeTeam: "Manchester City", awayTeam: "Real Madrid", homeScore: 1, awayScore: 1, winner: "Real Madrid (Pen)" },
      { date: "2025-04-09", league: "UCL", homeTeam: "Real Madrid", awayTeam: "Manchester City", homeScore: 3, awayScore: 3, winner: "Draw" },
      { date: "2024-05-17", league: "UCL", homeTeam: "Manchester City", awayTeam: "Real Madrid", homeScore: 4, awayScore: 0, winner: "Manchester City" }
    ],
    injuries: [
      { playerName: "Rodri", teamId: "mci", teamName: "Manchester City", position: "CDM", status: "OUT", reason: "ACL rehabilitation" },
      { playerName: "Eder Militao", teamId: "rma", teamName: "Real Madrid", position: "CB", status: "QUESTIONABLE", reason: "Hamstring tightness" }
    ]
  };

  const arsCheUpcoming: MatchDetail = {
    id: "sim-epl-che-ars",
    sport: "soccer",
    league: "epl",
    leagueName: "Premier League",
    status: "UPCOMING",
    clock: "Today 19:45",
    period: "Pre-Match",
    kickoffAt: isoOffsetHours(5.5),
    venue: "Stamford Bridge, London",
    homeTeam: {
      id: "che",
      name: "Chelsea",
      shortName: "Chelsea",
      abbreviation: "CHE",
      logoUrl: "https://a.espncdn.com/i/teamlogos/soccer/500/363.png",
      record: "13-7-5",
      form: ["W", "D", "L", "W", "D"],
      rank: 4,
      color: "#034694"
    },
    awayTeam: {
      id: "ars",
      name: "Arsenal",
      shortName: "Arsenal",
      abbreviation: "ARS",
      logoUrl: "https://a.espncdn.com/i/teamlogos/soccer/500/359.png",
      record: "17-5-3",
      form: ["W", "W", "D", "W", "W"],
      rank: 2,
      color: "#EF0107"
    },
    homeScore: 0,
    awayScore: 0,
    provider: "mock-simulator",
    isSimulated: true,
    events: [],
    winProbability: [
      { timeLabel: "Pre", homeWinPct: 29, awayWinPct: 45, drawPct: 26 }
    ],
    homeLineup: [
      { id: "p-palmer", name: "Cole Palmer", number: "20", position: "CAM", rating: 8.5, isStarter: true },
      { id: "p-caicedo", name: "Moises Caicedo", number: "25", position: "CDM", rating: 7.9, isStarter: true },
      { id: "p-jackson", name: "Nicolas Jackson", number: "15", position: "ST", rating: 7.6, isStarter: true }
    ],
    awayLineup: [
      { id: "p-saka", name: "Bukayo Saka", number: "7", position: "RW", rating: 8.6, isStarter: true },
      { id: "p-odegaard", name: "Martin Odegaard", number: "8", position: "CM", rating: 8.3, isStarter: true },
      { id: "p-rice", name: "Declan Rice", number: "41", position: "CDM", rating: 8.1, isStarter: true }
    ],
    stats: {
      possessionHome: 50,
      possessionAway: 50,
      shotsHome: 0,
      shotsAway: 0,
      shotsOnTargetHome: 0,
      shotsOnTargetAway: 0,
      xgOrEfficiencyHome: "0.00 xG",
      xgOrEfficiencyAway: "0.00 xG",
      foulsOrTurnoversHome: 0,
      foulsOrTurnoversAway: 0
    },
    headToHead: [
      { date: "2025-11-10", league: "Premier League", homeTeam: "Chelsea", awayTeam: "Arsenal", homeScore: 1, awayScore: 1, winner: "Draw" },
      { date: "2025-04-23", league: "Premier League", homeTeam: "Arsenal", awayTeam: "Chelsea", homeScore: 5, awayScore: 0, winner: "Arsenal" }
    ],
    injuries: [
      { playerName: "Reece James", teamId: "che", teamName: "Chelsea", position: "RB", status: "DOUBTFUL", reason: "Load management" }
    ]
  };

  const kcBuf: MatchDetail = {
    id: "sim-nfl-kc-buf",
    sport: "football",
    league: "nfl",
    leagueName: "NFL",
    status: "FINISHED",
    clock: "Final",
    period: "Final",
    kickoffAt: isoOffsetHours(-5),
    venue: "GEHA Field at Arrowhead Stadium",
    homeTeam: {
      id: "kc",
      name: "Kansas City Chiefs",
      shortName: "Chiefs",
      abbreviation: "KC",
      logoUrl: "https://a.espncdn.com/i/teamlogos/nfl/500/kc.png",
      record: "14-3",
      form: ["W", "W", "W", "L", "W"],
      rank: 1,
      color: "#E31837"
    },
    awayTeam: {
      id: "buf",
      name: "Buffalo Bills",
      shortName: "Bills",
      abbreviation: "BUF",
      logoUrl: "https://a.espncdn.com/i/teamlogos/nfl/500/buf.png",
      record: "13-4",
      form: ["W", "L", "W", "W", "W"],
      rank: 2,
      color: "#00338D"
    },
    homeScore: 31,
    awayScore: 27,
    momentumTeamId: "kc",
    momentumReason: "Chiefs 75-yard game-winning TD drive with 1:14 remaining",
    provider: "mock-simulator",
    isSimulated: true,
    events: [
      {
        id: "ev-nfl-1",
        minuteOrClock: "Q4 01:14",
        period: "4th Quarter",
        teamId: "kc",
        teamName: "Kansas City Chiefs",
        type: "TOUCHDOWN",
        title: "TOUCHDOWN — Travis Kelce 18-yd pass from Patrick Mahomes",
        description: "Mahomes scrambles right and finds Kelce in the back of the end zone to retake the lead.",
        homeScoreAfter: 31,
        awayScoreAfter: 27,
        playerName: "Patrick Mahomes",
        isMomentumShift: true,
        timestamp: isoOffsetHours(-2.1)
      }
    ],
    winProbability: [
      { timeLabel: "Q1", homeWinPct: 52, awayWinPct: 48 },
      { timeLabel: "Half", homeWinPct: 44, awayWinPct: 56 },
      { timeLabel: "Q3", homeWinPct: 48, awayWinPct: 52 },
      { timeLabel: "Q4 2:00", homeWinPct: 35, awayWinPct: 65, eventNote: "Bills 27-24" },
      { timeLabel: "Final", homeWinPct: 100, awayWinPct: 0, eventNote: "Kelce TD 31-27" }
    ],
    homeLineup: [
      { id: "p-mahomes", name: "Patrick Mahomes", number: "15", position: "QB", rating: 9.2, isStarter: true },
      { id: "p-kelce", name: "Travis Kelce", number: "87", position: "TE", rating: 8.6, isStarter: true }
    ],
    awayLineup: [
      { id: "p-allen", name: "Josh Allen", number: "17", position: "QB", rating: 8.9, isStarter: true },
      { id: "p-cook", name: "James Cook", number: "4", position: "RB", rating: 8.0, isStarter: true }
    ],
    stats: {
      shotsHome: 412,
      shotsAway: 389,
      shotsOnTargetHome: 24,
      shotsOnTargetAway: 22,
      xgOrEfficiencyHome: "6.4 Yds/Play",
      xgOrEfficiencyAway: "6.1 Yds/Play",
      foulsOrTurnoversHome: 0,
      foulsOrTurnoversAway: 1
    },
    headToHead: [
      { date: "2025-11-17", league: "NFL", homeTeam: "Buffalo Bills", awayTeam: "Kansas City Chiefs", homeScore: 30, awayScore: 21, winner: "Buffalo Bills" }
    ],
    injuries: []
  };

  const denGsw: MatchDetail = {
    id: "sim-nba-den-gsw",
    sport: "basketball",
    league: "nba",
    leagueName: "NBA",
    status: "UPCOMING",
    clock: "Tonight 22:00",
    period: "Pre-Match",
    kickoffAt: isoOffsetHours(7),
    venue: "Ball Arena, Denver",
    homeTeam: {
      id: "den",
      name: "Denver Nuggets",
      shortName: "Nuggets",
      abbreviation: "DEN",
      logoUrl: "https://a.espncdn.com/i/teamlogos/nba/500/den.png",
      record: "41-20",
      form: ["W", "W", "L", "W", "W"],
      rank: 2,
      color: "#0E2240"
    },
    awayTeam: {
      id: "gsw",
      name: "Golden State Warriors",
      shortName: "Warriors",
      abbreviation: "GSW",
      logoUrl: "https://a.espncdn.com/i/teamlogos/nba/500/gs.png",
      record: "35-26",
      form: ["W", "W", "W", "L", "W"],
      rank: 6,
      color: "#1D428A"
    },
    homeScore: 0,
    awayScore: 0,
    provider: "mock-simulator",
    isSimulated: true,
    events: [],
    winProbability: [{ timeLabel: "Pre", homeWinPct: 59, awayWinPct: 41 }],
    homeLineup: [
      { id: "p-jokic", name: "Nikola Jokic", number: "15", position: "C", rating: 9.4, isStarter: true },
      { id: "p-murray", name: "Jamal Murray", number: "27", position: "PG", rating: 8.1, isStarter: true }
    ],
    awayLineup: [
      { id: "p-curry", name: "Stephen Curry", number: "30", position: "PG", rating: 9.0, isStarter: true },
      { id: "p-butler", name: "Jimmy Butler", number: "10", position: "SF", rating: 8.2, isStarter: true }
    ],
    stats: {
      shotsHome: 0,
      shotsAway: 0,
      shotsOnTargetHome: 0,
      shotsOnTargetAway: 0,
      xgOrEfficiencyHome: "118.2 ORtg",
      xgOrEfficiencyAway: "115.6 ORtg",
      foulsOrTurnoversHome: 0,
      foulsOrTurnoversAway: 0
    },
    headToHead: [
      { date: "2025-12-03", league: "NBA", homeTeam: "Denver Nuggets", awayTeam: "Golden State Warriors", homeScore: 119, awayScore: 115, winner: "Denver Nuggets" }
    ],
    injuries: []
  };

  [arsLiv, bosLal, rmaMci, arsCheUpcoming, kcBuf, denGsw].forEach((m) =>
    map.set(m.id, m)
  );
  return map;
}

function getState(): SimulatorState {
  if (!globalSim.__sportsSimulator) {
    globalSim.__sportsSimulator = {
      matches: createInitialMatches(),
      tickCount: 0,
      lastTickAt: Date.now()
    };
  }
  return globalSim.__sportsSimulator;
}

export function resetSimulator() {
  globalSim.__sportsSimulator = {
    matches: createInitialMatches(),
    tickCount: 0,
    lastTickAt: Date.now()
  };
  return getSimulatedMatches();
}

export function getSimulatedMatches(): MatchSummary[] {
  const state = getState();
  return Array.from(state.matches.values()).map((d) => {
    const {
      events: _events,
      winProbability: _wp,
      homeLineup: _hl,
      awayLineup: _al,
      stats: _st,
      headToHead: _h2h,
      injuries: _inj,
      ...summary
    } = d;
    void _events;
    void _wp;
    void _hl;
    void _al;
    void _st;
    void _h2h;
    void _inj;
    return summary;
  });
}

export function getSimulatedMatchDetail(matchId: string): MatchDetail | null {
  const state = getState();
  return state.matches.get(matchId) ?? null;
}

function clampPct(v: number): number {
  return Math.max(4, Math.min(96, Math.round(v)));
}

/**
 * Advances live matches in the simulator by one realistic step (clock + optional event).
 * Returns newly generated momentum events so the Live Commentary Agent can narrate them.
 */
export function tickSimulator(forceEventMatchId?: string): {
  updatedMatches: MatchDetail[];
  newEvents: { match: MatchDetail; event: PlayEvent }[];
} {
  const state = getState();
  state.tickCount += 1;
  state.lastTickAt = Date.now();

  const newEvents: { match: MatchDetail; event: PlayEvent }[] = [];

  for (const match of state.matches.values()) {
    if (match.status !== "LIVE") continue;

    if (match.sport === "soccer") {
      const currMin = parseInt(match.clock.replace("'", ""), 10) || 68;
      const nextMin = Math.min(90, currMin + 1);
      match.clock = `${nextMin}'`;
      if (nextMin >= 90) {
        match.status = "FINISHED";
        match.clock = "FT";
        match.period = "Full Time";
      }

      const shouldEmit =
        forceEventMatchId === match.id || state.tickCount % 3 === 0;
      if (shouldEmit && nextMin < 90) {
        const isAwayAttack = (state.tickCount + nextMin) % 2 === 0;
        const scoringTeam = isAwayAttack ? match.awayTeam : match.homeTeam;
        const isGoal = forceEventMatchId === match.id || state.tickCount % 6 === 0;
        const isRed = !isGoal && state.tickCount % 9 === 0;

        if (isGoal) {
          if (isAwayAttack) match.awayScore += 1;
          else match.homeScore += 1;
        }

        const scorer = isAwayAttack
          ? match.awayLineup[match.awayLineup.length - 1]?.name ?? "Forward"
          : match.homeLineup[match.homeLineup.length - 1]?.name ?? "Forward";

        const ev: PlayEvent = {
          id: `sim-ev-${match.id}-${Date.now()}`,
          minuteOrClock: `${nextMin}'`,
          period: match.period,
          teamId: scoringTeam.id,
          teamName: scoringTeam.name,
          type: isRed ? "RED_CARD" : isGoal ? "GOAL" : "SHOT_ON_TARGET",
          title: isRed
            ? `RED CARD — ${scoringTeam.shortName} down to 10 men`
            : isGoal
              ? `GOAL — ${scorer} (${scoringTeam.shortName})`
              : `Big Chance — ${scorer} forces diving save`,
          description: isRed
            ? `Second yellow after a late challenge near the touchline shifts the tactical balance.`
            : isGoal
              ? `Clinical finish inside the penalty area changes the game state at ${nextMin}'.`
              : `Fast transition creates a high-xG look saved at full stretch.`,
          homeScoreAfter: match.homeScore,
          awayScoreAfter: match.awayScore,
          playerName: scorer,
          isMomentumShift: isGoal || isRed,
          timestamp: new Date().toISOString()
        };

        match.events = [ev, ...match.events];
        if (isGoal) {
          match.stats.shotsHome += isAwayAttack ? 0 : 1;
          match.stats.shotsAway += isAwayAttack ? 1 : 0;
          match.stats.shotsOnTargetHome += isAwayAttack ? 0 : 1;
          match.stats.shotsOnTargetAway += isAwayAttack ? 1 : 0;
        }

        const diff = match.homeScore - match.awayScore;
        const homePct = clampPct(50 + diff * 18 + (isRed && isAwayAttack ? 12 : 0));
        const awayPct = clampPct(50 - diff * 18 - (isRed && isAwayAttack ? 12 : 0));
        const drawPct = Math.max(5, 100 - homePct - awayPct);
        const normHome = Math.round((homePct / (homePct + awayPct + drawPct)) * 100);
        const normAway = Math.round((awayPct / (homePct + awayPct + drawPct)) * 100);
        match.winProbability = [
          ...match.winProbability,
          {
            timeLabel: `${nextMin}'`,
            homeWinPct: normHome,
            awayWinPct: normAway,
            drawPct: Math.max(0, 100 - normHome - normAway),
            eventNote: isGoal ? `${scorer.split(" ").pop()} ${match.homeScore}-${match.awayScore}` : undefined
          }
        ];

        if (ev.isMomentumShift) {
          match.momentumTeamId = isRed
            ? isAwayAttack
              ? match.homeTeam.id
              : match.awayTeam.id
            : scoringTeam.id;
          match.momentumReason = ev.title;
          newEvents.push({ match, event: ev });
        }
      }
    } else if (match.sport === "basketball") {
      // Advance NBA clock by 24s per tick
      const parts = match.clock.split(" ");
      const q = parts[0] || "Q3";
      const [mm, ss] = (parts[1] || "04:18").split(":").map(Number);
      let totalSec = (mm || 0) * 60 + (ss || 0) - 24;
      let nextQ = q;
      if (totalSec <= 0) {
        if (q === "Q3") {
          nextQ = "Q4";
          match.period = "4th Quarter";
          totalSec = 720;
        } else {
          match.status = "FINISHED";
          match.clock = "Final";
          match.period = "Final";
          totalSec = 0;
        }
      }
      if (match.status === "LIVE") {
        const mStr = String(Math.floor(totalSec / 60)).padStart(2, "0");
        const sStr = String(totalSec % 60).padStart(2, "0");
        match.clock = `${nextQ} ${mStr}:${sStr}`;
      }

      const shouldEmit =
        forceEventMatchId === match.id || state.tickCount % 2 === 0;
      if (shouldEmit && match.status === "LIVE") {
        const isAway = (state.tickCount + totalSec) % 2 === 1;
        const pts = state.tickCount % 3 === 0 ? 3 : 2;
        if (isAway) match.awayScore += pts;
        else match.homeScore += pts;

        const team = isAway ? match.awayTeam : match.homeTeam;
        const player = isAway
          ? match.awayLineup[0]?.name ?? "Star Guard"
          : match.homeLineup[0]?.name ?? "Star Forward";

        const isRun = forceEventMatchId === match.id || Math.abs(match.homeScore - match.awayScore) >= 7;
        const ev: PlayEvent = {
          id: `sim-ev-${match.id}-${Date.now()}`,
          minuteOrClock: match.clock,
          period: match.period,
          teamId: team.id,
          teamName: team.name,
          type: pts === 3 ? "THREE_POINTER" : isRun ? "SCORING_RUN" : "KEY_PLAY",
          title:
            pts === 3
              ? `${player} splashes a 3-pointer!`
              : `${player} drives for 2 (${match.homeScore}-${match.awayScore})`,
          description: `${team.shortName} push the pace in transition and capitalize on high-efficiency spacing.`,
          homeScoreAfter: match.homeScore,
          awayScoreAfter: match.awayScore,
          playerName: player,
          isMomentumShift: pts === 3 || isRun,
          timestamp: new Date().toISOString()
        };

        match.events = [ev, ...match.events];
        const diff = match.homeScore - match.awayScore;
        const homePct = clampPct(55 + diff * 2.6);
        match.winProbability = [
          ...match.winProbability,
          {
            timeLabel: match.clock,
            homeWinPct: homePct,
            awayWinPct: 100 - homePct,
            eventNote: pts === 3 ? `${player.split(" ").pop()} +3` : undefined
          }
        ];

        if (ev.isMomentumShift) {
          match.momentumTeamId = team.id;
          match.momentumReason = `${team.shortName} ${pts === 3 ? "three-point surge" : "scoring run"} (${match.homeScore}-${match.awayScore})`;
          newEvents.push({ match, event: ev });
        }
      }
    }
  }

  return {
    updatedMatches: Array.from(state.matches.values()),
    newEvents
  };
}

export function triggerCustomSimEvent(
  matchId: string,
  kind: "GOAL" | "RED_CARD" | "COMEBACK" | "SCORING_RUN"
): { match: MatchDetail; event: PlayEvent } | null {
  const state = getState();
  const match = state.matches.get(matchId);
  if (!match) return null;

  if (match.status === "UPCOMING") {
    match.status = "LIVE";
    match.clock = match.sport === "basketball" ? "Q1 10:45" : "12'";
    match.period = match.sport === "basketball" ? "1st Quarter" : "1st Half";
  }

  const isSoccer = match.sport === "soccer";
  let team = match.awayTeam;
  let title = "";
  let desc = "";
  let evType: PlayEvent["type"] = "KEY_PLAY";

  if (kind === "RED_CARD") {
    team = match.homeTeam;
    evType = "RED_CARD";
    title = `RED CARD — ${team.shortName} reduced to 10 men!`;
    desc = "Straight red card for denying a clear goalscoring opportunity dramatically swings match leverage.";
    match.momentumTeamId = match.awayTeam.id;
  } else if (kind === "COMEBACK") {
    team = match.awayTeam;
    if (isSoccer) match.awayScore += 2;
    else match.awayScore += 8;
    evType = isSoccer ? "GOAL" : "SCORING_RUN";
    title = isSoccer
      ? `LATE COMEBACK — ${team.shortName} score twice to stun the home crowd!`
      : `8-0 COMEBACK RUN — ${team.shortName} erase the deficit!`;
    desc = `${team.shortName} seize total control with ruthless finishing in transition.`;
    match.momentumTeamId = team.id;
  } else if (kind === "SCORING_RUN") {
    team = match.homeTeam;
    if (isSoccer) match.homeScore += 1;
    else match.homeScore += 10;
    evType = isSoccer ? "GOAL" : "SCORING_RUN";
    title = isSoccer
      ? `GOAL — ${team.shortName} strike on the counter!`
      : `10-0 SCORING RUN — ${team.shortName} blow the game open!`;
    desc = `${team.shortName} force consecutive turnovers and convert efficiently.`;
    match.momentumTeamId = team.id;
  } else {
    team = match.homeTeam;
    if (isSoccer) match.homeScore += 1;
    else match.homeScore += 3;
    evType = isSoccer ? "GOAL" : "THREE_POINTER";
    title = isSoccer
      ? `GOAL — ${team.shortName} break through!`
      : `CLUTCH 3-POINTER — ${team.shortName}!`;
    desc = `Clinical finish gives ${team.shortName} fresh momentum.`;
    match.momentumTeamId = team.id;
  }

  match.momentumReason = title;

  const ev: PlayEvent = {
    id: `sim-trigger-${Date.now()}`,
    minuteOrClock: match.clock,
    period: match.period,
    teamId: team.id,
    teamName: team.name,
    type: evType,
    title,
    description: desc,
    homeScoreAfter: match.homeScore,
    awayScoreAfter: match.awayScore,
    isMomentumShift: true,
    timestamp: new Date().toISOString()
  };

  match.events = [ev, ...match.events];

  const diff = match.homeScore - match.awayScore;
  const homePct = clampPct(50 + diff * (isSoccer ? 18 : 2.5));
  match.winProbability = [
    ...match.winProbability,
    {
      timeLabel: match.clock,
      homeWinPct: homePct,
      awayWinPct: isSoccer ? Math.max(5, 85 - homePct) : 100 - homePct,
      drawPct: isSoccer ? Math.max(5, 100 - homePct - Math.max(5, 85 - homePct)) : undefined,
      eventNote: kind
    }
  ];

  return { match, event: ev };
}

export function getSimulatedStandings(league: LeagueKey): StandingRow[] {
  const epl: StandingRow[] = [
    { rank: 1, teamId: "liv", teamName: "Liverpool", shortName: "Liverpool", league: "epl", sport: "soccer", played: 25, wins: 18, draws: 5, losses: 2, goalsFor: 58, goalsAgainst: 22, goalDiff: 36, points: 59, form: ["W", "D", "W", "W", "W"], zone: "CHAMPIONS" },
    { rank: 2, teamId: "ars", teamName: "Arsenal", shortName: "Arsenal", league: "epl", sport: "soccer", played: 25, wins: 17, draws: 5, losses: 3, goalsFor: 54, goalsAgainst: 21, goalDiff: 33, points: 56, form: ["W", "W", "D", "W", "W"], zone: "CHAMPIONS" },
    { rank: 3, teamId: "mci", teamName: "Manchester City", shortName: "Man City", league: "epl", sport: "soccer", played: 25, wins: 15, draws: 5, losses: 5, goalsFor: 52, goalsAgainst: 29, goalDiff: 23, points: 50, form: ["W", "L", "W", "D", "W"], zone: "CHAMPIONS" },
    { rank: 4, teamId: "che", teamName: "Chelsea", shortName: "Chelsea", league: "epl", sport: "soccer", played: 25, wins: 13, draws: 7, losses: 5, goalsFor: 47, goalsAgainst: 31, goalDiff: 16, points: 46, form: ["W", "D", "L", "W", "D"], zone: "CHAMPIONS" },
    { rank: 5, teamId: "avl", teamName: "Aston Villa", shortName: "Aston Villa", league: "epl", sport: "soccer", played: 25, wins: 13, draws: 5, losses: 7, goalsFor: 41, goalsAgainst: 34, goalDiff: 7, points: 44, form: ["L", "W", "W", "D", "W"], zone: "PLAYOFFS" },
    { rank: 6, teamId: "new", teamName: "Newcastle United", shortName: "Newcastle", league: "epl", sport: "soccer", played: 25, wins: 12, draws: 6, losses: 7, goalsFor: 43, goalsAgainst: 33, goalDiff: 10, points: 42, form: ["W", "W", "L", "D", "L"], zone: "NONE" },
    { rank: 18, teamId: "ips", teamName: "Ipswich Town", shortName: "Ipswich", league: "epl", sport: "soccer", played: 25, wins: 4, draws: 8, losses: 13, goalsFor: 23, goalsAgainst: 47, goalDiff: -24, points: 20, form: ["L", "D", "L", "L", "D"], zone: "RELEGATION" }
  ];

  const nba: StandingRow[] = [
    { rank: 1, teamId: "bos", teamName: "Boston Celtics", shortName: "Celtics", league: "nba", sport: "basketball", played: 60, wins: 46, draws: 0, losses: 14, goalsFor: 7210, goalsAgainst: 6590, goalDiff: 620, points: 46, winPct: 0.767, form: ["W", "W", "W", "L", "W"], zone: "PLAYOFFS" },
    { rank: 2, teamId: "den", teamName: "Denver Nuggets", shortName: "Nuggets", league: "nba", sport: "basketball", played: 61, wins: 41, draws: 0, losses: 20, goalsFor: 7180, goalsAgainst: 6810, goalDiff: 370, points: 41, winPct: 0.672, form: ["W", "W", "L", "W", "W"], zone: "PLAYOFFS" },
    { rank: 3, teamId: "okc", teamName: "Oklahoma City Thunder", shortName: "Thunder", league: "nba", sport: "basketball", played: 60, wins: 45, draws: 0, losses: 15, goalsFor: 7150, goalsAgainst: 6580, goalDiff: 570, points: 45, winPct: 0.75, form: ["W", "W", "W", "W", "L"], zone: "PLAYOFFS" },
    { rank: 4, teamId: "lal", teamName: "Los Angeles Lakers", shortName: "Lakers", league: "nba", sport: "basketball", played: 61, wins: 39, draws: 0, losses: 22, goalsFor: 7020, goalsAgainst: 6860, goalDiff: 160, points: 39, winPct: 0.639, form: ["W", "L", "W", "W", "L"], zone: "PLAYOFFS" },
    { rank: 6, teamId: "gsw", teamName: "Golden State Warriors", shortName: "Warriors", league: "nba", sport: "basketball", played: 61, wins: 35, draws: 0, losses: 26, goalsFor: 6990, goalsAgainst: 6880, goalDiff: 110, points: 35, winPct: 0.574, form: ["W", "W", "W", "L", "W"], zone: "PLAYOFFS" }
  ];

  const ucl: StandingRow[] = [
    { rank: 1, teamId: "rma", teamName: "Real Madrid", shortName: "Real Madrid", league: "ucl", sport: "soccer", played: 8, wins: 6, draws: 1, losses: 1, goalsFor: 21, goalsAgainst: 9, goalDiff: 12, points: 19, form: ["W", "W", "W", "D", "W"], zone: "CHAMPIONS" },
    { rank: 2, teamId: "liv", teamName: "Liverpool", shortName: "Liverpool", league: "ucl", sport: "soccer", played: 8, wins: 6, draws: 1, losses: 1, goalsFor: 18, goalsAgainst: 7, goalDiff: 11, points: 19, form: ["W", "W", "D", "W", "W"], zone: "CHAMPIONS" },
    { rank: 3, teamId: "mci", teamName: "Manchester City", shortName: "Man City", league: "ucl", sport: "soccer", played: 8, wins: 5, draws: 2, losses: 1, goalsFor: 19, goalsAgainst: 10, goalDiff: 9, points: 17, form: ["W", "D", "W", "L", "W"], zone: "CHAMPIONS" },
    { rank: 4, teamId: "ars", teamName: "Arsenal", shortName: "Arsenal", league: "ucl", sport: "soccer", played: 8, wins: 5, draws: 2, losses: 1, goalsFor: 16, goalsAgainst: 6, goalDiff: 10, points: 17, form: ["W", "W", "D", "W", "W"], zone: "CHAMPIONS" }
  ];

  const laliga: StandingRow[] = [
    { rank: 1, teamId: "rma", teamName: "Real Madrid", shortName: "Real Madrid", league: "laliga", sport: "soccer", played: 25, wins: 18, draws: 4, losses: 3, goalsFor: 57, goalsAgainst: 22, goalDiff: 35, points: 58, form: ["W", "W", "D", "W", "W"], zone: "CHAMPIONS" },
    { rank: 2, teamId: "bar", teamName: "FC Barcelona", shortName: "Barcelona", league: "laliga", sport: "soccer", played: 25, wins: 17, draws: 3, losses: 5, goalsFor: 62, goalsAgainst: 26, goalDiff: 36, points: 54, form: ["W", "W", "W", "L", "W"], zone: "CHAMPIONS" },
    { rank: 3, teamId: "atm", teamName: "Atletico Madrid", shortName: "Atletico", league: "laliga", sport: "soccer", played: 25, wins: 15, draws: 6, losses: 4, goalsFor: 44, goalsAgainst: 20, goalDiff: 24, points: 51, form: ["D", "W", "W", "D", "W"], zone: "CHAMPIONS" }
  ];

  const nfl: StandingRow[] = [
    { rank: 1, teamId: "kc", teamName: "Kansas City Chiefs", shortName: "Chiefs", league: "nfl", sport: "football", played: 17, wins: 14, draws: 0, losses: 3, goalsFor: 448, goalsAgainst: 312, goalDiff: 136, points: 14, winPct: 0.824, form: ["W", "W", "W", "L", "W"], zone: "PLAYOFFS" },
    { rank: 2, teamId: "buf", teamName: "Buffalo Bills", shortName: "Bills", league: "nfl", sport: "football", played: 17, wins: 13, draws: 0, losses: 4, goalsFor: 472, goalsAgainst: 344, goalDiff: 128, points: 13, winPct: 0.765, form: ["W", "L", "W", "W", "W"], zone: "PLAYOFFS" }
  ];

  const map: Record<LeagueKey, StandingRow[]> = { epl, nba, ucl, laliga, nfl };
  return map[league] ?? epl;
}

export function getSimulatedPlayers(filter?: {
  sport?: SportKey;
  teamName?: string;
  query?: string;
}): PlayerProfile[] {
  const players: PlayerProfile[] = [
    {
      id: "p-saka",
      name: "Bukayo Saka",
      teamId: "ars",
      teamName: "Arsenal",
      sport: "soccer",
      league: "epl",
      position: "RW",
      nationality: "England",
      age: 24,
      jerseyNumber: "7",
      seasonStats: {
        appearances: 24,
        goalsOrPpg: 14,
        assistsOrApg: 11,
        keyMetricLabel: "xG+xA / 90",
        keyMetricValue: "0.94",
        rating: 8.21
      },
      radarMetrics: [
        { metric: "Finishing", value: 86, fullMark: 100 },
        { metric: "Creation", value: 92, fullMark: 100 },
        { metric: "Dribbling", value: 90, fullMark: 100 },
        { metric: "Pressing", value: 84, fullMark: 100 },
        { metric: "Passing", value: 88, fullMark: 100 }
      ],
      recentLogs: [
        { date: "Today", opponent: "vs Liverpool", result: "LIVE 2-1", minutes: 68, primaryStat: 1, secondaryStat: 0, tertiaryStat: 4, rating: 8.6 },
        { date: "5d ago", opponent: "@ Wolves", result: "W 2-0", minutes: 90, primaryStat: 1, secondaryStat: 1, tertiaryStat: 5, rating: 8.4 },
        { date: "12d ago", opponent: "vs Aston Villa", result: "W 3-1", minutes: 85, primaryStat: 1, secondaryStat: 1, tertiaryStat: 3, rating: 8.2 },
        { date: "19d ago", opponent: "@ Newcastle", result: "D 1-1", minutes: 90, primaryStat: 0, secondaryStat: 1, tertiaryStat: 3, rating: 7.5 },
        { date: "26d ago", opponent: "vs Tottenham", result: "W 2-1", minutes: 90, primaryStat: 1, secondaryStat: 0, tertiaryStat: 4, rating: 8.1 }
      ]
    },
    {
      id: "p-salah",
      name: "Mohamed Salah",
      teamId: "liv",
      teamName: "Liverpool",
      sport: "soccer",
      league: "epl",
      position: "RW",
      nationality: "Egypt",
      age: 33,
      jerseyNumber: "11",
      seasonStats: {
        appearances: 25,
        goalsOrPpg: 21,
        assistsOrApg: 13,
        keyMetricLabel: "xG+xA / 90",
        keyMetricValue: "1.18",
        rating: 8.42
      },
      radarMetrics: [
        { metric: "Finishing", value: 95, fullMark: 100 },
        { metric: "Creation", value: 89, fullMark: 100 },
        { metric: "Dribbling", value: 88, fullMark: 100 },
        { metric: "Pressing", value: 78, fullMark: 100 },
        { metric: "Passing", value: 86, fullMark: 100 }
      ],
      recentLogs: [
        { date: "Today", opponent: "@ Arsenal", result: "LIVE 1-2", minutes: 68, primaryStat: 1, secondaryStat: 0, tertiaryStat: 3, rating: 8.0 },
        { date: "4d ago", opponent: "vs Everton", result: "W 3-0", minutes: 88, primaryStat: 2, secondaryStat: 1, tertiaryStat: 6, rating: 9.1 },
        { date: "11d ago", opponent: "@ Man City", result: "D 1-1", minutes: 90, primaryStat: 1, secondaryStat: 0, tertiaryStat: 4, rating: 7.9 },
        { date: "18d ago", opponent: "vs Brighton", result: "W 2-0", minutes: 90, primaryStat: 1, secondaryStat: 1, tertiaryStat: 5, rating: 8.5 }
      ]
    },
    {
      id: "p-haaland",
      name: "Erling Haaland",
      teamId: "mci",
      teamName: "Manchester City",
      sport: "soccer",
      league: "epl",
      position: "ST",
      nationality: "Norway",
      age: 25,
      jerseyNumber: "9",
      seasonStats: {
        appearances: 24,
        goalsOrPpg: 22,
        assistsOrApg: 4,
        keyMetricLabel: "Shot Conv.",
        keyMetricValue: "28.4%",
        rating: 8.15
      },
      radarMetrics: [
        { metric: "Finishing", value: 98, fullMark: 100 },
        { metric: "Creation", value: 65, fullMark: 100 },
        { metric: "Dribbling", value: 74, fullMark: 100 },
        { metric: "Pressing", value: 76, fullMark: 100 },
        { metric: "Aerial", value: 92, fullMark: 100 }
      ],
      recentLogs: [
        { date: "3d ago", opponent: "vs Chelsea", result: "W 2-1", minutes: 90, primaryStat: 2, secondaryStat: 0, tertiaryStat: 5, rating: 8.8 },
        { date: "10d ago", opponent: "@ Liverpool", result: "D 1-1", minutes: 90, primaryStat: 1, secondaryStat: 0, tertiaryStat: 3, rating: 7.6 }
      ]
    },
    {
      id: "p-tatum",
      name: "Jayson Tatum",
      teamId: "bos",
      teamName: "Boston Celtics",
      sport: "basketball",
      league: "nba",
      position: "SF",
      nationality: "USA",
      age: 27,
      jerseyNumber: "0",
      seasonStats: {
        appearances: 58,
        goalsOrPpg: 27.8,
        assistsOrApg: 5.7,
        keyMetricLabel: "RPG / TS%",
        keyMetricValue: "8.4 / 61.2%",
        rating: 9.05
      },
      radarMetrics: [
        { metric: "Scoring", value: 93, fullMark: 100 },
        { metric: "Playmaking", value: 84, fullMark: 100 },
        { metric: "Rebounding", value: 82, fullMark: 100 },
        { metric: "Defense", value: 85, fullMark: 100 },
        { metric: "3PT Shooting", value: 87, fullMark: 100 }
      ],
      recentLogs: [
        { date: "Today", opponent: "vs Lakers", result: "LIVE 84-79", minutes: 28, primaryStat: 26, secondaryStat: 7, tertiaryStat: 5, rating: 9.1 },
        { date: "2d ago", opponent: "@ Heat", result: "W 118-104", minutes: 36, primaryStat: 31, secondaryStat: 9, tertiaryStat: 6, rating: 9.2 },
        { date: "4d ago", opponent: "vs Knicks", result: "W 121-110", minutes: 37, primaryStat: 29, secondaryStat: 8, tertiaryStat: 7, rating: 8.9 },
        { date: "7d ago", opponent: "@ 76ers", result: "W 114-102", minutes: 35, primaryStat: 25, secondaryStat: 10, tertiaryStat: 4, rating: 8.6 }
      ]
    },
    {
      id: "p-lebron",
      name: "LeBron James",
      teamId: "lal",
      teamName: "Los Angeles Lakers",
      sport: "basketball",
      league: "nba",
      position: "SF",
      nationality: "USA",
      age: 41,
      jerseyNumber: "23",
      seasonStats: {
        appearances: 56,
        goalsOrPpg: 25.1,
        assistsOrApg: 8.6,
        keyMetricLabel: "RPG / FG%",
        keyMetricValue: "7.8 / 52.4%",
        rating: 8.85
      },
      radarMetrics: [
        { metric: "Scoring", value: 89, fullMark: 100 },
        { metric: "Playmaking", value: 96, fullMark: 100 },
        { metric: "Rebounding", value: 80, fullMark: 100 },
        { metric: "Defense", value: 76, fullMark: 100 },
        { metric: "Efficiency", value: 91, fullMark: 100 }
      ],
      recentLogs: [
        { date: "Today", opponent: "@ Celtics", result: "LIVE 79-84", minutes: 29, primaryStat: 24, secondaryStat: 6, tertiaryStat: 8, rating: 8.8 },
        { date: "2d ago", opponent: "@ Nets", result: "W 112-103", minutes: 35, primaryStat: 27, secondaryStat: 8, tertiaryStat: 10, rating: 9.0 }
      ]
    },
    {
      id: "p-jokic",
      name: "Nikola Jokic",
      teamId: "den",
      teamName: "Denver Nuggets",
      sport: "basketball",
      league: "nba",
      position: "C",
      nationality: "Serbia",
      age: 30,
      jerseyNumber: "15",
      seasonStats: {
        appearances: 59,
        goalsOrPpg: 29.2,
        assistsOrApg: 10.4,
        keyMetricLabel: "RPG / PER",
        keyMetricValue: "12.8 / 32.1",
        rating: 9.55
      },
      radarMetrics: [
        { metric: "Scoring", value: 95, fullMark: 100 },
        { metric: "Playmaking", value: 99, fullMark: 100 },
        { metric: "Rebounding", value: 96, fullMark: 100 },
        { metric: "Defense", value: 79, fullMark: 100 },
        { metric: "Efficiency", value: 98, fullMark: 100 }
      ],
      recentLogs: [
        { date: "2d ago", opponent: "vs Suns", result: "W 128-119", minutes: 37, primaryStat: 34, secondaryStat: 14, tertiaryStat: 12, rating: 9.7 },
        { date: "5d ago", opponent: "@ Clippers", result: "W 115-108", minutes: 36, primaryStat: 28, secondaryStat: 12, tertiaryStat: 11, rating: 9.3 }
      ]
    }
  ];

  return players.filter((p) => {
    if (filter?.sport && p.sport !== filter.sport) return false;
    if (
      filter?.teamName &&
      !p.teamName.toLowerCase().includes(filter.teamName.toLowerCase())
    ) {
      return false;
    }
    if (
      filter?.query &&
      !`${p.name} ${p.teamName} ${p.position}`
        .toLowerCase()
        .includes(filter.query.toLowerCase())
    ) {
      return false;
    }
    return true;
  });
}

export function getTeamInjuries(teamNameOrId: string): InjuryReport[] {
  const state = getState();
  const needle = teamNameOrId.toLowerCase();
  const seen = new Set<string>();
  const out: InjuryReport[] = [];

  for (const match of state.matches.values()) {
    for (const inj of match.injuries) {
      if (
        inj.teamId.toLowerCase() === needle ||
        inj.teamName.toLowerCase().includes(needle)
      ) {
        const key = `${inj.teamId}:${inj.playerName}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push(inj);
        }
      }
    }
  }
  return out;
}

export function getMockMatchStatusSummary(): {
  liveCount: number;
  upcomingCount: number;
  finishedCount: number;
  tickCount: number;
} {
  const matches = getSimulatedMatches();
  return {
    liveCount: matches.filter((m) => m.status === "LIVE").length,
    upcomingCount: matches.filter((m) => m.status === "UPCOMING").length,
    finishedCount: matches.filter((m) => m.status === "FINISHED").length,
    tickCount: getState().tickCount
  };
}

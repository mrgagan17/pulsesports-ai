import dns from "node:dns";
import {
  HeadToHeadRecord,
  InjuryReport,
  LeagueKey,
  LineupPlayer,
  MatchDetail,
  MatchStatsSummary,
  MatchStatus,
  MatchSummary,
  PlayEvent,
  PlayerProfile,
  SportKey,
  StandingRow,
  WinProbabilityPoint
} from "../types";
import {
  getSimulatedMatchDetail,
  getSimulatedPlayers,
  getSimulatedStandings
} from "../simulator";
import { SportsProviderAdapter } from "./base";

// Prefer IPv4 on Windows so ESPN CDN fetches do not stall on IPv6 NAT64 timeouts
try {
  dns.setDefaultResultOrder("ipv4first");
} catch {
  // Ignore in non-Node runtimes
}

const ESPN_LEAGUE_MAP: Record<
  LeagueKey,
  { sportPath: string; sport: SportKey; label: string }
> = {
  epl: { sportPath: "soccer/eng.1", sport: "soccer", label: "Premier League" },
  ucl: {
    sportPath: "soccer/uefa.champions",
    sport: "soccer",
    label: "UEFA Champions League"
  },
  laliga: { sportPath: "soccer/esp.1", sport: "soccer", label: "La Liga" },
  nba: { sportPath: "basketball/nba", sport: "basketball", label: "NBA" },
  nfl: { sportPath: "football/nfl", sport: "football", label: "NFL" }
};

interface EspnCompetitor {
  id?: string;
  homeAway: "home" | "away";
  score?: string;
  team?: {
    id?: string;
    displayName?: string;
    shortDisplayName?: string;
    abbreviation?: string;
    logo?: string;
    color?: string;
  };
  records?: { summary?: string }[];
  form?: string;
}

interface EspnEvent {
  id: string;
  date: string;
  status?: {
    displayClock?: string;
    period?: number;
    type?: {
      state?: "pre" | "in" | "post";
      shortDetail?: string;
    };
  };
  competitions?: {
    venue?: { fullName?: string; address?: { city?: string } };
    competitors?: EspnCompetitor[];
  }[];
}

function mapStatus(state?: string): MatchStatus {
  if (state === "in") return "LIVE";
  if (state === "post") return "FINISHED";
  return "UPCOMING";
}

function parseForm(formStr?: string): ("W" | "D" | "L")[] | undefined {
  if (!formStr) return undefined;
  const parsed = formStr
    .split("")
    .filter((c): c is "W" | "D" | "L" => c === "W" || c === "D" || c === "L")
    .slice(-5);
  return parsed.length ? parsed : undefined;
}

function statMap(
  stats?: { name?: string; value?: number; displayValue?: string }[]
): Record<string, { value: number; display: string }> {
  const out: Record<string, { value: number; display: string }> = {};
  for (const s of stats ?? []) {
    if (!s.name) continue;
    out[s.name] = {
      value: Number(s.value ?? s.displayValue ?? 0) || 0,
      display: String(s.displayValue ?? s.value ?? "0")
    };
  }
  return out;
}

/**
 * 100% Free Real-World Sports Data Adapter powered by ESPN's public endpoints.
 * No API key required.
 */
export class EspnSportsProvider implements SportsProviderAdapter {
  readonly name = "espn";

  async fetchMatches(league?: LeagueKey): Promise<MatchSummary[]> {
    const leagues = league
      ? [league]
      : (["epl", "nba", "ucl", "laliga", "nfl"] as LeagueKey[]);

    const results = await Promise.all(
      leagues.map(async (lg) => {
        const cfg = ESPN_LEAGUE_MAP[lg];
        const url = `https://site.api.espn.com/apis/site/v2/sports/${cfg.sportPath}/scoreboard`;
        try {
          const res = await fetch(url, { cache: "no-store" });
          if (!res.ok) return [] as MatchSummary[];
          const json = (await res.json()) as { events?: EspnEvent[] };
          return (json.events ?? []).slice(0, 10).map((ev): MatchSummary => {
            const comp = ev.competitions?.[0];
            const home = comp?.competitors?.find((c) => c.homeAway === "home");
            const away = comp?.competitors?.find((c) => c.homeAway === "away");
            const status = mapStatus(ev.status?.type?.state);

            return {
              id: `espn-${lg}-${ev.id}`,
              sport: cfg.sport,
              league: lg,
              leagueName: cfg.label,
              status,
              clock:
                ev.status?.type?.shortDetail ??
                ev.status?.displayClock ??
                (status === "UPCOMING" ? "Scheduled" : "Final"),
              period: ev.status?.period ? `Period ${ev.status.period}` : status,
              kickoffAt: ev.date,
              venue: comp?.venue?.fullName ?? "Official Venue",
              homeTeam: {
                id: home?.team?.id ?? "home",
                name: home?.team?.displayName ?? "Home Team",
                shortName: home?.team?.shortDisplayName ?? "Home",
                abbreviation: home?.team?.abbreviation ?? "HOM",
                logoUrl: home?.team?.logo,
                record: home?.records?.[0]?.summary,
                form: parseForm(home?.form),
                color: home?.team?.color ? `#${home.team.color}` : undefined
              },
              awayTeam: {
                id: away?.team?.id ?? "away",
                name: away?.team?.displayName ?? "Away Team",
                shortName: away?.team?.shortDisplayName ?? "Away",
                abbreviation: away?.team?.abbreviation ?? "AWY",
                logoUrl: away?.team?.logo,
                record: away?.records?.[0]?.summary,
                form: parseForm(away?.form),
                color: away?.team?.color ? `#${away.team.color}` : undefined
              },
              homeScore: Number(home?.score ?? 0),
              awayScore: Number(away?.score ?? 0),
              provider: "espn",
              isSimulated: false
            };
          });
        } catch {
          return [] as MatchSummary[];
        }
      })
    );

    return results.flat();
  }

  async fetchMatchDetail(matchId: string): Promise<MatchDetail | null> {
    if (!matchId.startsWith("espn-")) {
      return getSimulatedMatchDetail(matchId);
    }
    const parts = matchId.split("-");
    const leaguePart = parts[1] as LeagueKey;
    const eventId = parts.slice(2).join("-");
    const cfg = ESPN_LEAGUE_MAP[leaguePart];
    if (!cfg || !eventId) return null;

    try {
      const url = `https://site.api.espn.com/apis/site/v2/sports/${cfg.sportPath}/summary?event=${eventId}`;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return null;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = (await res.json()) as any;
      const comp = data.header?.competitions?.[0];
      const home: EspnCompetitor | undefined = comp?.competitors?.find(
        (c: EspnCompetitor) => c.homeAway === "home"
      );
      const away: EspnCompetitor | undefined = comp?.competitors?.find(
        (c: EspnCompetitor) => c.homeAway === "away"
      );

      const status = mapStatus(comp?.status?.type?.state);
      const homeScore = Number(home?.score ?? 0);
      const awayScore = Number(away?.score ?? 0);

      // Parse recent form from lastFiveGames if available
      const parseLastFive = (teamId?: string): ("W" | "D" | "L")[] | undefined => {
        const group = (data.lastFiveGames ?? []).find(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (g: any) => String(g.team?.id) === String(teamId)
        );
        if (!group?.events?.length) return undefined;
        return group.events
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .map((e: any) => e.gameResult)
          .filter((r: string): r is "W" | "D" | "L" => r === "W" || r === "D" || r === "L")
          .slice(0, 5);
      };

      // Parse plays / keyEvents into PlayEvent[]
      const rawPlays = data.plays ?? data.keyEvents ?? [];
      const events: PlayEvent[] = rawPlays
        .slice(-25)
        .reverse()
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((p: any, idx: number): PlayEvent => {
          const isScoring = Boolean(p.scoringPlay);
          const typeText = String(p.type?.text ?? p.type?.type ?? "").toLowerCase();
          return {
            id: String(p.id ?? `espn-play-${idx}`),
            minuteOrClock:
              p.clock?.displayValue ??
              p.period?.displayValue ??
              String(p.minute ?? ""),
            period: String(p.period?.displayValue ?? `P${p.period?.number ?? 1}`),
            teamId: String(p.team?.id ?? ""),
            teamName: String(p.team?.displayName ?? ""),
            type: typeText.includes("red")
              ? "RED_CARD"
              : typeText.includes("three")
                ? "THREE_POINTER"
                : isScoring
                  ? cfg.sport === "soccer"
                    ? "GOAL"
                    : "KEY_PLAY"
                  : "KEY_PLAY",
            title: String(p.shortDescription ?? p.type?.text ?? "Match Play"),
            description: String(p.text ?? p.shortDescription ?? "Play update"),
            homeScoreAfter: Number(p.homeScore ?? homeScore),
            awayScoreAfter: Number(p.awayScore ?? awayScore),
            isMomentumShift: isScoring || typeText.includes("red"),
            timestamp: String(p.wallclock ?? new Date().toISOString())
          };
        });

      // Parse win probability (ESPN returns 0..1 floats)
      const rawWinProb = data.winprobability ?? [];
      let winProbability: WinProbabilityPoint[] = [];
      if (rawWinProb.length > 0) {
        const step = Math.max(1, Math.floor(rawWinProb.length / 24));
        winProbability = rawWinProb
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .filter((_: any, i: number) => i % step === 0 || i === rawWinProb.length - 1)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .map((wp: any, idx: number) => {
            const hPct = Math.round(Number(wp.homeWinPercentage ?? 0.5) * 100);
            const tPct = Math.round(Number(wp.tiePercentage ?? 0) * 100);
            return {
              timeLabel: idx === 0 ? "Start" : `T${idx}`,
              homeWinPct: hPct,
              awayWinPct: Math.max(0, 100 - hPct - tPct),
              drawPct: tPct || undefined
            };
          });
      } else {
        const diff = homeScore - awayScore;
        const hPct = Math.max(10, Math.min(90, 50 + diff * 12));
        winProbability = [
          { timeLabel: "Pre", homeWinPct: 50, awayWinPct: 50 },
          { timeLabel: "Current", homeWinPct: hPct, awayWinPct: 100 - hPct }
        ];
      }

      // Parse boxscore / rosters for lineups
      const parseLineup = (sideIdx: number): LineupPlayer[] => {
        const boxPlayers =
          data.boxscore?.players?.[sideIdx]?.statistics?.[0]?.athletes ?? [];
        if (boxPlayers.length > 0) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          return boxPlayers.slice(0, 11).map((a: any) => ({
            id: String(a.athlete?.id ?? Math.random()),
            name: String(a.athlete?.displayName ?? "Player"),
            number: String(a.athlete?.jersey ?? "-"),
            position: String(a.athlete?.position?.abbreviation ?? "-"),
            isStarter: Boolean(a.starter ?? true)
          }));
        }
        const roster = data.rosters?.[sideIdx]?.roster ?? [];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return roster.slice(0, 11).map((r: any) => ({
          id: String(r.athlete?.id ?? Math.random()),
          name: String(r.athlete?.displayName ?? "Player"),
          number: String(r.jersey ?? "-"),
          position: String(r.position?.abbreviation ?? "-"),
          isStarter: Boolean(r.starter ?? true)
        }));
      };

      // Parse boxscore team stats
      const homeStats = statMap(data.boxscore?.teams?.[0]?.statistics);
      const awayStats = statMap(data.boxscore?.teams?.[1]?.statistics);
      const stats: MatchStatsSummary = {
        possessionHome: homeStats.possessionPct?.value,
        possessionAway: awayStats.possessionPct?.value,
        shotsHome:
          homeStats.totalShots?.value ??
          homeStats.fieldGoalsAttempted?.value ??
          homeStats.totalGoals?.value ??
          0,
        shotsAway:
          awayStats.totalShots?.value ??
          awayStats.fieldGoalsAttempted?.value ??
          awayStats.totalGoals?.value ??
          0,
        shotsOnTargetHome:
          homeStats.shotsOnTarget?.value ??
          homeStats.fieldGoalsMade?.value ??
          0,
        shotsOnTargetAway:
          awayStats.shotsOnTarget?.value ??
          awayStats.fieldGoalsMade?.value ??
          0,
        xgOrEfficiencyHome:
          homeStats.fieldGoalPct?.display
            ? `${homeStats.fieldGoalPct.display}% FG`
            : `${homeStats.goalAssists?.display ?? "0"} Ast`,
        xgOrEfficiencyAway:
          awayStats.fieldGoalPct?.display
            ? `${awayStats.fieldGoalPct.display}% FG`
            : `${awayStats.goalAssists?.display ?? "0"} Ast`,
        foulsOrTurnoversHome:
          homeStats.foulsCommitted?.value ?? homeStats.turnovers?.value ?? 0,
        foulsOrTurnoversAway:
          awayStats.foulsCommitted?.value ?? awayStats.turnovers?.value ?? 0
      };

      // Parse real injuries
      const injuries: InjuryReport[] = [];
      for (const teamGroup of data.injuries ?? []) {
        const tName = String(teamGroup.team?.displayName ?? "Team");
        const tId = String(teamGroup.team?.id ?? "");
        for (const inj of (teamGroup.injuries ?? []).slice(0, 6)) {
          const st = String(inj.status ?? "QUESTIONABLE").toUpperCase();
          injuries.push({
            playerName: String(inj.athlete?.displayName ?? "Player"),
            teamId: tId,
            teamName: tName,
            position: String(inj.athlete?.position?.abbreviation ?? "-"),
            status: st.includes("OUT")
              ? "OUT"
              : st.includes("DOUBT")
                ? "DOUBTFUL"
                : "QUESTIONABLE",
            reason: String(inj.details?.type ?? inj.type?.description ?? "Injury")
          });
        }
      }

      // Parse H2H from lastFiveGames or seasonseries
      const headToHead: HeadToHeadRecord[] = [];
      for (const series of data.seasonseries ?? []) {
        for (const ev of series.events ?? []) {
          const c0 = ev.competitors?.[0];
          const c1 = ev.competitors?.[1];
          if (c0 && c1) {
            headToHead.push({
              date: String(ev.date ?? "").slice(0, 10),
              league: cfg.label,
              homeTeam: String(c0.team?.displayName ?? "Team A"),
              awayTeam: String(c1.team?.displayName ?? "Team B"),
              homeScore: Number(c0.score ?? 0),
              awayScore: Number(c1.score ?? 0),
              winner:
                Number(c0.score ?? 0) > Number(c1.score ?? 0)
                  ? String(c0.team?.displayName ?? "Team A")
                  : Number(c1.score ?? 0) > Number(c0.score ?? 0)
                    ? String(c1.team?.displayName ?? "Team B")
                    : "Draw"
            });
          }
        }
      }

      return {
        id: matchId,
        sport: cfg.sport,
        league: leaguePart,
        leagueName: cfg.label,
        status,
        clock:
          comp?.status?.type?.shortDetail ??
          comp?.status?.displayClock ??
          status,
        period: comp?.status?.period
          ? `Period ${comp.status.period}`
          : status,
        kickoffAt: String(comp?.date ?? new Date().toISOString()),
        venue: String(
          data.gameInfo?.venue?.fullName ??
            comp?.venue?.fullName ??
            "Official Venue"
        ),
        homeTeam: {
          id: String(home?.team?.id ?? "home"),
          name: String(home?.team?.displayName ?? "Home Team"),
          shortName: String(home?.team?.shortDisplayName ?? "Home"),
          abbreviation: String(home?.team?.abbreviation ?? "HOM"),
          logoUrl: home?.team?.logo,
          record: home?.records?.[0]?.summary,
          form: parseLastFive(home?.team?.id) ?? parseForm(home?.form)
        },
        awayTeam: {
          id: String(away?.team?.id ?? "away"),
          name: String(away?.team?.displayName ?? "Away Team"),
          shortName: String(away?.team?.shortDisplayName ?? "Away"),
          abbreviation: String(away?.team?.abbreviation ?? "AWY"),
          logoUrl: away?.team?.logo,
          record: away?.records?.[0]?.summary,
          form: parseLastFive(away?.team?.id) ?? parseForm(away?.form)
        },
        homeScore,
        awayScore,
        provider: "espn",
        isSimulated: false,
        events,
        winProbability,
        homeLineup: parseLineup(0),
        awayLineup: parseLineup(1),
        stats,
        headToHead,
        injuries
      };
    } catch {
      return null;
    }
  }

  async fetchStandings(league: LeagueKey): Promise<StandingRow[]> {
    const cfg = ESPN_LEAGUE_MAP[league];
    if (!cfg) return getSimulatedStandings(league);

    try {
      const url = `https://site.api.espn.com/apis/v2/sports/${cfg.sportPath}/standings`;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return getSimulatedStandings(league);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const json = (await res.json()) as any;
      const entries = (json.children ?? []).flatMap(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (ch: any) => ch.standings?.entries ?? []
      );
      if (!entries.length) return getSimulatedStandings(league);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rows: StandingRow[] = entries.map((entry: any, idx: number) => {
        const s = statMap(entry.stats);
        const wins = s.wins?.value ?? 0;
        const losses = s.losses?.value ?? 0;
        const draws = s.ties?.value ?? 0;
        const played = s.gamesPlayed?.value ?? wins + losses + draws;
        const goalsFor = s.pointsFor?.value ?? s.avgPointsFor?.value ?? 0;
        const goalsAgainst =
          s.pointsAgainst?.value ?? s.avgPointsAgainst?.value ?? 0;
        const goalDiff =
          s.pointDifferential?.value ??
          s.differential?.value ??
          Math.round((goalsFor - goalsAgainst) * 10) / 10;
        const points = s.points?.value ?? wins;
        const rank = s.rank?.value ?? s.playoffSeed?.value ?? idx + 1;

        return {
          rank,
          teamId: String(entry.team?.id ?? idx),
          teamName: String(entry.team?.displayName ?? "Team"),
          shortName: String(entry.team?.shortDisplayName ?? entry.team?.name ?? "Team"),
          league,
          sport: cfg.sport,
          played,
          wins,
          draws,
          losses,
          goalsFor: Math.round(goalsFor * 10) / 10,
          goalsAgainst: Math.round(goalsAgainst * 10) / 10,
          goalDiff,
          points,
          winPct: s.leagueWinPercent?.value ?? s.winPercent?.value,
          form: parseForm(entry.team?.form) ?? ["W", "D", "W", "L", "W"],
          zone:
            rank <= 4
              ? cfg.sport === "soccer"
                ? "CHAMPIONS"
                : "PLAYOFFS"
              : rank >= 18 && cfg.sport === "soccer"
                ? "RELEGATION"
                : "NONE"
        };
      });

      return rows.sort((a, b) => a.rank - b.rank || b.points - a.points);
    } catch {
      return getSimulatedStandings(league);
    }
  }

  async fetchPlayers(filter?: {
    sport?: SportKey;
    teamName?: string;
    query?: string;
  }): Promise<PlayerProfile[]> {
    try {
      const targetLeagues: LeagueKey[] =
        filter?.sport === "basketball"
          ? ["nba"]
          : filter?.sport === "football"
            ? ["nfl"]
            : filter?.sport === "soccer"
              ? ["epl"]
              : ["epl", "nba"];

      const players: PlayerProfile[] = [];
      const seen = new Set<string>();

      for (const lg of targetLeagues) {
        const cfg = ESPN_LEAGUE_MAP[lg];
        const sbRes = await fetch(
          `https://site.api.espn.com/apis/site/v2/sports/${cfg.sportPath}/scoreboard`,
          { cache: "no-store" }
        );
        if (!sbRes.ok) continue;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const sb = (await sbRes.json()) as any;
        const events = (sb.events ?? []).slice(0, 3);

        for (const ev of events) {
          const sumRes = await fetch(
            `https://site.api.espn.com/apis/site/v2/sports/${cfg.sportPath}/summary?event=${ev.id}`,
            { cache: "no-store" }
          );
          if (!sumRes.ok) continue;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const sum = (await sumRes.json()) as any;

          for (const teamLeaderGroup of sum.leaders ?? []) {
            const teamName = String(
              teamLeaderGroup.team?.displayName ?? "Club"
            );
            const teamId = String(teamLeaderGroup.team?.id ?? "");
            for (const cat of teamLeaderGroup.leaders ?? []) {
              const top = cat.leaders?.[0];
              const ath = top?.athlete;
              if (!ath?.id || seen.has(String(ath.id))) continue;
              seen.add(String(ath.id));

              const statVal = Number(top.value ?? 0) || 0;
              players.push({
                id: `espn-p-${ath.id}`,
                name: String(ath.displayName ?? ath.fullName ?? "Athlete"),
                teamId,
                teamName,
                sport: cfg.sport,
                league: lg,
                position: String(ath.position?.abbreviation ?? "-"),
                nationality: "Pro",
                age: 25,
                jerseyNumber: String(ath.jersey ?? "-"),
                seasonStats: {
                  appearances: 1,
                  goalsOrPpg: statVal,
                  assistsOrApg: 0,
                  keyMetricLabel: String(cat.shortDisplayName ?? cat.displayName ?? "Stat"),
                  keyMetricValue: String(top.displayValue ?? statVal),
                  rating: Number((7.2 + Math.min(2.5, statVal / 12)).toFixed(1))
                },
                radarMetrics: [
                  { metric: "Impact", value: Math.min(98, 65 + statVal), fullMark: 100 },
                  { metric: "Efficiency", value: 82, fullMark: 100 },
                  { metric: "Consistency", value: 80, fullMark: 100 },
                  { metric: "Creation", value: 78, fullMark: 100 },
                  { metric: "Volume", value: Math.min(96, 60 + statVal), fullMark: 100 }
                ],
                recentLogs: [
                  {
                    date: String(ev.date ?? "").slice(0, 10),
                    opponent: String(ev.shortName ?? ev.name ?? "Match"),
                    result: String(top.summary ?? top.displayValue ?? "-"),
                    minutes: 0,
                    primaryStat: statVal,
                    secondaryStat: 0,
                    tertiaryStat: 0,
                    rating: Number((7.2 + Math.min(2.5, statVal / 12)).toFixed(1))
                  }
                ]
              });
            }
          }
        }
      }

      if (players.length > 0) {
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
    } catch {
      // Fallback if ESPN leaders unavailable for current fixture slate
    }

    return getSimulatedPlayers(filter);
  }
}

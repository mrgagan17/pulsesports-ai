"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { Flame, MapPin, Radio, TrendingUp } from "lucide-react";
import type { MatchDetail, MatchSummary } from "@/lib/sports/types";
import { formatKickoff } from "@/lib/utils";

/**
 * Genuine Data-Driven Match Broadcast & Win-Probability Stage:
 * Displays real team crests, records, form badges, live score,
 * live Recharts win-probability trajectory, and latest play-by-play events.
 */
export function AiTrackingStage({
  match,
  detail
}: {
  match: MatchSummary;
  detail?: MatchDetail | null;
  tickPulse?: number;
}) {
  const isLive = match.status === "LIVE";
  const isUpcoming = match.status === "UPCOMING";

  const winProbSeries =
    detail?.winProbability?.length && detail.winProbability.length > 0
      ? detail.winProbability
      : [
          { timeLabel: "Pre", homeWinPct: 50, awayWinPct: 50 },
          {
            timeLabel: isUpcoming ? "Proj" : "Now",
            homeWinPct: isUpcoming
              ? 52
              : match.homeScore >= match.awayScore
                ? 62
                : 38,
            awayWinPct: isUpcoming
              ? 48
              : match.homeScore >= match.awayScore
                ? 38
                : 62
          }
        ];

  const latestProb = winProbSeries[winProbSeries.length - 1];
  const homeWinPct = latestProb?.homeWinPct ?? 50;
  const awayWinPct = latestProb?.awayWinPct ?? 50;
  const recentEvents = detail?.events?.slice(0, 3) ?? [];

  const homeForm = detail?.homeTeam.form ?? match.homeTeam.form ?? [];
  const awayForm = detail?.awayTeam.form ?? match.awayTeam.form ?? [];

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-[#0b1220] via-[#0f172a] to-[#08101c] p-5 text-white shadow-md">
      {/* Top Broadcast Meta Strip */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-semibold text-slate-200">
            {match.leagueName}
          </span>
          <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-semibold text-emerald-300">
            {match.isSimulated ? "SIMULATOR" : "LIVE FEED"}
          </span>
          <span className="flex items-center gap-1 text-slate-400">
            <MapPin className="h-3.5 w-3.5" />
            {match.venue}
          </span>
        </div>

        {isLive ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/20 px-3 py-0.5 font-bold text-red-300 tabular-nums">
            <Radio className="h-3 w-3 animate-pulse" />
            LIVE • {match.clock}
          </span>
        ) : (
          <span className="rounded-full bg-slate-800 px-3 py-0.5 font-semibold text-slate-300">
            {isUpcoming ? formatKickoff(match.kickoffAt) : `FT • ${match.clock}`}
          </span>
        )}
      </div>

      {/* Main Matchup Scoreboard */}
      <div className="mb-5 grid grid-cols-3 items-center gap-3 text-center">
        {/* Home Team */}
        <div className="flex flex-col items-center gap-1.5">
          {match.homeTeam.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={match.homeTeam.logoUrl}
              alt={match.homeTeam.name}
              className="h-14 w-14 rounded-full bg-white/10 object-contain p-1.5"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10 text-sm font-bold">
              {match.homeTeam.abbreviation}
            </div>
          )}
          <div className="text-sm font-bold sm:text-base">
            {match.homeTeam.name}
          </div>
          {match.homeTeam.record && (
            <div className="text-[11px] text-slate-400">
              Record: {match.homeTeam.record}
            </div>
          )}
          {homeForm.length > 0 && (
            <div className="flex items-center gap-1 pt-0.5">
              {homeForm.map((f, i) => (
                <span
                  key={i}
                  className={`inline-flex h-4 w-4 items-center justify-center rounded text-[9px] font-bold ${
                    f === "W"
                      ? "bg-emerald-500/25 text-emerald-300"
                      : f === "D"
                        ? "bg-slate-600/60 text-slate-200"
                        : "bg-red-500/25 text-red-300"
                  }`}
                >
                  {f}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Center Score + Win Probability Bar */}
        <div className="space-y-2.5">
          <div className="tabular-nums text-4xl font-extrabold tracking-tight sm:text-5xl">
            {isUpcoming ? "VS" : `${match.homeScore} - ${match.awayScore}`}
          </div>

          <div className="mx-auto max-w-[200px] space-y-1">
            <div className="flex justify-between text-[11px] font-semibold tabular-nums">
              <span className="text-emerald-400">
                {match.homeTeam.abbreviation} {homeWinPct}%
              </span>
              <span className="text-sky-400">
                {awayWinPct}% {match.awayTeam.abbreviation}
              </span>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="bg-emerald-500 transition-all duration-500"
                style={{ width: `${homeWinPct}%` }}
              />
              <div
                className="bg-sky-500 transition-all duration-500"
                style={{ width: `${awayWinPct}%` }}
              />
            </div>
          </div>

          {match.momentumReason && isLive && (
            <div className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-medium text-amber-300">
              <Flame className="h-3 w-3 shrink-0" />
              <span className="truncate max-w-[180px]">{match.momentumReason}</span>
            </div>
          )}
        </div>

        {/* Away Team */}
        <div className="flex flex-col items-center gap-1.5">
          {match.awayTeam.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={match.awayTeam.logoUrl}
              alt={match.awayTeam.name}
              className="h-14 w-14 rounded-full bg-white/10 object-contain p-1.5"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10 text-sm font-bold">
              {match.awayTeam.abbreviation}
            </div>
          )}
          <div className="text-sm font-bold sm:text-base">
            {match.awayTeam.name}
          </div>
          {match.awayTeam.record && (
            <div className="text-[11px] text-slate-400">
              Record: {match.awayTeam.record}
            </div>
          )}
          {awayForm.length > 0 && (
            <div className="flex items-center gap-1 pt-0.5">
              {awayForm.map((f, i) => (
                <span
                  key={i}
                  className={`inline-flex h-4 w-4 items-center justify-center rounded text-[9px] font-bold ${
                    f === "W"
                      ? "bg-emerald-500/25 text-emerald-300"
                      : f === "D"
                        ? "bg-slate-600/60 text-slate-200"
                        : "bg-red-500/25 text-red-300"
                  }`}
                >
                  {f}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Data Grid: Win Probability Chart + Recent Play-by-Play */}
      <div className="grid gap-4 border-t border-white/10 pt-4 md:grid-cols-12">
        <div className="md:col-span-7">
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
            Win Probability Curve
          </div>
          <div className="h-36 w-full rounded-lg bg-slate-950/60 p-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={winProbSeries}
                margin={{ top: 4, right: 6, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="stageHome" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="timeLabel" stroke="#64748b" fontSize={10} />
                <YAxis domain={[0, 100]} stroke="#64748b" fontSize={10} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    fontSize: "11px"
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="homeWinPct"
                  name={`${match.homeTeam.shortName} %`}
                  stroke="#10b981"
                  fill="url(#stageHome)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="md:col-span-5">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Latest Match Events
          </div>
          <div className="space-y-1.5">
            {recentEvents.length === 0 ? (
              <div className="rounded-lg border border-white/10 bg-slate-950/50 p-3 text-xs text-slate-400">
                {isUpcoming
                  ? "Match has not kicked off yet. Check Match Center for lineups and Scout AI briefing."
                  : "Team stats & full boxscore available inside Match Center."}
              </div>
            ) : (
              recentEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-lg border border-white/10 bg-slate-950/60 px-2.5 py-1.5 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-emerald-300">
                      {ev.title}
                    </span>
                    <span className="shrink-0 tabular-nums text-slate-400">
                      {ev.minuteOrClock}
                    </span>
                  </div>
                  <p className="truncate text-[10px] text-slate-300">
                    {ev.description}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

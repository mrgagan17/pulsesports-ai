"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  Flame,
  MapPin,
  Radio,
  ShieldAlert,
  Users,
  Zap
} from "lucide-react";
import { Badge, Button, Card, Skeleton } from "@/components/ui/primitives";
import type { LiveMomentumInsight, MatchDetail } from "@/lib/sports/types";
import { WinProbabilityChart } from "./win-probability-chart";
import { ScoutBriefingPanel } from "./scout-briefing-panel";

type TabKey = "overview" | "timeline" | "lineups" | "h2h" | "scout";

export function MatchCenter({ matchId }: { matchId: string }) {
  const [match, setMatch] = useState<MatchDetail | null>(null);
  const [insights, setInsights] = useState<LiveMomentumInsight[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabKey>("overview");
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    const es = new EventSource(`/api/stream/scores?matchId=${encodeURIComponent(matchId)}`);

    es.addEventListener("snapshot", (ev) => {
      const payload = JSON.parse((ev as MessageEvent).data);
      if (payload.matchDetail) setMatch(payload.matchDetail);
      if (payload.insights) setInsights(payload.insights);
      setLoading(false);
    });

    es.addEventListener("scores", (ev) => {
      const payload = JSON.parse((ev as MessageEvent).data);
      if (payload.matchDetail) setMatch(payload.matchDetail);
    });

    es.addEventListener("momentum", (ev) => {
      const insight = JSON.parse((ev as MessageEvent).data) as LiveMomentumInsight;
      if (insight.matchId === matchId) {
        setInsights((prev) => [insight, ...prev].slice(0, 10));
      }
    });

    return () => es.close();
  }, [matchId]);

  async function triggerEvent(
    eventType: "GOAL" | "RED_CARD" | "COMEBACK" | "SCORING_RUN"
  ) {
    const res = await fetch("/api/sports/simulator", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "trigger", matchId, eventType })
    });
    const data = await res.json();
    if (data.match) setMatch(data.match);
    if (data.insight) setInsights((prev) => [data.insight, ...prev].slice(0, 10));
  }

  async function saveMatch() {
    if (!match) return;
    const res = await fetch("/api/user/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "match",
        matchId: match.id,
        sport: match.sport,
        league: match.league,
        homeTeam: match.homeTeam.name,
        awayTeam: match.awayTeam.name,
        kickoffAt: match.kickoffAt
      })
    });
    if (res.status === 401) {
      setSavedMsg("Sign in to save matches to MySQL");
      return;
    }
    setSavedMsg(res.ok ? "Match saved to alerts!" : "Could not save match");
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (!match) {
    return (
      <Card className="p-8 text-center">
        <p className="text-slate-500">Match not found.</p>
        <Link href="/" className="mt-3 inline-block font-medium text-[#108a00] underline">
          Back to Live Scoreboard
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#108a00]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Live Arena
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {match.isSimulated && (
            <>
              <Button variant="outline" size="sm" onClick={() => triggerEvent("GOAL")}>
                <Zap className="h-3.5 w-3.5 text-[#108a00]" />
                Trigger Goal/3PT
              </Button>
              <Button variant="outline" size="sm" onClick={() => triggerEvent("RED_CARD")}>
                <ShieldAlert className="h-3.5 w-3.5 text-red-500" />
                Trigger Red Card
              </Button>
              <Button variant="outline" size="sm" onClick={() => triggerEvent("COMEBACK")}>
                <Flame className="h-3.5 w-3.5 text-amber-500" />
                Trigger Comeback
              </Button>
            </>
          )}
          <Button variant="secondary" size="sm" onClick={saveMatch}>
            <Bookmark className="h-3.5 w-3.5" />
            Track Match
          </Button>
        </div>
      </div>

      {savedMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-[#108a00]">
          {savedMsg}
        </div>
      )}

      {/* Clean Full-Width Scoreboard Hero */}
      <Card className="border-slate-200 bg-white p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge variant="secondary">{match.leagueName}</Badge>
            <span className="flex items-center gap-1 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5" />
              {match.venue}
            </span>
          </div>
          {match.status === "LIVE" ? (
            <Badge variant="live" className="tabular-nums">
              <Radio className="h-3 w-3" />
              LIVE • {match.clock} ({match.period})
            </Badge>
          ) : (
            <Badge variant="info">{match.clock}</Badge>
          )}
        </div>

        <div className="grid grid-cols-3 items-center gap-4 text-center">
          <div className="flex flex-col items-center gap-2">
            {match.homeTeam.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={match.homeTeam.logoUrl}
                alt={match.homeTeam.name}
                className="h-14 w-14 rounded-full border border-slate-200 bg-slate-50 object-contain p-1.5"
              />
            )}
            <div className="text-base font-bold text-slate-900 sm:text-xl">
              {match.homeTeam.name}
            </div>
            <div className="text-xs text-slate-500">
              {match.homeTeam.record} • Form: {match.homeTeam.form?.join("-") ?? "N/A"}
            </div>
          </div>

          <div className="tabular-nums">
            <div className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              {match.status === "UPCOMING"
                ? "vs"
                : `${match.homeScore} - ${match.awayScore}`}
            </div>
            {match.momentumReason && (
              <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-medium text-amber-800">
                <Flame className="h-3 w-3 text-amber-500" />
                {match.momentumReason}
              </p>
            )}
          </div>

          <div className="flex flex-col items-center gap-2">
            {match.awayTeam.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={match.awayTeam.logoUrl}
                alt={match.awayTeam.name}
                className="h-14 w-14 rounded-full border border-slate-200 bg-slate-50 object-contain p-1.5"
              />
            )}
            <div className="text-base font-bold text-slate-900 sm:text-xl">
              {match.awayTeam.name}
            </div>
            <div className="text-xs text-slate-500">
              {match.awayTeam.record} • Form: {match.awayTeam.form?.join("-") ?? "N/A"}
            </div>
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            ["overview", "Win Probability & Stats"],
            ["timeline", `Play-by-Play (${match.events.length})`],
            ["lineups", "Lineups & Injuries"],
            ["h2h", "Head-to-Head"],
            ["scout", "AI Scout & Momentum"]
          ] as [TabKey, string][]
        ).map(([key, label]) => (
          <Button
            key={key}
            size="sm"
            variant={tab === key ? "default" : "ghost"}
            onClick={() => setTab(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-2">
            <h3 className="mb-3 text-sm font-semibold text-slate-900">
              Live Win Probability Trajectory
            </h3>
            <WinProbabilityChart
              data={match.winProbability}
              homeName={match.homeTeam.shortName}
              awayName={match.awayTeam.shortName}
            />
          </Card>

          <Card className="p-5">
            <h3 className="mb-4 text-sm font-semibold text-slate-900">
              Match Team Metrics
            </h3>
            <div className="space-y-3 text-xs">
              {[
                {
                  label: "Possession / Pace",
                  home: match.stats.possessionHome
                    ? `${match.stats.possessionHome}%`
                    : match.stats.xgOrEfficiencyHome,
                  away: match.stats.possessionAway
                    ? `${match.stats.possessionAway}%`
                    : match.stats.xgOrEfficiencyAway
                },
                {
                  label: "Total Shots / Yards",
                  home: match.stats.shotsHome,
                  away: match.stats.shotsAway
                },
                {
                  label: "On Target / FGM",
                  home: match.stats.shotsOnTargetHome,
                  away: match.stats.shotsOnTargetAway
                },
                {
                  label: "Expected / Efficiency",
                  home: match.stats.xgOrEfficiencyHome,
                  away: match.stats.xgOrEfficiencyAway
                },
                {
                  label: "Fouls / Turnovers",
                  home: match.stats.foulsOrTurnoversHome,
                  away: match.stats.foulsOrTurnoversAway
                }
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
                >
                  <span className="font-semibold tabular-nums text-[#108a00]">
                    {row.home}
                  </span>
                  <span className="text-slate-500">{row.label}</span>
                  <span className="font-semibold tabular-nums text-sky-600">
                    {row.away}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === "timeline" && (
        <Card className="p-5">
          <h3 className="mb-4 text-sm font-semibold text-slate-900">
            Play-by-Play Timeline
          </h3>
          {match.events.length === 0 ? (
            <p className="text-sm text-slate-500">
              No events recorded yet. Kickoff upcoming or trigger a simulated event above.
            </p>
          ) : (
            <div className="space-y-3">
              {match.events.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3"
                >
                  <Badge
                    variant={ev.isMomentumShift ? "warning" : "secondary"}
                    className="shrink-0 tabular-nums"
                  >
                    {ev.minuteOrClock}
                  </Badge>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {ev.title}
                      </span>
                      <span className="tabular-nums text-xs text-slate-500">
                        Score: {ev.homeScoreAfter} - {ev.awayScoreAfter}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{ev.description}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === "lineups" && (
        <div className="grid gap-6 md:grid-cols-2">
          {[
            { title: `${match.homeTeam.name} Lineup`, list: match.homeLineup },
            { title: `${match.awayTeam.name} Lineup`, list: match.awayLineup }
          ].map((side) => (
            <Card key={side.title} className="p-5">
              <div className="mb-3 flex items-center gap-2">
                <Users className="h-4 w-4 text-[#108a00]" />
                <h3 className="text-sm font-semibold text-slate-900">
                  {side.title}
                </h3>
              </div>
              <div className="space-y-2">
                {side.list.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-6 font-mono text-slate-500">
                        #{p.number}
                      </span>
                      <span className="font-medium text-slate-900">{p.name}</span>
                      <Badge variant="secondary" className="text-[10px]">
                        {p.position}
                      </Badge>
                    </div>
                    {p.rating && (
                      <Badge variant="default" className="tabular-nums">
                        {p.rating}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          ))}

          {match.injuries.length > 0 && (
            <Card className="p-5 md:col-span-2">
              <h3 className="mb-3 text-sm font-semibold text-slate-900">
                Injury &amp; Availability Report
              </h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {match.injuries.map((inj) => (
                  <div
                    key={inj.playerName}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">
                        {inj.playerName}
                      </span>{" "}
                      <span className="text-slate-500">
                        ({inj.teamName} • {inj.position})
                      </span>
                      <p className="text-[11px] text-slate-500">{inj.reason}</p>
                    </div>
                    <Badge variant="warning">{inj.status}</Badge>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {tab === "h2h" && (
        <Card className="p-5">
          <h3 className="mb-4 text-sm font-semibold text-slate-900">
            Head-to-Head History
          </h3>
          {match.headToHead.length === 0 ? (
            <p className="text-sm text-slate-500">No recent head-to-head records.</p>
          ) : (
            <div className="space-y-2.5">
              {match.headToHead.map((h, i) => (
                <div
                  key={i}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-4 py-2.5 text-sm"
                >
                  <span className="text-xs text-slate-500">
                    {h.date} • {h.league}
                  </span>
                  <span className="font-medium text-slate-900">
                    {h.homeTeam}{" "}
                    <strong className="mx-2 tabular-nums text-[#108a00]">
                      {h.homeScore} - {h.awayScore}
                    </strong>{" "}
                    {h.awayTeam}
                  </span>
                  <Badge variant="secondary">{h.winner}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === "scout" && (
        <ScoutBriefingPanel matchId={match.id} liveInsights={insights} />
      )}
    </div>
  );
}

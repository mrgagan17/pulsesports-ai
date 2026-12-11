"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  Activity,
  Clock,
  Flame,
  Heart,
  Home,
  Lock,
  Play,
  Radio,
  RotateCcw,
  Share2,
  Star,
  Zap
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Skeleton
} from "@/components/ui/primitives";
import type {
  LeagueKey,
  LiveMomentumInsight,
  MatchDetail,
  MatchStatus,
  MatchSummary,
  SportKey
} from "@/lib/sports/types";
import type { ScoutBriefingResult } from "@/lib/agents/scout-agent";
import { AiTrackingStage } from "./ai-tracking-stage";
import { DigestBanner } from "./digest-banner";
import { MatchCard } from "./match-card";

type TierMode = "telemetry" | "scout" | "digest";

export function LiveDashboard() {
  const { status: authStatus } = useSession();
  const isAuthenticated = authStatus === "authenticated";

  const showSimulatorControls =
    process.env.NEXT_PUBLIC_ENABLE_SIMULATOR === "true";

  const [providerMode, setProviderMode] = useState<"espn" | "mock">("espn");
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [featuredId, setFeaturedId] = useState<string>("");
  const [featuredDetail, setFeaturedDetail] = useState<MatchDetail | null>(null);
  const [scoutReport, setScoutReport] = useState<ScoutBriefingResult | null>(null);
  const [insights, setInsights] = useState<LiveMomentumInsight[]>([]);
  const [favoriteTeamIds, setFavoriteTeamIds] = useState<Set<string>>(
    () => new Set()
  );
  const [loading, setLoading] = useState(true);
  const [sseConnected, setSseConnected] = useState(false);
  const [tickPulse, setTickPulse] = useState(0);

  const [tierMode, setTierMode] = useState<TierMode>("telemetry");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [sportFilter, setSportFilter] = useState<SportKey | "all">("all");
  const [leagueFilter, setLeagueFilter] = useState<LeagueKey | "all">("all");
  const [statusFilter, setStatusFilter] = useState<MatchStatus | "all">("all");
  const [myTeamsOnly, setMyTeamsOnly] = useState(false);
  const [simBusy, setSimBusy] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      fetch("/api/user/favorites")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.teams)) {
            setFavoriteTeamIds(
              new Set(d.teams.map((t: { teamId: string }) => t.teamId.toLowerCase()))
            );
          }
        })
        .catch(() => {});
    } else {
      setFavoriteTeamIds(new Set());
      setMyTeamsOnly(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    const query = new URLSearchParams({ provider: providerMode });
    if (featuredId) query.set("matchId", featuredId);
    const es = new EventSource(`/api/stream/scores?${query.toString()}`);

    es.onopen = () => setSseConnected(true);
    es.onerror = () => setSseConnected(false);

    es.addEventListener("snapshot", (ev) => {
      const payload = JSON.parse((ev as MessageEvent).data);
      const list = (payload.matches ?? []) as MatchSummary[];
      setMatches(list);
      if (list.length > 0 && !list.some((m) => m.id === featuredId)) {
        const preferred = list.find((m) => m.status === "LIVE") ?? list[0];
        setFeaturedId(preferred.id);
      }
      if (payload.matchDetail) setFeaturedDetail(payload.matchDetail);
      const incomingInsights = (payload.insights ?? []) as LiveMomentumInsight[];
      setInsights(
        providerMode === "espn"
          ? incomingInsights.filter((i) => !i.matchId.startsWith("sim-"))
          : incomingInsights
      );
      setLoading(false);
    });

    es.addEventListener("scores", (ev) => {
      const payload = JSON.parse((ev as MessageEvent).data);
      if (payload.matches) setMatches(payload.matches);
      if (payload.matchDetail) setFeaturedDetail(payload.matchDetail);
      setTickPulse((p) => p + 1);
    });

    es.addEventListener("momentum", (ev) => {
      const insight = JSON.parse((ev as MessageEvent).data) as LiveMomentumInsight;
      if (providerMode === "espn" && insight.matchId.startsWith("sim-")) {
        return;
      }
      setInsights((prev) => [insight, ...prev].slice(0, 8));
    });

    return () => {
      es.close();
    };
  }, [featuredId, providerMode]);

  useEffect(() => {
    if (tierMode === "scout" && featuredId && isAuthenticated) {
      fetch(`/api/agents/scout?matchId=${encodeURIComponent(featuredId)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.report) setScoutReport(d.report);
        })
        .catch(() => {});
    }
  }, [tierMode, featuredId, isAuthenticated]);

  async function runSimAction(
    action: "tick" | "reset" | "trigger",
    matchId?: string,
    eventType?: "GOAL" | "RED_CARD" | "COMEBACK" | "SCORING_RUN"
  ) {
    setSimBusy(true);
    try {
      const res = await fetch("/api/sports/simulator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, matchId, eventType })
      });
      const data = await res.json();
      if (data.insight) {
        setInsights((prev) => [data.insight, ...prev].slice(0, 8));
      }
      if (Array.isArray(data.insights) && data.insights.length) {
        setInsights((prev) => [...data.insights, ...prev].slice(0, 8));
      }
      const [mRes, dRes] = await Promise.all([
        fetch("/api/sports/matches").then((r) => r.json()),
        fetch(`/api/sports/matches/${encodeURIComponent(featuredId)}`).then((r) =>
          r.json()
        )
      ]);
      if (mRes.matches) setMatches(mRes.matches);
      if (dRes.match) setFeaturedDetail(dRes.match);
      setTickPulse((p) => p + 1);
    } finally {
      setSimBusy(false);
    }
  }

  async function handleSaveFeatured() {
    if (!featuredMatch) return;
    const res = await fetch("/api/user/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "match",
        matchId: featuredMatch.id,
        sport: featuredMatch.sport,
        league: featuredMatch.league,
        homeTeam: featuredMatch.homeTeam.name,
        awayTeam: featuredMatch.awayTeam.name,
        kickoffAt: featuredMatch.kickoffAt
      })
    });
    setSavedNotice(
      res.status === 401
        ? "Sign in to save matches to MySQL"
        : res.ok
          ? "Match saved to your Game-Day Alerts!"
          : "Could not save match"
    );
    setTimeout(() => setSavedNotice(null), 3000);
  }

  async function handleShare() {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(window.location.href).catch(() => {});
      setSavedNotice("Link copied to clipboard!");
      setTimeout(() => setSavedNotice(null), 2500);
    }
  }

  const featuredMatch =
    matches.find((m) => m.id === featuredId) ??
    matches.find((m) => m.status === "LIVE") ??
    matches[0];

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      if (sportFilter !== "all" && m.sport !== sportFilter) return false;
      if (leagueFilter !== "all" && m.league !== leagueFilter) return false;
      if (statusFilter !== "all" && m.status !== statusFilter) return false;
      if (myTeamsOnly) {
        const isMine =
          favoriteTeamIds.has(m.homeTeam.id.toLowerCase()) ||
          favoriteTeamIds.has(m.awayTeam.id.toLowerCase());
        if (!isMine) return false;
      }
      return true;
    });
  }, [matches, sportFilter, leagueFilter, statusFilter, myTeamsOnly, favoriteTeamIds]);

  const liveMatches = matches.filter((m) => m.status === "LIVE");
  const latestProb =
    featuredDetail?.winProbability?.[featuredDetail.winProbability.length - 1];

  return (
    <div className="space-y-8">
      {/* Top Breadcrumb + Save/Share Row (matching screenshot) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <Home className="h-3.5 w-3.5" />
          <span>/</span>
          <span>Sports AI</span>
          <span>/</span>
          <span>Real-Time Tracking &amp; Scoring</span>
          {featuredMatch && (
            <>
              <span>/</span>
              <span className="font-medium text-slate-800">
                {featuredMatch.leagueName}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs font-medium text-[#108a00]">
          <button
            type="button"
            onClick={handleSaveFeatured}
            className="inline-flex items-center gap-1 hover:underline"
          >
            <Heart className="h-3.5 w-3.5" />
            Save
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1 hover:underline"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-[#108a00]">
          {savedNotice}
        </div>
      )}

      {/* 2-Column Showcase Hero (Left: Title + AI Tracking Stage | Right: 3-Mode Selector Card) */}
      {loading || !featuredMatch ? (
        <div className="grid gap-8 lg:grid-cols-12">
          <Skeleton className="h-[440px] lg:col-span-8" />
          <Skeleton className="h-[440px] lg:col-span-4" />
        </div>
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-12">
          {/* Left Main Column */}
          <div className="space-y-4 lg:col-span-8">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {featuredMatch.homeTeam.name} vs {featuredMatch.awayTeam.name}
              </h1>
              <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-[#108a00]">
                    <Activity className="h-3 w-3" />
                  </span>
                  {featuredMatch.leagueName}
                </span>
                <Badge variant={sseConnected ? "default" : "secondary"} className="gap-1">
                  <Radio className="h-3 w-3" />
                  {sseConnected ? "Live Updates Active" : "Connecting..."}
                </Badge>
                <span className="text-slate-500">{featuredMatch.venue}</span>
              </div>
            </div>

            {/* Featured Match Broadcast Stage */}
            <AiTrackingStage
              match={featuredMatch}
              detail={featuredDetail}
              tickPulse={tickPulse}
            />

            {/* Match Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-semibold text-slate-600">
                  Featured Matches:
                </span>
                {matches.slice(0, 4).map((m) => (
                  <Button
                    key={m.id}
                    size="sm"
                    variant={featuredId === m.id ? "default" : "outline"}
                    onClick={() => setFeaturedId(m.id)}
                  >
                    {m.homeTeam.abbreviation} vs {m.awayTeam.abbreviation}
                  </Button>
                ))}
              </div>

              {showSimulatorControls && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    size="sm"
                    variant={providerMode === "espn" ? "default" : "outline"}
                    onClick={() => {
                      setLoading(true);
                      setInsights([]);
                      setFeaturedId("");
                      setProviderMode("espn");
                    }}
                  >
                    Live Feed
                  </Button>
                  <Button
                    size="sm"
                    variant={providerMode === "mock" ? "default" : "outline"}
                    onClick={() => {
                      setLoading(true);
                      setInsights([]);
                      setFeaturedId("sim-epl-ars-liv");
                      setProviderMode("mock");
                    }}
                  >
                    Simulator
                  </Button>
                  {providerMode === "mock" && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={simBusy}
                        onClick={() => runSimAction("tick")}
                      >
                        <Play className="h-3.5 w-3.5 text-[#108a00]" />
                        Tick
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={simBusy}
                        onClick={() =>
                          runSimAction(
                            "trigger",
                            featuredMatch.id,
                            featuredMatch.sport === "basketball" ? "SCORING_RUN" : "GOAL"
                          )
                        }
                      >
                        <Zap className="h-3.5 w-3.5 text-amber-500" />
                        Sim Event
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={simBusy}
                        onClick={() => runSimAction("reset")}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Sticky 3-Tier Inspector Card (matching screenshot) */}
          <Card className="border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-28 lg:col-span-4">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-800">
                Select intelligence mode
              </span>
              <Link
                href={`/matches/${featuredMatch.id}`}
                className="text-xs font-semibold text-[#108a00] hover:underline"
              >
                Compare modes
              </Link>
            </div>

            {/* 3 Circular Radio Tiers (matching Starter / Standard / Advanced layout) */}
            <div className="grid grid-cols-3 gap-2 border-b border-slate-200 pb-4 text-center">
              {(
                [
                  {
                    key: "telemetry" as const,
                    label: "Live Stats",
                    metric: `${latestProb?.homeWinPct ?? 64}%`
                  },
                  {
                    key: "scout" as const,
                    label: "AI Scout",
                    metric: `${featuredDetail?.injuries.length ?? 0} Inj`
                  },
                  {
                    key: "digest" as const,
                    label: "Momentum",
                    metric: `${insights.length} Alerts`
                  }
                ]
              ).map((t) => {
                const active = tierMode === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTierMode(t.key)}
                    className="flex flex-col items-center gap-1.5 rounded-lg p-1.5 transition hover:bg-slate-50"
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                        active ? "border-[#108a00]" : "border-slate-300"
                      }`}
                    >
                      {active && (
                        <span className="h-2.5 w-2.5 rounded-full bg-[#108a00]" />
                      )}
                    </span>
                    <span
                      className={`text-xs ${
                        active ? "font-semibold text-slate-900" : "text-slate-500"
                      }`}
                    >
                      {t.label}
                    </span>
                    <span className="tabular-nums text-base font-bold text-slate-900">
                      {t.metric}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Tier Content */}
            <div className="mt-4 space-y-4">
              {tierMode === "telemetry" && (
                <>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Match Snapshot
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      Live win odds, team form, and key match stats for{" "}
                      <strong>{featuredMatch.homeTeam.shortName}</strong> vs{" "}
                      <strong>{featuredMatch.awayTeam.shortName}</strong>.
                    </p>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    {[
                      {
                        label: `${featuredMatch.homeTeam.shortName} Win Odds`,
                        value: `${latestProb?.homeWinPct ?? 50}%`
                      },
                      {
                        label: `${featuredMatch.awayTeam.shortName} Win Odds`,
                        value: `${latestProb?.awayWinPct ?? 50}%`
                      },
                      {
                        label: "Attack / Efficiency",
                        value: `${featuredDetail?.stats.xgOrEfficiencyHome ?? "N/A"}`
                      },
                      {
                        label: `${featuredMatch.homeTeam.shortName} Form`,
                        value:
                          featuredDetail?.homeTeam.form?.join("-") ||
                          featuredMatch.homeTeam.form?.join("-") ||
                          "N/A"
                      },
                      {
                        label: `${featuredMatch.awayTeam.shortName} Form`,
                        value:
                          featuredDetail?.awayTeam.form?.join("-") ||
                          featuredMatch.awayTeam.form?.join("-") ||
                          "N/A"
                      },
                      {
                        label: "Key Plays Tracked",
                        value: `${featuredDetail?.events.length ?? 0}`
                      }
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between"
                      >
                        <span className="border-b border-dashed border-slate-300 text-slate-600">
                          {row.label}
                        </span>
                        <span className="tabular-nums font-semibold text-slate-900">
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {tierMode === "scout" && (
                <>
                  {!isAuthenticated ? (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-center text-xs">
                      <Lock className="mx-auto mb-2 h-5 w-5 text-[#108a00]" />
                      <p className="font-semibold text-slate-900">
                        Sign in to unlock AI Scout Briefings
                      </p>
                      <p className="mt-1 text-slate-600">
                        Get tactical pre-match matchups &amp; X-factor player picks.
                      </p>
                      <Link href="/login" className="mt-3 inline-block">
                        <Button size="sm" className="rounded-full">
                          Sign In
                        </Button>
                      </Link>
                    </div>
                  ) : (
                    <>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          Pre-Match Scout Briefing
                        </h3>
                        <p className="mt-1 text-xs text-slate-600">
                          {scoutReport?.summary ??
                            "Autonomous LangGraph Scout Agent analyzing form, H2H, and X-factor players."}
                        </p>
                      </div>
                      <div className="space-y-2 text-xs">
                        {(scoutReport?.xFactorPlayers ?? []).slice(0, 2).map((xf) => (
                          <div
                            key={xf.name}
                            className="rounded-lg border border-slate-200 bg-slate-50 p-2.5"
                          >
                            <div className="font-semibold text-[#108a00]">
                              X-Factor: {xf.name} ({xf.team})
                            </div>
                            <p className="mt-0.5 text-slate-600">{xf.reason}</p>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}

              {tierMode === "digest" && (
                <>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Live Momentum Shift Alerts
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      Autonomous commentary triggered on red cards, scoring runs, and late comebacks.
                    </p>
                  </div>
                  <div className="space-y-2 text-xs">
                    {insights.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-slate-200 p-3 text-slate-500">
                        Click <strong>Simulate Event</strong> to trigger a live momentum insight.
                      </p>
                    ) : (
                      insights.slice(0, 3).map((ins, i) => (
                        <div
                          key={i}
                          className="rounded-lg border border-amber-200 bg-amber-50 p-2.5"
                        >
                          <div className="font-semibold text-amber-800">
                            {ins.clock} • {ins.headline}
                          </div>
                          <p className="mt-0.5 text-slate-700">{ins.insight}</p>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}

              <div className="border-t border-slate-100 pt-3">
                <div className="mb-3 flex items-start gap-2 text-xs text-slate-600">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  <div>
                    <div className="font-semibold text-slate-800">
                      {featuredMatch.status === "LIVE"
                        ? `In Play — ${featuredMatch.clock}`
                        : featuredMatch.clock}
                    </div>
                    <div>{featuredMatch.venue}</div>
                  </div>
                </div>

                <Link href={`/matches/${featuredMatch.id}`} className="block">
                  <Button className="w-full rounded-full bg-[#108a00] font-semibold text-white hover:bg-[#14a800]">
                    Open Full Match Center →
                  </Button>
                </Link>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Morning Game-Day Digest Section */}
      <DigestBanner />

      {/* Full Filterable Live Scoreboard + Momentum Stream */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900">
              All Live &amp; Upcoming Fixtures
            </h2>
            <Badge variant="live">
              <Radio className="h-3 w-3" />
              {liveMatches.length} Live
            </Badge>
          </div>

          <Button
            size="sm"
            variant={myTeamsOnly ? "default" : "outline"}
            onClick={() => {
              if (!isAuthenticated) {
                setSavedNotice("Sign in to filter by your favorite teams.");
                setTimeout(() => setSavedNotice(null), 3000);
                return;
              }
              setMyTeamsOnly(!myTeamsOnly);
            }}
          >
            {isAuthenticated ? (
              <Star className="h-3.5 w-3.5" />
            ) : (
              <Lock className="h-3.5 w-3.5" />
            )}
            My Teams Only
          </Button>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
          <div className="flex flex-wrap gap-1">
            {(["all", "soccer", "basketball", "football"] as const).map((sp) => (
              <Button
                key={sp}
                size="sm"
                variant={sportFilter === sp ? "default" : "ghost"}
                onClick={() => {
                  setSportFilter(sp);
                  setLeagueFilter("all");
                }}
              >
                {sp === "all" ? "All Sports" : sp.charAt(0).toUpperCase() + sp.slice(1)}
              </Button>
            ))}
          </div>

          <div className="h-5 w-px bg-slate-200" />

          <div className="flex flex-wrap gap-1">
            {(["all", "epl", "ucl", "nba", "nfl"] as const).map((lg) => (
              <Button
                key={lg}
                size="sm"
                variant={leagueFilter === lg ? "secondary" : "ghost"}
                onClick={() => setLeagueFilter(lg)}
              >
                {lg === "all" ? "All Leagues" : lg.toUpperCase()}
              </Button>
            ))}
          </div>

          <div className="h-5 w-px bg-slate-200" />

          <div className="flex flex-wrap gap-1">
            {(["all", "LIVE", "UPCOMING", "FINISHED"] as const).map((st) => (
              <Button
                key={st}
                size="sm"
                variant={statusFilter === st ? "secondary" : "ghost"}
                onClick={() => setStatusFilter(st)}
              >
                {st === "all" ? "All Status" : st}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
            {filteredMatches.map((m) => (
              <MatchCard
                key={m.id}
                match={m}
                isFavoriteTeam={
                  favoriteTeamIds.has(m.homeTeam.id.toLowerCase()) ||
                  favoriteTeamIds.has(m.awayTeam.id.toLowerCase())
                }
              />
            ))}
          </div>

          <Card className="border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-900">
                  Live Momentum AI Feed
                </h3>
              </div>
              <Badge variant="warning" className="text-[10px]">
                Autonomous
              </Badge>
            </div>
            {insights.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                Monitoring play-by-play stream. Click <strong>Simulate Event</strong> above to generate tactical momentum insights.
              </p>
            ) : (
              <div className="space-y-2.5">
                {insights.map((ins, idx) => (
                  <div
                    key={`${ins.matchId}-${idx}`}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="font-semibold text-amber-700">
                        {ins.headline}
                      </span>
                      <Badge variant="secondary" className="text-[10px]">
                        {ins.clock}
                      </Badge>
                    </div>
                    <p className="leading-relaxed text-slate-700">{ins.insight}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </section>
    </div>
  );
}

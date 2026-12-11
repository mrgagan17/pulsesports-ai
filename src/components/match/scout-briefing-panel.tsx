"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Bot, Flame, Lock, RefreshCw, ShieldAlert, Wrench } from "lucide-react";
import { Badge, Button, Card, Skeleton } from "@/components/ui/primitives";
import type { ScoutBriefingResult } from "@/lib/agents/scout-agent";
import type { LiveMomentumInsight } from "@/lib/sports/types";

export function ScoutBriefingPanel({
  matchId,
  liveInsights
}: {
  matchId: string;
  liveInsights: LiveMomentumInsight[];
}) {
  const { status } = useSession();
  const [briefing, setBriefing] = useState<ScoutBriefingResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);

  async function fetchBriefing(forcePost = false) {
    if (forcePost) setRegenerating(true);
    try {
      const res = await fetch(
        forcePost ? "/api/agents/scout" : `/api/agents/scout?matchId=${encodeURIComponent(matchId)}`,
        forcePost
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ matchId })
            }
          : undefined
      );
      if (res.ok) {
        const data = await res.json();
        setBriefing(data.report);
      }
    } finally {
      setLoading(false);
      setRegenerating(false);
    }
  }

  useEffect(() => {
    if (status === "authenticated") {
      fetchBriefing(false);
    } else if (status === "unauthenticated") {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId, status]);

  if (status !== "authenticated") {
    return (
      <Card className="border-slate-200 bg-white p-6 text-center">
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-[#108a00]">
          <Lock className="h-5 w-5" />
        </div>
        <h3 className="text-base font-bold text-slate-900">
          Sign in to unlock AI Scout &amp; Tactical Briefings
        </h3>
        <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
          Public match scores, timelines, lineups, and head-to-head records are open to all visitors. Sign in to run autonomous LangGraph Scout Briefings.
        </p>
        <Link
          href={`/login?callbackUrl=${encodeURIComponent(`/matches/${matchId}`)}`}
          className="mt-4 inline-block"
        >
          <Button className="rounded-full px-6">Sign In to Run Scout Agent</Button>
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="border-emerald-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-[#108a00]" />
            <h3 className="text-sm font-semibold text-slate-900">
              Scout &amp; Match Analyst Briefing
            </h3>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={regenerating}
            onClick={() => fetchBriefing(true)}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? "animate-spin" : ""}`} />
            Run Scout Agent
          </Button>
        </div>

        {loading ? (
          <Skeleton className="h-36 w-full" />
        ) : briefing ? (
          <div className="space-y-3 text-sm">
            <div className="flex flex-wrap items-center gap-1.5">
              <Wrench className="h-3.5 w-3.5 text-slate-400" />
              {briefing.toolsCalled?.map((t) => (
                <Badge key={t} variant="secondary" className="text-[10px]">
                  {t}
                </Badge>
              ))}
              <span className="ml-auto text-[11px] text-slate-500">
                {briefing.modelUsed}
              </span>
            </div>

            {briefing.xFactorPlayers?.length ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {briefing.xFactorPlayers.map((xf) => (
                  <div
                    key={xf.name}
                    className="rounded-lg border border-slate-200 bg-emerald-50/40 p-2.5 text-xs"
                  >
                    <div className="font-semibold text-[#108a00]">
                      X-Factor: {xf.name} ({xf.team})
                    </div>
                    <p className="mt-1 text-slate-700">{xf.reason}</p>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800">
              {briefing.contentMarkdown}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">Unable to load scout report.</p>
        )}
      </Card>

      <Card className="border-amber-200 bg-white p-4">
        <div className="mb-3 flex items-center gap-2">
          <Flame className="h-4 w-4 text-amber-500" />
          <h3 className="text-sm font-semibold text-slate-900">
            Live Commentary &amp; Momentum Agent
          </h3>
        </div>
        {liveInsights.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-500">
            <ShieldAlert className="h-4 w-4 shrink-0 text-slate-400" />
            Watching play-by-play stream. Trigger a simulated goal, red card, or
            comeback to observe real-time momentum analysis.
          </div>
        ) : (
          <div className="space-y-2.5">
            {liveInsights.map((ins, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs"
              >
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-semibold text-amber-800">
                    {ins.headline}
                  </span>
                  <Badge variant="secondary" className="text-[10px]">
                    {ins.clock}
                  </Badge>
                </div>
                <p className="text-slate-700">{ins.insight}</p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

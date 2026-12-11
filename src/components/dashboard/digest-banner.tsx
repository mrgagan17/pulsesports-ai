"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Lock, RefreshCw, Sunrise } from "lucide-react";
import { Badge, Button, Card, Skeleton } from "@/components/ui/primitives";
import type { GameDayDigestResult } from "@/lib/agents/digest-agent";

export function DigestBanner() {
  const { status } = useSession();
  const [digest, setDigest] = useState<GameDayDigestResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function loadDigest(regenerate = false) {
    if (regenerate) setRefreshing(true);
    try {
      const res = await fetch("/api/agents/digest", {
        method: regenerate ? "POST" : "GET"
      });
      if (res.ok) {
        const data = await res.json();
        setDigest(data.digest);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    if (status === "authenticated") {
      loadDigest(false);
    } else if (status === "unauthenticated") {
      setLoading(false);
      setDigest(null);
    }
  }, [status]);

  if (status === "loading" || loading) {
    return <Skeleton className="mb-6 h-28 w-full rounded-xl" />;
  }

  if (status !== "authenticated") {
    return (
      <Card className="mb-6 border-slate-200 bg-slate-50 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Badge variant="secondary">
                <Lock className="h-3 w-3" />
                Members Only
              </Badge>
              <span className="text-sm font-semibold text-slate-900">
                Personalized Game-Day Digest Agent
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Sign in to save your favorite teams, unlock morning standings-stakes briefings, custom game-day alerts, and the AI Scout &amp; Analyst.
            </p>
          </div>
          <Link href="/login" className="shrink-0">
            <Button size="sm" className="rounded-full">
              Sign In to Unlock
            </Button>
          </Link>
        </div>
      </Card>
    );
  }

  if (!digest) return null;

  return (
    <Card className="mb-6 border-emerald-200 bg-emerald-50/40 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="default">
              <Sunrise className="h-3.5 w-3.5" />
              Game-Day Digest Agent
            </Badge>
            <span className="text-xs text-slate-500">
              {digest.title} • {digest.modelUsed}
            </span>
          </div>
          <p className="text-sm font-medium text-slate-800">{digest.summary}</p>
          <div className="grid gap-2 pt-1 md:grid-cols-3">
            {digest.entries.slice(0, 3).map((entry) => (
              <div
                key={entry.teamName}
                className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs shadow-sm"
              >
                <div className="font-semibold text-[#108a00]">
                  {entry.teamName} ({entry.league})
                </div>
                <div className="mt-0.5 text-slate-700">{entry.fixtureSummary}</div>
                <div className="mt-1 text-[11px] text-amber-700">
                  {entry.stakesInsight}
                </div>
              </div>
            ))}
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => loadDigest(true)}
          disabled={refreshing}
          className="shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          Refresh Digest
        </Button>
      </div>
    </Card>
  );
}

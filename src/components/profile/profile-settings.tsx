"use client";

import { useEffect, useState } from "react";
import { Bell, Plus, Star, Trash2, User } from "lucide-react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import {
  Badge,
  Button,
  Card,
  Skeleton,
  Switch
} from "@/components/ui/primitives";
import { formatTimeAgo } from "@/lib/utils";

interface FavTeam {
  id: string;
  teamId: string;
  teamName: string;
  sport: string;
  league: string;
}

interface FavPlayer {
  id: string;
  playerId: string;
  playerName: string;
  teamName: string;
  position?: string;
}

interface AlertPrefs {
  kickoffReminders: boolean;
  scoreChanges: boolean;
  upsetAlerts: boolean;
  fulltimeSummary: boolean;
  digestTimeUtc: string;
  inAppEnabled: boolean;
  emailEnabled: boolean;
}

interface AlertLogItem {
  id: string;
  alertType: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

const PRESET_TEAMS = [
  { teamId: "ars", teamName: "Arsenal", shortName: "Arsenal", sport: "soccer", league: "epl" },
  { teamId: "liv", teamName: "Liverpool", shortName: "Liverpool", sport: "soccer", league: "epl" },
  { teamId: "mci", teamName: "Manchester City", shortName: "Man City", sport: "soccer", league: "epl" },
  { teamId: "bos", teamName: "Boston Celtics", shortName: "Celtics", sport: "basketball", league: "nba" },
  { teamId: "lal", teamName: "Los Angeles Lakers", shortName: "Lakers", sport: "basketball", league: "nba" },
  { teamId: "rma", teamName: "Real Madrid", shortName: "Real Madrid", sport: "soccer", league: "ucl" },
  { teamId: "kc", teamName: "Kansas City Chiefs", shortName: "Chiefs", sport: "football", league: "nfl" }
];

export function ProfileSettings() {
  const { data: session } = useSession();
  const [teams, setTeams] = useState<FavTeam[]>([]);
  const [players, setPlayers] = useState<FavPlayer[]>([]);
  const [prefs, setPrefs] = useState<AlertPrefs | null>(null);
  const [logs, setLogs] = useState<AlertLogItem[]>([]);
  const [persisted, setPersisted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function loadAll() {
    try {
      const [favRes, alertRes] = await Promise.all([
        fetch("/api/user/favorites").then((r) => r.json()),
        fetch("/api/user/alerts").then((r) => r.json())
      ]);
      setTeams(favRes.teams ?? []);
      setPlayers(favRes.players ?? []);
      setPrefs(alertRes.preferences);
      setLogs(alertRes.logs ?? []);
      setPersisted(Boolean(favRes.persisted));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function addTeam(preset: (typeof PRESET_TEAMS)[number]) {
    const res = await fetch("/api/user/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "team", ...preset })
    });
    if (res.status === 401) {
      setFeedback("Sign in to persist favorite teams in MySQL.");
      return;
    }
    if (res.ok) {
      setFeedback(`Added ${preset.teamName} to favorites.`);
      loadAll();
    }
  }

  async function removeFavorite(kind: "team" | "player", id: string) {
    const res = await fetch(`/api/user/favorites?kind=${kind}&id=${id}`, {
      method: "DELETE"
    });
    if (res.ok) loadAll();
  }

  async function updatePref(key: keyof AlertPrefs, val: boolean) {
    if (!prefs) return;
    const next = { ...prefs, [key]: val };
    setPrefs(next);
    const res = await fetch("/api/user/alerts", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next)
    });
    if (res.status === 401) {
      setFeedback("Sign in to save alert preferences.");
    } else if (res.ok) {
      setFeedback("Alert preferences saved.");
    }
  }

  if (loading) {
    return <Skeleton className="h-96 w-full" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            User Profile &amp; Game-Day Alerts
          </h1>
          <p className="text-sm text-slate-500">
            Manage favorite teams, followed players, and autonomous AI notification rules.
          </p>
        </div>

        {!session?.user ? (
          <Link href="/login">
            <Button size="sm">Sign In to Sync MySQL</Button>
          </Link>
        ) : (
          <Badge variant="default">
            <User className="h-3.5 w-3.5" />
            {session.user.email} • {persisted ? "MySQL Synced" : "Demo Mode"}
          </Badge>
        )}
      </div>

      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-[#108a00]">
          {feedback}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <Star className="h-4 w-4 text-[#108a00]" />
            <h2 className="text-base font-semibold text-slate-900">
              Favorite Teams
            </h2>
          </div>

          <div className="mb-4 space-y-2">
            {teams.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm"
              >
                <div>
                  <span className="font-medium text-slate-900">{t.teamName}</span>
                  <span className="ml-2 text-xs text-slate-500">
                    {t.league.toUpperCase()}
                  </span>
                </div>
                {persisted && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeFavorite("team", t.id)}
                  >
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                )}
              </div>
            ))}
          </div>

          <p className="mb-2 text-xs font-medium text-slate-500">
            Quick Add Team
          </p>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_TEAMS.map((preset) => (
              <Button
                key={preset.teamId}
                variant="outline"
                size="sm"
                onClick={() => addTeam(preset)}
              >
                <Plus className="h-3 w-3" />
                {preset.shortName}
              </Button>
            ))}
          </div>

          <div className="mt-5 border-t border-slate-200 pt-4">
            <h3 className="mb-2 text-sm font-semibold text-slate-900">
              Followed Players
            </h3>
            <div className="space-y-2">
              {players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs"
                >
                  <span className="text-slate-800">
                    <strong>{p.playerName}</strong> ({p.teamName} • {p.position})
                  </span>
                  {persisted && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeFavorite("player", p.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-500" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <Bell className="h-4 w-4 text-amber-500" />
            <h2 className="text-base font-semibold text-slate-900">
              Game-Day Notification Preferences
            </h2>
          </div>

          {prefs && (
            <div className="space-y-4">
              {[
                {
                  key: "kickoffReminders" as const,
                  title: "Kickoff & Tip-Off Reminders",
                  desc: "Alert 30 mins before saved teams start + Scout Briefing"
                },
                {
                  key: "scoreChanges" as const,
                  title: "Live Score Changes",
                  desc: "Real-time goal, touchdown, and lead change alerts"
                },
                {
                  key: "upsetAlerts" as const,
                  title: "Momentum & Upset Alerts",
                  desc: "Autonomous Live Momentum Agent swings and red cards"
                },
                {
                  key: "fulltimeSummary" as const,
                  title: "Full-Time Tactical Summaries",
                  desc: "Post-match key takeaways and table impact"
                }
              ].map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-3"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-500">{item.desc}</div>
                  </div>
                  <Switch
                    checked={prefs[item.key]}
                    onCheckedChange={(v) => updatePref(item.key, v)}
                    label={item.title}
                  />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="mb-3 text-base font-semibold text-slate-900">
          Recent Alert Logs
        </h2>
        {logs.length === 0 ? (
          <p className="text-sm text-slate-500">No alert logs recorded yet.</p>
        ) : (
          <div className="space-y-2.5">
            {logs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col justify-between gap-1 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="warning" className="text-[10px]">
                      {log.alertType}
                    </Badge>
                    <span className="text-sm font-semibold text-slate-900">
                      {log.title}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{log.message}</p>
                </div>
                <span className="shrink-0 text-xs text-slate-500">
                  {formatTimeAgo(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { Star, X } from "lucide-react";
import { Badge, Button } from "@/components/ui/primitives";
import type { PlayerProfile } from "@/lib/sports/types";

export function PlayerDrawer({
  player,
  onClose,
  onSaveFavorite
}: {
  player: PlayerProfile | null;
  onClose: () => void;
  onSaveFavorite?: (player: PlayerProfile) => void;
}) {
  if (!player) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-lg flex-col overflow-y-auto border-l border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary">#{player.jerseyNumber}</Badge>
              <Badge variant="default">{player.position}</Badge>
              <span className="text-xs text-slate-500">
                {player.league.toUpperCase()}
              </span>
            </div>
            <h2 className="mt-2 text-xl font-bold text-slate-900">
              {player.name}
            </h2>
            <p className="text-sm text-slate-500">
              {player.teamName} • {player.nationality} • Age {player.age}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onSaveFavorite && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onSaveFavorite(player)}
              >
                <Star className="h-3.5 w-3.5 text-amber-500" />
                Follow
              </Button>
            )}
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="my-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Apps", value: player.seasonStats.appearances },
            {
              label: player.sport === "basketball" ? "PPG" : "Goals",
              value: player.seasonStats.goalsOrPpg
            },
            {
              label: player.sport === "basketball" ? "APG" : "Assists",
              value: player.seasonStats.assistsOrApg
            },
            { label: "Rating", value: player.seasonStats.rating }
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-center"
            >
              <div className="text-[11px] text-slate-500">{stat.label}</div>
              <div className="mt-1 tabular-nums text-lg font-bold text-[#108a00]">
                {stat.value}
              </div>
            </div>
          ))}
        </div>

        <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Skill &amp; Impact Radar
          </h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={player.radarMetrics}>
                <PolarGrid stroke="#cbd5e1" />
                <PolarAngleAxis dataKey="metric" stroke="#475569" fontSize={11} />
                <Radar
                  name={player.name}
                  dataKey="value"
                  stroke="#108a00"
                  fill="#108a00"
                  fillOpacity={0.28}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Recent Match Rating Trend
          </h3>
          <div className="h-40 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={player.recentLogs}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="opponent" stroke="#64748b" fontSize={10} />
                <YAxis domain={[0, 10]} stroke="#64748b" fontSize={10} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#ffffff",
                    borderColor: "#cbd5e1",
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: "#0f172a"
                  }}
                />
                <Bar dataKey="rating" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Recent Game Logs
          </h3>
          <div className="space-y-2 text-xs">
            {player.recentLogs.map((log, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
              >
                <div>
                  <span className="font-medium text-slate-900">
                    {log.opponent}
                  </span>
                  <span className="ml-2 text-slate-500">{log.date}</span>
                </div>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="text-slate-700">{log.result}</span>
                  <Badge variant="default">{log.rating}</Badge>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

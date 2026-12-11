"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Trophy, UserCheck } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Input,
  Skeleton
} from "@/components/ui/primitives";
import type {
  LeagueKey,
  PlayerProfile,
  StandingRow
} from "@/lib/sports/types";
import { PlayerDrawer } from "./player-drawer";

const LEAGUES: { key: LeagueKey; label: string }[] = [
  { key: "epl", label: "Premier League" },
  { key: "ucl", label: "Champions League" },
  { key: "laliga", label: "La Liga" },
  { key: "nba", label: "NBA" },
  { key: "nfl", label: "NFL" }
];

export function StandingsView() {
  const searchParams = useSearchParams();
  const initialLeague = (searchParams.get("league") as LeagueKey) || "epl";
  const initialQuery = searchParams.get("q") || "";
  const [league, setLeague] = useState<LeagueKey>(initialLeague);
  const [standings, setStandings] = useState<StandingRow[]>([]);
  const [players, setPlayers] = useState<PlayerProfile[]>([]);
  const [query, setQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(true);
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerProfile | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const paramLeague = searchParams.get("league") as LeagueKey | null;
    const paramQ = searchParams.get("q");
    if (paramLeague) setLeague(paramLeague);
    if (paramQ !== null) setQuery(paramQ);
  }, [searchParams]);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch(`/api/sports/standings?league=${league}`).then((r) => r.json()),
      fetch(`/api/sports/players?q=${encodeURIComponent(query)}`).then((r) =>
        r.json()
      )
    ])
      .then(([sData, pData]) => {
        setStandings(sData.standings ?? []);
        setPlayers(pData.players ?? []);
      })
      .finally(() => setLoading(false));
  }, [league, query]);

  async function savePlayerFavorite(player: PlayerProfile) {
    const res = await fetch("/api/user/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "player",
        playerId: player.id,
        playerName: player.name,
        teamName: player.teamName,
        sport: player.sport,
        league: player.league,
        position: player.position
      })
    });
    if (res.status === 401) {
      setStatusMsg("Sign in to save favorite players.");
      return;
    }
    setStatusMsg(res.ok ? `Following ${player.name}` : "Could not save player");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            League Standings &amp; Player Analytics
          </h1>
          <p className="text-sm text-slate-500">
            Live table form badges, differentials, and interactive player radar profiles.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {LEAGUES.map((lg) => (
            <Button
              key={lg.key}
              size="sm"
              variant={league === lg.key ? "default" : "outline"}
              onClick={() => setLeague(lg.key)}
            >
              {lg.label}
            </Button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-[#108a00]">
          {statusMsg}
        </div>
      )}

      <Card className="overflow-hidden border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[#108a00]" />
            <h2 className="text-sm font-semibold text-slate-900">
              {LEAGUES.find((l) => l.key === league)?.label} Table
            </h2>
          </div>
          <span className="text-xs text-slate-500">Season Standings</span>
        </div>

        {loading ? (
          <div className="p-4">
            <Skeleton className="h-52 w-full" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Team</th>
                  <th className="px-3 py-3 text-center">P</th>
                  <th className="px-3 py-3 text-center">W</th>
                  <th className="px-3 py-3 text-center">D</th>
                  <th className="px-3 py-3 text-center">L</th>
                  <th className="px-3 py-3 text-center">Diff</th>
                  <th className="px-3 py-3 text-center">
                    {league === "nba" || league === "nfl" ? "Wins" : "Pts"}
                  </th>
                  <th className="px-4 py-3">Last 5 Form</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {standings.map((row) => (
                  <tr
                    key={row.teamId}
                    className="transition-colors hover:bg-slate-50"
                  >
                    <td className="px-4 py-3 tabular-nums font-semibold">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-xs ${
                          row.zone === "CHAMPIONS" || row.zone === "PLAYOFFS"
                            ? "bg-emerald-100 text-[#108a00]"
                            : row.zone === "RELEGATION"
                              ? "bg-red-100 text-red-700"
                              : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {row.rank}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {row.teamName}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums">
                      {row.played}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums">
                      {row.wins}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums">
                      {row.draws}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums">
                      {row.losses}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums">
                      {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums font-bold text-[#108a00]">
                      {row.points}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {row.form.map((f, idx) => (
                          <span
                            key={idx}
                            className={`inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ${
                              f === "W"
                                ? "bg-emerald-100 text-[#108a00]"
                                : f === "D"
                                  ? "bg-slate-200 text-slate-700"
                                  : "bg-red-100 text-red-700"
                            }`}
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-[#108a00]" />
            <h2 className="text-lg font-semibold text-slate-900">
              Star Player Profiles &amp; Radar Analytics
            </h2>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search players or teams..."
              className="pl-9"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {players.map((player) => (
            <Card
              key={player.id}
              onClick={() => setSelectedPlayer(player)}
              className="cursor-pointer border-slate-200 bg-white p-4 transition hover:border-[#108a00]/60 hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <div>
                  <Badge variant="secondary" className="text-[10px]">
                    {player.league.toUpperCase()} • {player.position}
                  </Badge>
                  <h3 className="mt-1.5 text-base font-bold text-slate-900">
                    {player.name}
                  </h3>
                  <p className="text-xs text-slate-500">{player.teamName}</p>
                </div>
                <Badge variant="default" className="tabular-nums">
                  {player.seasonStats.rating}
                </Badge>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-center text-xs">
                <div>
                  <div className="text-[10px] text-slate-500">
                    {player.sport === "basketball" ? "PPG" : "Goals"}
                  </div>
                  <div className="font-bold tabular-nums text-slate-900">
                    {player.seasonStats.goalsOrPpg}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">
                    {player.sport === "basketball" ? "APG" : "Assists"}
                  </div>
                  <div className="font-bold tabular-nums text-slate-900">
                    {player.seasonStats.assistsOrApg}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">
                    {player.seasonStats.keyMetricLabel}
                  </div>
                  <div className="font-bold tabular-nums text-[#108a00]">
                    {player.seasonStats.keyMetricValue}
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>

      <PlayerDrawer
        player={selectedPlayer}
        onClose={() => setSelectedPlayer(null)}
        onSaveFavorite={savePlayerFavorite}
      />
    </div>
  );
}

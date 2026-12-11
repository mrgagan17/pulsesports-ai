"use client";

import Link from "next/link";
import { Flame, MapPin, Star, Zap } from "lucide-react";
import { Badge, Card } from "@/components/ui/primitives";
import type { MatchSummary } from "@/lib/sports/types";
import { formatKickoff } from "@/lib/utils";

export function MatchCard({
  match,
  isFavoriteTeam
}: {
  match: MatchSummary;
  isFavoriteTeam?: boolean;
}) {
  const isLive = match.status === "LIVE";
  const isFinished = match.status === "FINISHED";

  return (
    <Link href={`/matches/${match.id}`} className="group block">
      <Card className="relative overflow-hidden border-slate-200 bg-white p-4 transition-all hover:border-[#108a00]/60 hover:shadow-md">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-[11px]">
              {match.leagueName}
            </Badge>
            {isFavoriteTeam && (
              <Badge variant="default" className="text-[10px]">
                <Star className="h-3 w-3 fill-[#108a00] text-[#108a00]" />
                My Team
              </Badge>
            )}
          </div>

          {isLive ? (
            <Badge variant="live" className="tabular-nums">
              <span className="h-1.5 w-1.5 animate-ping rounded-full bg-red-500" />
              LIVE {match.clock}
            </Badge>
          ) : isFinished ? (
            <Badge variant="secondary">
              FT •{" "}
              {new Date(match.kickoffAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric"
              })}
            </Badge>
          ) : (
            <Badge variant="info">{formatKickoff(match.kickoffAt)}</Badge>
          )}
        </div>

        <div className="space-y-2.5">
          {[
            { team: match.homeTeam, score: match.homeScore },
            { team: match.awayTeam, score: match.awayScore }
          ].map(({ team, score }) => {
            const hasMomentum = match.momentumTeamId === team.id && isLive;
            return (
              <div key={team.id} className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  {team.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={team.logoUrl}
                      alt={team.name}
                      className="h-7 w-7 shrink-0 rounded-full border border-slate-200 bg-slate-50 object-contain p-0.5"
                    />
                  ) : (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-700">
                      {team.abbreviation}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-semibold text-slate-900 group-hover:text-[#108a00]">
                        {team.name}
                      </span>
                      {hasMomentum && (
                        <Flame className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                      )}
                    </div>
                    {team.record && (
                      <p className="text-[11px] text-slate-500">{team.record}</p>
                    )}
                  </div>
                </div>

                <span className="tabular-nums text-xl font-bold text-slate-900">
                  {match.status === "UPCOMING" ? "-" : score}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
          <span className="flex items-center gap-1 truncate">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">{match.venue}</span>
          </span>
          {match.momentumReason && isLive ? (
            <span className="flex items-center gap-1 font-medium text-amber-600">
              <Zap className="h-3 w-3 shrink-0" />
              Momentum
            </span>
          ) : (
            <span className="font-medium text-[#108a00] group-hover:underline">
              Match Center →
            </span>
          )}
        </div>
      </Card>
    </Link>
  );
}

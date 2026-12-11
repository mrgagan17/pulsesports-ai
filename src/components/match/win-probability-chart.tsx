"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import type { WinProbabilityPoint } from "@/lib/sports/types";

export function WinProbabilityChart({
  data,
  homeName,
  awayName
}: {
  data: WinProbabilityPoint[];
  homeName: string;
  awayName: string;
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="homeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#108a00" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#108a00" stopOpacity={0.03} />
            </linearGradient>
            <linearGradient id="awayGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#2563eb" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#2563eb" stopOpacity={0.03} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="timeLabel" stroke="#64748b" fontSize={11} />
          <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} unit="%" />
          <Tooltip
            contentStyle={{
              backgroundColor: "#ffffff",
              borderColor: "#cbd5e1",
              borderRadius: "8px",
              fontSize: "12px",
              color: "#0f172a"
            }}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Area
            type="monotone"
            dataKey="homeWinPct"
            name={`${homeName} Win %`}
            stroke="#108a00"
            fillOpacity={1}
            fill="url(#homeGrad)"
            strokeWidth={2.5}
          />
          <Area
            type="monotone"
            dataKey="awayWinPct"
            name={`${awayName} Win %`}
            stroke="#2563eb"
            fillOpacity={1}
            fill="url(#awayGrad)"
            strokeWidth={2}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

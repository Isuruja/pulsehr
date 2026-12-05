"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";

const data = [
  { label: "Mon", main: 4, compare: 3 },
  { label: "Tue", main: 6, compare: 4 },
  { label: "Wed", main: 5, compare: 4 },
  { label: "Thu", main: 7, compare: 5 },
  { label: "Fri", main: 6, compare: 5 },
];

export function SetupSampleChart() {
  return (
    <div className="mt-8 h-40">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid stroke="#E2E8F0" vertical={false} />
          <XAxis
            dataKey="label"
            stroke="#5C6B7A"
            tick={{ fill: "#5C6B7A", fontSize: 12 }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke="#5C6B7A"
            tick={{ fill: "#5C6B7A", fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            width={28}
          />
          <Line
            dataKey="compare"
            stroke="#0B1F3A"
            strokeOpacity={0.4}
            dot={false}
            strokeWidth={2}
          />
          <Line
            dataKey="main"
            stroke="#059669"
            dot={false}
            strokeWidth={2}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

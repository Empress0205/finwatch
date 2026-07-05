import { ReactNode } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceDot,
  ReferenceLine,
} from "recharts";
import { Card, CardHeader } from "./AppLayout";
import { useTheme } from "@/lib/theme-context";

const LINE = "#c9a227"; // BoT brand gold

const LIGHT = {
  grid:    "#e2e5ea",
  axis:    "#6b7280",
  tooltip: {
    fontSize: 11,
    fontFamily: "JetBrains Mono, monospace",
    borderRadius: 10,
    border: "1px solid #d1d5db",
    background: "#ffffff",
    color: "#0d1117",
    boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
  },
};

const DARK = {
  grid:    "#2a3148",
  axis:    "#8892a4",
  tooltip: {
    fontSize: 11,
    fontFamily: "JetBrains Mono, monospace",
    borderRadius: 10,
    border: "1px solid #2a3148",
    background: "#171c2a",
    color: "#e2e6f0",
    boxShadow: "0 2px 8px rgba(0,0,0,0.4)",
  },
};

export function useChartTheme() {
  const { theme } = useTheme();
  return theme === "dark" ? DARK : LIGHT;
}

interface ChartCardProps {
  title: string;
  subtitle: string;
  rightContent?: ReactNode;
  children: ReactNode;
  height?: number;
}

export const ChartCard = ({
  title,
  subtitle,
  rightContent,
  children,
  height = 260,
}: ChartCardProps) => (
  <Card>
    <CardHeader title={title} subtitle={subtitle} right={rightContent} />
    <div className="p-4" style={{ height }}>
      {children}
    </div>
  </Card>
);

interface LineChartCardProps {
  title: string;
  subtitle: string;
  data: Array<{ [key: string]: string | number }>;
  dataKey: string;
  lineColor?: string;
  yAxisLabel?: string;
  threshold?: { value: number; label: string; color: string };
}

export const LineChartCard = ({
  title,
  subtitle,
  data,
  dataKey,
  lineColor = LINE,
  yAxisLabel,
  threshold,
}: LineChartCardProps) => {
  const { grid, axis, tooltip } = useChartTheme();
  const lastPoint = data[data.length - 1];

  const axisLabelStyle = {
    fontSize: 9,
    fill: axis,
    fontFamily: "JetBrains Mono, monospace",
    textAnchor: "middle" as const,
    letterSpacing: "0.08em",
  };

  return (
    <ChartCard title={title} subtitle={subtitle} height={280}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 16, right: 40, bottom: 20, left: 8 }}>
          <defs>
            <linearGradient id="lineGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={lineColor} stopOpacity={0.4} />
              <stop offset="100%" stopColor={lineColor} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={grid} strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="m"
            tick={{ fontSize: 10, fill: axis, fontFamily: "JetBrains Mono, monospace" }}
            axisLine={false}
            tickLine={false}
            label={{
              value: "Month",
              position: "insideBottom",
              offset: -10,
              style: axisLabelStyle,
            }}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 10, fill: axis, fontFamily: "JetBrains Mono, monospace" }}
            axisLine={false}
            tickLine={false}
            label={yAxisLabel ? {
              value: yAxisLabel,
              angle: -90,
              position: "insideLeft",
              offset: 0,
              style: axisLabelStyle,
            } : undefined}
          />
          <Tooltip contentStyle={tooltip} />

          {threshold && (
            <ReferenceLine
              y={threshold.value}
              stroke={threshold.color}
              strokeDasharray="4 3"
              strokeWidth={1.5}
              label={{
                value: threshold.label,
                position: "insideTopRight",
                fill: threshold.color,
                fontSize: 9,
                fontWeight: 700,
                fontFamily: "JetBrains Mono, monospace",
              }}
            />
          )}

          <Area
            type="monotone"
            dataKey={dataKey}
            stroke={lineColor}
            fill="url(#lineGradient)"
            strokeWidth={2.5}
            activeDot={{ r: 4, strokeWidth: 0, fill: lineColor }}
          />
          {lastPoint && (
            <ReferenceDot
              x={lastPoint.m as string}
              y={lastPoint[dataKey] as number}
              r={0}
              label={{
                value: lastPoint[dataKey],
                position: "top",
                fill: lineColor,
                fontSize: 12,
                fontWeight: 700,
                fontFamily: "JetBrains Mono, monospace",
                offset: 10,
              }}
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  );
};

interface BarChartCardProps {
  title: string;
  subtitle: string;
  data: Array<{ [key: string]: string | number }>;
  dataKeys: Array<{ key: string; fill: string }>;
  yAxisLabel?: string;
}

export const BarChartCard = ({
  title,
  subtitle,
  data,
  dataKeys,
  yAxisLabel,
}: BarChartCardProps) => {
  const { grid, axis, tooltip } = useChartTheme();

  const axisLabelStyle = {
    fontSize: 9,
    fill: axis,
    fontFamily: "JetBrains Mono, monospace",
    textAnchor: "middle" as const,
    letterSpacing: "0.08em",
  };

  return (
    <ChartCard title={title} subtitle={subtitle} height={280}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, bottom: 20, left: 8 }}>
          <CartesianGrid stroke={grid} strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="m"
            tick={{ fontSize: 10, fill: axis, fontFamily: "JetBrains Mono, monospace" }}
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
            label={{
              value: "Month",
              position: "insideBottom",
              offset: -10,
              style: axisLabelStyle,
            }}
          />
          <YAxis
            tick={{ fontSize: 10, fill: axis, fontFamily: "JetBrains Mono, monospace" }}
            axisLine={false}
            tickLine={false}
            label={yAxisLabel ? {
              value: yAxisLabel,
              angle: -90,
              position: "insideLeft",
              offset: 0,
              style: axisLabelStyle,
            } : undefined}
          />
          <Tooltip contentStyle={tooltip} />
          <Legend
            verticalAlign="top"
            wrapperStyle={{
              paddingBottom: 8,
              fontSize: 10,
              fontFamily: "JetBrains Mono, monospace",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          />
          {dataKeys.map((item) => (
            <Bar key={item.key} dataKey={item.key} fill={item.fill} radius={[2, 2, 0, 0]} barSize={14} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
};

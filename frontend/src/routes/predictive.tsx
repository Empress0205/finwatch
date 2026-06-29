import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/finwatch/AppLayout";
import {
  ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from "recharts";
import { TrendingUp } from "lucide-react";
import { useChartTheme } from "@/components/finwatch/ChartCard";
import { useTheme } from "@/lib/theme-context";

export const Route = createFileRoute("/predictive")({
  component: PredictivePage,
  head: () => ({ meta: [{ title: "Predictive Insights - Bank of Tanzania" }] }),
});

const forecast = [
  { m: "Jan", v: 68, lo: 60, hi: 76 },
  { m: "Feb", v: 71, lo: 62, hi: 80 },
  { m: "Mar", v: 73, lo: 63, hi: 83 },
  { m: "Apr", v: 76, lo: 65, hi: 87 },
  { m: "May", v: 78, lo: 66, hi: 90 },
  { m: "Jun", v: 80, lo: 67, hi: 92 },
];

const scenarios = [
  { id: "S-01", cond: "Oil prices rise to $100/barrel", impact: "CPI increases 1.8%", delta: "+12", conf: 82, level: "high" },
  { id: "S-02", cond: "USD index strengthens 5%", impact: "TZS depreciates -7%", delta: "+18", conf: 75, level: "critical" },
  { id: "S-03", cond: "Regional banking stress persists", impact: "Credit tightening, NPL +2%", delta: "+9", conf: 68, level: "medium" },
];

const levelColor: Record<string, string> = {
  critical: "#ef4444",
  high:     "#f97316",
  medium:   "#eab308",
};

const FORECAST_COLOR = "#f97316";

function PredictivePage() {
  const chartTheme = useChartTheme();
  const { theme } = useTheme();
  const cardBg = theme === "dark" ? "#171c2a" : "#ffffff";

  return (
    <AppLayout title="Predictive Insights">
      <div className="space-y-6 w-full pb-10">

        {/* Forecast Chart Card */}
        <div className="bg-card border border-border rounded-3xl overflow-hidden mt-2">
          <div className="px-6 py-5 border-b border-border flex items-center justify-between">
            <div>
              <h2 className="text-[14px] font-bold text-foreground">Risk Score Forecast — Jan–Jun 2025</h2>
              <div className="text-[10px] font-mono font-bold tracking-widest text-muted-foreground mt-1 uppercase">
                COMPOSITE RISK INDEX WITH 85% CONFIDENCE INTERVAL
              </div>
            </div>

            {/* Legend */}
            <div className="flex items-center gap-4 text-[9px] font-mono text-muted-foreground tracking-widest">
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-6 h-[2px]" style={{ background: FORECAST_COLOR }} />
                FORECAST
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className="inline-block w-6 h-2.5 border"
                  style={{ background: `${FORECAST_COLOR}18`, borderColor: `${FORECAST_COLOR}30` }}
                />
                CI BAND
              </span>
            </div>
          </div>

          <div className="p-5 h-[340px] bg-muted/20">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={forecast} margin={{ top: 20, right: 20, bottom: 0, left: -20 }}>
                <CartesianGrid stroke={chartTheme.grid} strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="m" tick={{ fontSize: 10, fill: chartTheme.axis, fontFamily: "monospace" }} axisLine={false} tickLine={false} dy={10} />
                <YAxis domain={[40, 100]} tick={{ fontSize: 10, fill: chartTheme.axis, fontFamily: "monospace" }} axisLine={false} tickLine={false} dx={-10} ticks={[40, 55, 70, 85, 100]} />
                <Tooltip contentStyle={chartTheme.tooltip} itemStyle={{ color: FORECAST_COLOR }} />

                {/* Upper bound of CI band */}
                <Area
                  type="monotone"
                  dataKey="hi"
                  fill={FORECAST_COLOR}
                  fillOpacity={0.08}
                  stroke="none"
                />

                {/* Lower bound — paints over with card bg to create a floating band */}
                <Area
                  type="monotone"
                  dataKey="lo"
                  fill={cardBg}
                  fillOpacity={1}
                  stroke="none"
                />

                <Line
                  type="monotone"
                  dataKey="v"
                  stroke={FORECAST_COLOR}
                  strokeWidth={2}
                  dot={{ r: 3, fill: FORECAST_COLOR, strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: FORECAST_COLOR, strokeWidth: 0 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Scenario Simulation Section */}
        <div className="mt-8">
          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground mb-4 flex items-center gap-2 px-2">
            <TrendingUp className="size-3.5" />
            SCENARIO SIMULATION ENGINE
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {scenarios.map((s) => {
              const c = levelColor[s.level];
              return (
                <div
                  key={s.id}
                  className="bg-card border rounded-3xl overflow-hidden flex flex-col justify-between"
                  style={{ borderColor: `${c}30` }}
                >
                  <div className="p-6">
                    <div className="flex items-center justify-between mb-6">
                      <span className="text-[10px] font-mono font-bold tracking-widest text-muted-foreground">
                        {s.id}
                      </span>
                      <span
                        className="text-[9px] font-mono font-bold border px-2.5 py-0.5 rounded-md tracking-wider"
                        style={{ color: c, borderColor: `${c}40`, background: `${c}10` }}
                      >
                        {s.level.toUpperCase()}
                      </span>
                    </div>

                    <div className="text-[13px] text-foreground leading-snug font-medium mb-2">
                      <span className="font-bold font-mono text-[10px] text-muted-foreground uppercase tracking-widest mr-1.5">
                        IF
                      </span>
                      {s.cond}
                    </div>

                    <div className="text-[12px] text-muted-foreground leading-snug">
                      ↳ {s.impact}
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-4 grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-[9.5px] uppercase tracking-widest font-mono text-muted-foreground mb-1">
                        RISK Δ
                      </div>
                      <div
                        className="text-[22px] font-bold font-mono tabular-nums"
                        style={{ color: c }}
                      >
                        {s.delta} pts
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-[9.5px] uppercase tracking-widest font-mono text-muted-foreground mb-1">
                        CONFIDENCE
                      </div>
                      <div className="text-[22px] font-bold font-mono tabular-nums" style={{ color: FORECAST_COLOR }}>
                        {s.conf}%
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </AppLayout>
  );
}

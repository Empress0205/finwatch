import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppLayout, Card, CardHeader } from "@/components/finwatch/AppLayout";
import { TrendingUp, TrendingDown, Minus, Loader2 } from "lucide-react";
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  LabelList,
  Tooltip,
} from "recharts";
import { useChartTheme } from "@/components/finwatch/ChartCard";
import { useRiskScores } from "@/hooks/useNewsData";

export const Route = createFileRoute("/risk")({
  component: RiskPage,
  head: () => ({ meta: [{ title: "Risk Analysis - Bank of Tanzania" }] }),
});

function scoreColor(score: number): string {
  if (score >= 70) return "#ef4444";
  if (score >= 45) return "#f97316";
  if (score >= 25) return "#eab308";
  return "#22c55e";
}

function RiskPage() {
  const chartTheme = useChartTheme();
  const navigate = useNavigate();
  const { data, isLoading, isError } = useRiskScores();

  const sectors = data?.risk_scores ?? [];

  function handleDrillDown(categoryName: string) {
    navigate({ to: "/news", search: { category: categoryName } as never });
  }

  return (
    <AppLayout
      title="Risk Analysis Dashboard"
      subtitle="Composite risk scores by sector — click any sector to drill into articles"
      classified
    >
      {isLoading && (
        <div className="flex items-center justify-center h-48 text-muted-foreground gap-2 text-sm font-mono">
          <Loader2 className="size-4 animate-spin" />
          Loading risk intelligence…
        </div>
      )}

      {isError && (
        <div className="flex items-center justify-center h-48 text-[#ef4444] text-sm font-mono">
          Failed to load risk scores — ensure the backend is running.
        </div>
      )}

      {!isLoading && !isError && sectors.length === 0 && (
        <div className="flex items-center justify-center h-48 text-muted-foreground text-sm font-mono">
          No risk data yet — articles are still being ingested and classified.
        </div>
      )}

      {!isLoading && sectors.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Sector Risk Scores */}
          <Card>
            <CardHeader
              title="Sector Risk Scores"
              subtitle={`${sectors.length} categories · weighted severity index`}
            />
            <div className="p-6 pt-2 space-y-5">
              {sectors.map((s) => {
                const color = scoreColor(s.score);
                const delta: number | null = s.delta ?? null;
                const Icon =
                  delta === null ? Minus :
                  delta > 0     ? TrendingUp :
                  delta < 0     ? TrendingDown :
                                  Minus;
                const deltaColor =
                  delta === null ? "text-muted-foreground" :
                  delta > 0      ? "text-[#ef4444]" :
                  delta < 0      ? "text-[#22c55e]" :
                                   "text-muted-foreground";
                const deltaLabel =
                  delta === null ? "new" :
                  delta === 0    ? "±0" :
                  delta > 0      ? `+${delta}` :
                                   `${delta}`;

                return (
                  <div
                    key={s.name}
                    className="group cursor-pointer"
                    onClick={() => handleDrillDown(s.name)}
                    title={`Open ${s.name} articles`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-3">
                        <Icon className="size-4" style={{ color }} />
                        <span className="text-[13px] font-medium text-foreground tracking-wide group-hover:text-primary transition-colors">
                          {s.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
                          {Math.round(s.avg_confidence ?? 0)}% conf
                        </span>
                        <span className={`text-[11px] font-mono font-semibold tabular-nums ${deltaColor}`}>
                          {deltaLabel}
                        </span>
                        <span
                          className="font-mono font-bold text-[14px] w-6 text-right tabular-nums"
                          style={{ color }}
                        >
                          {s.score}
                        </span>
                      </div>
                    </div>
                    <div className="h-[2px] bg-muted overflow-hidden rounded-full">
                      <div
                        className="h-full rounded-full transition-all duration-1000 ease-out"
                        style={{ width: `${s.score}%`, background: color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Risk Heatmap */}
          <Card>
            <CardHeader
              title="Risk Heatmap"
              subtitle="Click bar to view category articles"
            />
            <div className="p-6 pt-2 h-[420px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sectors}
                  layout="vertical"
                  margin={{ top: 0, right: 40, left: 10, bottom: 0 }}
                  barSize={12}
                  onClick={(e) => {
                    if (e?.activePayload?.[0]?.payload?.name) {
                      handleDrillDown(e.activePayload[0].payload.name);
                    }
                  }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke={chartTheme.grid}
                  />
                  <Tooltip
                    cursor={{ fill: `${chartTheme.grid}80` }}
                    contentStyle={chartTheme.tooltip}
                    formatter={(value: number, _name: string, props) => {
                      const d = props.payload;
                      const delta = d.delta;
                      const deltaStr =
                        delta === null || delta === undefined ? "new this period" :
                        delta === 0 ? "no change vs last 7d" :
                        delta > 0   ? `+${delta} vs last 7d` :
                                      `${delta} vs last 7d`;
                      return [
                        `Score: ${value} · Confidence: ${Math.round(d.avg_confidence ?? 0)}% · ${deltaStr}`,
                        d.name,
                      ];
                    }}
                  />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    ticks={[0, 25, 50, 75, 100]}
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fontSize: 10,
                      fill: chartTheme.axis,
                      fontFamily: "JetBrains Mono",
                    }}
                    dy={10}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fontSize: 11,
                      fill: chartTheme.axis,
                    }}
                    width={130}
                  />
                  <Bar
                    dataKey="score"
                    radius={[0, 4, 4, 0]}
                    isAnimationActive
                    style={{ cursor: "pointer" }}
                  >
                    {sectors.map((s) => (
                      <Cell key={s.name} fill={scoreColor(s.score)} />
                    ))}
                    <LabelList
                      dataKey="score"
                      position="right"
                      fill={chartTheme.axis}
                      fontSize={11}
                      fontFamily="JetBrains Mono"
                      formatter={(val: number) => val}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}
    </AppLayout>
  );
}

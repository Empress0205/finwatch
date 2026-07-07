import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppLayout, Card, CardHeader } from "@/components/finwatch/AppLayout";
import { TrendingUp, TrendingDown, Minus, Loader2, CheckCircle2, ExternalLink } from "lucide-react";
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
  ReferenceLine,
} from "recharts";
import { useChartTheme } from "@/components/finwatch/ChartCard";
import { useRiskScores, useRiskHistory, useAffectedSectors } from "@/hooks/useNewsData";
import { SEV_COLOR, SEV_LABEL } from "@/components/finwatch/ThreatCard";
import { relativeTime, type RiskHistoryWeek } from "@/lib/api";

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

// Same palette the composite level uses everywhere else in the app
const LEVEL_COLOR: Record<RiskHistoryWeek["level"], string> = {
  CRITICAL: "#ef4444",
  HIGH:     "#f97316",
  ELEVATED: "#eab308",
  NORMAL:   "#22c55e",
};

function weekLabel(weekStart: string): string {
  const d = new Date(weekStart + "T00:00:00");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function RiskClimatePanel() {
  const chartTheme = useChartTheme();
  const { data, isLoading } = useRiskHistory(12);
  const weeks = data?.weeks ?? [];

  if (isLoading || weeks.length === 0) return null;

  return (
    <Card>
      <CardHeader
        title="Risk Climate — Last 12 Weeks"
        subtitle="Weekly composite score (Mon–Sun, whole week weighted equally) · the gauge above reacts to the last 7 days; this shows how it evolved"
      />
      <div className="px-6 pb-2 flex flex-wrap gap-4 text-[9px] font-mono uppercase tracking-wider text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: "#22c55e" }} /> Normal &lt;15
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: "#eab308" }} /> Elevated 15+
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: "#f97316" }} /> High 40+
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: "#ef4444" }} /> Critical 65+
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-sm bg-muted" /> Low coverage
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-sm opacity-40" style={{ background: "#22c55e" }} /> Faded = week in progress
        </span>
      </div>
      <div className="p-6 pt-3 h-[240px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={weeks} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="25%">
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTheme.grid} />
            <XAxis
              dataKey="week_start"
              tickFormatter={weekLabel}
              tick={{ fontSize: 9, fill: chartTheme.axis, fontFamily: "JetBrains Mono" }}
              axisLine={false}
              tickLine={false}
              interval={1}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 15, 40, 65, 100]}
              tick={{ fontSize: 9, fill: chartTheme.axis, fontFamily: "JetBrains Mono" }}
              axisLine={false}
              tickLine={false}
              width={28}
            />
            {/* Level thresholds — same as the live gauge */}
            <ReferenceLine y={15} stroke="#eab308" strokeDasharray="4 4" strokeOpacity={0.35} />
            <ReferenceLine y={40} stroke="#f97316" strokeDasharray="4 4" strokeOpacity={0.35} />
            <ReferenceLine y={65} stroke="#ef4444" strokeDasharray="4 4" strokeOpacity={0.35} />
            <Tooltip
              cursor={{ fill: `${chartTheme.grid}80` }}
              contentStyle={chartTheme.tooltip}
              formatter={(value: number, _n, props) => {
                const w = props.payload as RiskHistoryWeek;
                const bits = [`Score ${value} · ${w.level}`];
                if (w.partial) bits.push("week in progress");
                if (w.low_coverage) bits.push(`low coverage — only ${w.article_count} articles`);
                else bits.push(`${w.article_count} articles`);
                if (w.top_category) bits.push(`worst: ${w.top_category}`);
                return [bits.join(" · "), null];
              }}
              labelFormatter={(ws: string) => {
                const w = weeks.find((x) => x.week_start === ws);
                return w ? `Week ${weekLabel(w.week_start)} – ${weekLabel(w.week_end)}` : ws;
              }}
            />
            <Bar dataKey="score" radius={[4, 4, 0, 0]} isAnimationActive>
              {weeks.map((w) => (
                <Cell
                  key={w.week_start}
                  fill={w.low_coverage ? "var(--color-muted)" : LEVEL_COLOR[w.level]}
                  fillOpacity={w.partial ? 0.4 : w.low_coverage ? 0.8 : 0.9}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="px-6 pb-4 text-[10px] text-muted-foreground leading-relaxed">
        Greyed weeks collected too few articles to score reliably (below {data?.low_coverage_threshold ?? 10} articles)
        — read them as “not enough data,” not as calm. The current week is faded because it isn’t finished yet.
      </div>
    </Card>
  );
}

function AffectedSectorsThisWeek() {
  const { data, isLoading } = useAffectedSectors(7);
  const sectors = data?.sectors ?? [];

  return (
    <Card>
      <CardHeader
        title="Affected Sectors — This Week"
        subtitle="Risk categories with high or critical news in the last 7 days, and the developments that flagged them"
      />
      <div className="p-6 pt-2">
        {isLoading ? (
          <div className="flex items-center gap-2 text-muted-foreground text-[12px] py-4">
            <Loader2 className="size-4 animate-spin" /> Loading affected sectors…
          </div>
        ) : sectors.length === 0 ? (
          <div className="flex items-center gap-2 text-[12px] text-[#22c55e] py-4">
            <CheckCircle2 className="size-4 shrink-0" />
            No sectors flagged in the last 7 days — every monitored category is at medium severity or below.
          </div>
        ) : (
          <div className="space-y-6">
            {sectors.map((s) => {
              const c = SEV_COLOR[s.worst_severity];
              return (
                <div key={s.category}>
                  <div className="flex items-center gap-2 mb-2.5">
                    <span className="size-2 rounded-full shrink-0" style={{ background: c }} />
                    <span className="text-[13px] font-bold text-foreground">{s.category}</span>
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {[
                        s.critical_count > 0 ? `${s.critical_count} critical` : null,
                        s.high_count > 0 ? `${s.high_count} high` : null,
                      ].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                  <div className="space-y-2 pl-3.5 border-l-2" style={{ borderColor: `${c}40` }}>
                    {s.articles.map((a) => (
                      <div key={a.id} className="flex items-start gap-2">
                        <span
                          className="mt-0.5 px-1.5 py-0.5 rounded text-[8px] font-mono font-bold uppercase tracking-wider shrink-0"
                          style={{ background: `${SEV_COLOR[a.severity_level]}18`, color: SEV_COLOR[a.severity_level] }}
                        >
                          {SEV_LABEL[a.severity_level]}
                        </span>
                        <div className="min-w-0">
                          <a
                            href={a.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[12px] text-foreground hover:text-primary transition-colors break-words inline-flex items-start gap-1"
                          >
                            {a.title}
                            <ExternalLink className="size-3 shrink-0 mt-0.5 opacity-40" />
                          </a>
                          <div className="text-[9.5px] font-mono text-muted-foreground/70 mt-0.5">
                            {a.source} · {relativeTime(a.published_time)}
                          </div>
                        </div>
                      </div>
                    ))}
                    {s.article_count > s.articles.length && (
                      <div className="text-[10px] text-muted-foreground/60 font-mono">
                        + {s.article_count - s.articles.length} more in this sector
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Card>
  );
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
      subtitle="Sector risk over the last 7 days, and how the overall climate evolved week by week"
      classified
    >
      {/* At-a-glance: which sectors are flagged this week and why */}
      <div className="mb-4">
        <AffectedSectorsThisWeek />
      </div>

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
              subtitle={`${sectors.length} categories · weighted severity index · last 7 days`}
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

      {/* Risk Climate — weekly history of the composite score */}
      {!isLoading && !isError && (
        <div className="mt-4">
          <RiskClimatePanel />
        </div>
      )}
    </AppLayout>
  );
}

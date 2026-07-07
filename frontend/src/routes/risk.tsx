import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AppLayout, Card, CardHeader } from "@/components/finwatch/AppLayout";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Loader2,
  CheckCircle2,
  ExternalLink,
  ChevronRight,
} from "lucide-react";
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  ReferenceLine,
  ReferenceArea,
} from "recharts";
import { useChartTheme } from "@/components/finwatch/ChartCard";
import {
  useRiskScores,
  useRiskHistory,
  useAffectedSectors,
  useDashboardStats,
} from "@/hooks/useNewsData";
import { SEV_COLOR, SEV_LABEL } from "@/components/finwatch/ThreatCard";
import { relativeTime, type RiskHistoryWeek } from "@/lib/api";

export const Route = createFileRoute("/risk")({
  component: RiskPage,
  head: () => ({ meta: [{ title: "Risk Analysis - Bank of Tanzania" }] }),
});

type Level = "NORMAL" | "ELEVATED" | "HIGH" | "CRITICAL";

const LEVEL_COLOR: Record<Level, string> = {
  CRITICAL: "#ef4444",
  HIGH:     "#f97316",
  ELEVATED: "#eab308",
  NORMAL:   "#22c55e",
};

// Short plain-English reading of the overall level.
const LEVEL_PHRASE: Record<Level, string> = {
  NORMAL:   "low and steady",
  ELEVATED: "somewhat elevated",
  HIGH:     "high",
  CRITICAL: "critical and needs attention",
};

function scoreColor(score: number): string {
  if (score >= 65) return "#ef4444";
  if (score >= 40) return "#f97316";
  if (score >= 15) return "#eab308";
  return "#22c55e";
}

function weekLabel(weekStart: string): string {
  const d = new Date(weekStart + "T00:00:00");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/* ─────────────────────────────────────────────────────────────
   1) VERDICT — the one-line answer: how bad is it, and moving which way
   ───────────────────────────────────────────────────────────── */
function VerdictBand() {
  const { data: stats, isLoading } = useDashboardStats();
  const { data: hist } = useRiskHistory(12);
  const { data: scoresData } = useRiskScores();

  if (isLoading || !stats) {
    return (
      <Card>
        <div className="flex items-center gap-2 text-muted-foreground text-sm font-mono p-6">
          <Loader2 className="size-4 animate-spin" /> Reading the overall risk level…
        </div>
      </Card>
    );
  }

  const score = stats.composite_score;
  const level = stats.composite_level as Level;
  const color = LEVEL_COLOR[level];

  // Trend vs the last completed, well-covered week.
  const completed = (hist?.weeks ?? []).filter((w) => !w.partial && !w.low_coverage);
  const prev = completed.length ? completed[completed.length - 1].score : null;
  const delta = prev !== null ? score - prev : null;

  // Top drivers by score.
  const sorted = (scoresData?.risk_scores ?? []).slice().sort((a, b) => b.score - a.score);
  const top = sorted.filter((s) => s.score > 0).slice(0, 2).map((s) => s.name);

  const reading =
    top.length === 0
      ? `Risk is ${LEVEL_PHRASE[level]}. No sector is currently flagged.`
      : top.length === 1
        ? `Risk is ${LEVEL_PHRASE[level]}. ${top[0]} is the main area to watch.`
        : `Risk is ${LEVEL_PHRASE[level]}. ${top[0]} and ${top[1]} are the main areas to watch.`;

  let TrendIcon = Minus;
  let trendColor = "text-muted-foreground";
  let trendText = "level with last week";
  if (delta !== null && delta < 0) {
    TrendIcon = TrendingDown; trendColor = "text-[#22c55e]"; trendText = `down from ${prev}% last week`;
  } else if (delta !== null && delta > 0) {
    TrendIcon = TrendingUp; trendColor = "text-[#ef4444]"; trendText = `up from ${prev}% last week`;
  } else if (delta === null) {
    trendText = "no comparable prior week";
  }

  return (
    <Card>
      <div className="p-6">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">
          <span className="size-2 rounded-full" style={{ background: color }} />
          Overall risk · last 7 days
        </div>
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2 mt-3">
          <span className="text-[40px] leading-none font-extrabold tracking-tight" style={{ color }}>
            {level}
          </span>
          <span className="font-mono text-[22px] font-bold text-muted-foreground tabular-nums">
            {score}%
          </span>
          <span className={`inline-flex items-center gap-1.5 text-[12.5px] font-semibold ${trendColor}`}>
            <TrendIcon className="size-4" />
            {trendText}
          </span>
        </div>
        <p className="mt-3 text-[13.5px] text-muted-foreground max-w-[46ch]">{reading}</p>
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────────────────────
   2) SECTOR RISK — one collapsible list; each sector opens to its evidence
   ───────────────────────────────────────────────────────────── */
function SectorAccordion() {
  const navigate = useNavigate();
  const { data: scoresData, isLoading, isError } = useRiskScores();
  const { data: affData } = useAffectedSectors(7);

  const sectors = (scoresData?.risk_scores ?? []).slice().sort((a, b) => b.score - a.score);
  const affMap = new Map((affData?.sectors ?? []).map((s) => [s.category, s]));

  // Before the user touches anything, the top sector is open so there's
  // immediate content; after that, their clicks drive it.
  const [openSet, setOpenSet] = useState<Set<string> | null>(null);
  const effective = openSet ?? new Set(sectors[0] ? [sectors[0].name] : []);
  function toggle(name: string) {
    const next = new Set(effective);
    next.has(name) ? next.delete(name) : next.add(name);
    setOpenSet(next);
  }

  return (
    <Card>
      <CardHeader
        title="Sector Risk — Last 7 Days"
        subtitle="Each sector ranked by its weighted risk score · click a row to see the news behind it"
      />
      <div className="px-2 pb-3 pt-1">
        {isLoading ? (
          <div className="flex items-center gap-2 text-muted-foreground text-[12px] font-mono px-4 py-6">
            <Loader2 className="size-4 animate-spin" /> Loading sector risk…
          </div>
        ) : isError ? (
          <div className="text-[#ef4444] text-[12px] font-mono px-4 py-6">
            Failed to load risk scores — ensure the backend is running.
          </div>
        ) : sectors.length === 0 ? (
          <div className="text-muted-foreground text-[12px] font-mono px-4 py-6">
            No risk data yet — articles are still being ingested and classified.
          </div>
        ) : (
          sectors.map((s) => {
            const aff = affMap.get(s.name);
            const color = scoreColor(s.score);
            const dotColor = aff ? SEV_COLOR[aff.worst_severity] : color;
            const isOpen = effective.has(s.name);
            const delta = s.delta;

            const countText = aff
              ? [
                  aff.critical_count > 0 ? `${aff.critical_count} critical` : null,
                  aff.high_count > 0 ? `${aff.high_count} high` : null,
                ].filter(Boolean).join(" · ")
              : "quiet";

            const DeltaIcon =
              delta === null ? Minus : delta > 0 ? TrendingUp : delta < 0 ? TrendingDown : Minus;
            const deltaColor =
              delta === null ? "text-muted-foreground" :
              delta > 0 ? "text-[#ef4444]" :
              delta < 0 ? "text-[#22c55e]" : "text-muted-foreground";
            const deltaText =
              delta === null ? "new" : delta === 0 ? "±0" : delta > 0 ? `+${delta}` : `${delta}`;

            return (
              <div key={s.name} className="rounded-lg">
                <button
                  onClick={() => toggle(s.name)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center gap-3 sm:gap-4 px-3 py-3 rounded-lg hover:bg-muted/50 transition-colors text-left"
                >
                  <span className="size-2.5 rounded-full shrink-0" style={{ background: dotColor }} />
                  <span className="flex items-center gap-2 w-[120px] sm:w-[150px] shrink-0">
                    <ChevronRight
                      className={`size-3.5 text-muted-foreground transition-transform ${isOpen ? "rotate-90" : ""}`}
                    />
                    <span className="text-[13.5px] font-semibold text-foreground truncate">{s.name}</span>
                  </span>
                  {/* meter — the track shows the 0–100 scale, so a low fill still reads as intentional */}
                  <span className="flex-1 h-2 rounded-full bg-muted border border-border/60 overflow-hidden relative min-w-[40px]">
                    <span
                      className="absolute inset-y-0 left-0 rounded-full transition-all duration-700"
                      style={{ width: `${Math.max(s.score, 2)}%`, background: color }}
                    />
                  </span>
                  <span className="flex items-center gap-3 sm:gap-4 shrink-0 justify-end">
                    <span className="hidden sm:inline text-[10px] font-mono text-muted-foreground">{countText}</span>
                    <span className="hidden md:inline text-[10.5px] font-mono text-muted-foreground tabular-nums">
                      {Math.round(s.avg_confidence ?? 0)}% conf
                    </span>
                    <span className={`inline-flex items-center gap-0.5 text-[11px] font-mono font-bold tabular-nums w-[42px] justify-end ${deltaColor}`}>
                      <DeltaIcon className="size-3" />{deltaText}
                    </span>
                    <span className="font-mono text-[16px] font-extrabold tabular-nums w-7 text-right" style={{ color }}>
                      {s.score}
                    </span>
                  </span>
                </button>

                {isOpen && (
                  <div className="pl-10 pr-3 pb-4 pt-1">
                    {aff && aff.articles.length > 0 ? (
                      <div className="space-y-2.5 border-l-2 pl-3.5" style={{ borderColor: `${dotColor}40` }}>
                        {aff.articles.map((a) => (
                          <div key={a.id} className="flex items-start gap-2.5">
                            <span
                              className="mt-0.5 px-1.5 py-0.5 rounded text-[8.5px] font-mono font-bold uppercase tracking-wider shrink-0"
                              style={{ background: `${SEV_COLOR[a.severity_level]}18`, color: SEV_COLOR[a.severity_level] }}
                            >
                              {SEV_LABEL[a.severity_level]}
                            </span>
                            <div className="min-w-0">
                              <a
                                href={a.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[13px] text-foreground hover:text-primary transition-colors break-words inline-flex items-start gap-1"
                              >
                                {a.title}
                                <ExternalLink className="size-3 shrink-0 mt-0.5 opacity-40" />
                              </a>
                              <div className="text-[10px] font-mono text-muted-foreground/70 mt-0.5">
                                {a.source} · {relativeTime(a.published_time)}
                              </div>
                            </div>
                          </div>
                        ))}
                        {aff.article_count > aff.articles.length && (
                          <div className="text-[10.5px] font-mono text-muted-foreground/60">
                            + {aff.article_count - aff.articles.length} more in this sector
                          </div>
                        )}
                        <button
                          onClick={() => navigate({ to: "/news", search: { category: s.name } as never })}
                          className="text-[11px] font-medium text-primary hover:underline pt-0.5"
                        >
                          View all {s.name} articles →
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-[12.5px] text-[#22c55e] pl-1">
                        <CheckCircle2 className="size-4 shrink-0" />
                        No high or critical news this week — this sector is quiet.
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────────────────────
   3) RISK CLIMATE — weekly trend, with a shaded "normal" zone so low = calm
   ───────────────────────────────────────────────────────────── */
function RiskClimatePanel() {
  const chartTheme = useChartTheme();
  const { data, isLoading } = useRiskHistory(12);
  const weeks = data?.weeks ?? [];

  if (isLoading || weeks.length === 0) return null;

  return (
    <Card>
      <CardHeader
        title="Risk Climate — Last 12 Weeks"
        subtitle="Weekly overall score (Mon–Sun). The green band is the normal zone — bars sitting inside it mean a calm week."
      />
      <div className="px-6 pb-1 flex flex-wrap gap-4 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: "#22c55e" }} /> Normal &lt;15</span>
        <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: "#eab308" }} /> Elevated 15+</span>
        <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: "#f97316" }} /> High 40+</span>
        <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: "#ef4444" }} /> Critical 65+</span>
        <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm bg-muted" /> Too little data</span>
      </div>
      <div className="p-6 pt-3 h-[240px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={weeks} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="22%">
            {/* Normal zone — everything under 15 reads as calm */}
            <ReferenceArea y1={0} y2={15} fill="#22c55e" fillOpacity={0.08} />
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTheme.grid} />
            <XAxis
              dataKey="week_start"
              tickFormatter={weekLabel}
              tick={{ fontSize: 10, fill: chartTheme.axis, fontFamily: "JetBrains Mono" }}
              axisLine={false}
              tickLine={false}
              interval={1}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 15, 40, 65, 100]}
              tick={{ fontSize: 10, fill: chartTheme.axis, fontFamily: "JetBrains Mono" }}
              axisLine={false}
              tickLine={false}
              width={28}
            />
            <ReferenceLine y={40} stroke="#f97316" strokeDasharray="4 4" strokeOpacity={0.3} />
            <ReferenceLine y={65} stroke="#ef4444" strokeDasharray="4 4" strokeOpacity={0.3} />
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
            <Bar dataKey="score" radius={[5, 5, 0, 0]} isAnimationActive>
              {weeks.map((w) => (
                <Cell
                  key={w.week_start}
                  fill={w.low_coverage ? "var(--color-muted)" : LEVEL_COLOR[w.level]}
                  fillOpacity={w.partial ? 0.4 : w.low_coverage ? 0.8 : 0.92}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="px-6 pb-4 text-[11px] text-muted-foreground leading-relaxed">
        Greyed weeks collected too few articles to score reliably (below {data?.low_coverage_threshold ?? 10} articles)
        — read them as “not enough data,” not as calm. The current week is faded because it isn’t finished yet.
      </div>
    </Card>
  );
}

function RiskPage() {
  return (
    <AppLayout
      title="Risk Analysis"
      subtitle="Where financial-stability risk sits this week, what is driving it, and how the climate has moved"
      classified
    >
      <div className="flex flex-col gap-4">
        <VerdictBand />
        <SectorAccordion />
        <RiskClimatePanel />
      </div>
    </AppLayout>
  );
}

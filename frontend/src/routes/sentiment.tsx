import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppLayout, Card, CardHeader } from "@/components/finwatch/AppLayout";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Loader2,
  ExternalLink,
  Download,
  Info,
  AlertTriangle,
  Languages,
} from "lucide-react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { useChartTheme } from "@/components/finwatch/ChartCard";
import { useArticles } from "@/hooks/useNewsData";
import { relativeTime, type ApiArticle } from "@/lib/api";

export const Route = createFileRoute("/sentiment")({
  component: SentimentPage,
  head: () => ({ meta: [{ title: "Sentiment Analysis - Bank of Tanzania" }] }),
});

/* ═════════════════════════════════════════════════════════════
   METHOD NOTE (read before changing any number on this page)

   The corpus stores sentiment as one of three words. Until a signed
   per-article score exists, the index here is the NET BALANCE:

       net = (positive − negative) / total × 100      range −100…+100

   That is a real measurement of real labels, not a placeholder — but it
   is coarse: it cannot tell a mildly negative article from a severe one.
   A numeric per-article score would replace this one formula without
   changing any of the aggregation built on top of it.

   Two panels are deliberately left empty rather than filled with invented
   data: the official-series overlay (needs BoT's CPI / FX / policy-rate
   figures) and the tone-vs-direction split (needs a second AI field).
   ═════════════════════════════════════════════════════════════ */

const RISK_CATEGORIES = [
  "FX Risk", "Banking", "Inflation", "Liquidity", "External Sector", "Macro", "Credit",
] as const;

const PERIODS = [
  { key: "90d", label: "90 days", days: 90 },
  { key: "180d", label: "180 days", days: 180 },
  { key: "365d", label: "12 months", days: 365 },
] as const;
type PeriodKey = (typeof PERIODS)[number]["key"];

const SCOPES = [
  { key: "tz", label: "Tanzania", hint: "Tanzania relevance ≥ 60" },
  { key: "africa", label: "Africa", hint: "Africa relevance ≥ 50" },
  { key: "all", label: "All", hint: "Every article collected" },
] as const;
type ScopeKey = (typeof SCOPES)[number]["key"];

/** Below this many articles, a reading is not reported as fact. */
const MIN_SAMPLE = 8;

const POS = "#22c55e";
const NEG = "#ef4444";
const NEU = "#94a3b8";
const GOLD = "#c9a227";

/* ── helpers ───────────────────────────────────────────────── */

interface Tally { pos: number; neu: number; neg: number; total: number }

const emptyTally = (): Tally => ({ pos: 0, neu: 0, neg: 0, total: 0 });

function add(t: Tally, s: string | undefined) {
  if (s === "positive") t.pos++;
  else if (s === "negative") t.neg++;
  else t.neu++;
  t.total++;
}

/** Net balance, −100…+100. Null when the sample is too thin to report. */
function net(t: Tally): number | null {
  if (t.total < MIN_SAMPLE) return null;
  return Math.round(((t.pos - t.neg) / t.total) * 100);
}

/** Share of coverage that is negative, 0…100. */
function shareNeg(t: Tally): number | null {
  if (t.total < MIN_SAMPLE) return null;
  return Math.round((t.neg / t.total) * 100);
}

/** Share of coverage taking ANY side — a proxy for how contested the news is. */
function opinionated(t: Tally): number | null {
  if (t.total < MIN_SAMPLE) return null;
  return Math.round(((t.pos + t.neg) / t.total) * 100);
}

function parseDate(s: string): Date {
  return new Date((s || "").replace(" ", "T"));
}

/** Monday of the week containing `s`, as YYYY-MM-DD. */
function weekStart(s: string): string {
  const d = parseDate(s);
  if (isNaN(d.getTime())) return "";
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function weekLabel(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function daysAgoStr(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

/** Diverging colour for a net score; transparent when unreportable. */
function netColor(v: number | null): string {
  if (v === null) return "transparent";
  const mag = Math.min(Math.abs(v), 50) / 50;
  const alpha = 0.12 + mag * 0.68;
  return v >= 0 ? `rgba(34,197,94,${alpha})` : `rgba(239,68,68,${alpha})`;
}

function readingPhrase(v: number): { word: string; color: string } {
  if (v >= 15) return { word: "clearly positive", color: POS };
  if (v >= 5) return { word: "mildly positive", color: POS };
  if (v > -5) return { word: "balanced", color: NEU };
  if (v > -15) return { word: "mildly negative", color: NEG };
  return { word: "clearly negative", color: NEG };
}

const truthy = (v: unknown) => v === true || v === 1;

interface WeekPoint {
  week: string; label: string; n: number;
  pos: number; neu: number; neg: number;
  net: number | null; shareNeg: number | null; opinionated: number | null;
}

/* ═══════════════════════════════════════════════════════════ */

function SentimentPage() {
  const [period, setPeriod] = useState<PeriodKey>("180d");
  const [scope, setScope] = useState<ScopeKey>("tz");
  const [excludeFallback, setExcludeFallback] = useState(true);

  const days = PERIODS.find((p) => p.key === period)!.days;

  const { data, isLoading, isError } = useArticles({
    fields: "compact",
    limit: 5000,
    published_after: daysAgoStr(days),
  });

  /* ── working set: scope + quality filters applied once ── */
  const rows: ApiArticle[] = useMemo(() => {
    const all = data?.articles ?? [];
    return all.filter((a) => {
      if (excludeFallback && truthy(a.used_fallback_classifier)) return false;
      if (scope === "tz") return (a.tanzania_relevance ?? 0) >= 60;
      if (scope === "africa") return (a.africa_relevance ?? 0) >= 50;
      return true;
    });
  }, [data, scope, excludeFallback]);

  /* ── weekly series ── */
  const weekly: WeekPoint[] = useMemo(() => {
    const map = new Map<string, Tally>();
    for (const a of rows) {
      const w = weekStart(a.published_time);
      if (!w) continue;
      if (!map.has(w)) map.set(w, emptyTally());
      add(map.get(w)!, a.sentiment);
    }
    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([week, t]) => ({
        week,
        label: weekLabel(week),
        n: t.total,
        pos: t.pos,
        neu: t.neu,
        neg: t.neg,
        net: net(t),
        shareNeg: shareNeg(t),
        opinionated: opinionated(t),
      }));
  }, [rows]);

  /* ── headline reading: last 30 days vs the 30 before ── */
  const headline = useMemo(() => {
    const cut30 = daysAgoStr(30);
    const cut60 = daysAgoStr(60);
    const cur = emptyTally();
    const prev = emptyTally();
    for (const a of rows) {
      const d = (a.published_time || "").slice(0, 10);
      if (d >= cut30) add(cur, a.sentiment);
      else if (d >= cut60) add(prev, a.sentiment);
    }
    return { cur, curNet: net(cur), prevNet: net(prev) };
  }, [rows]);

  /* ── sector × week grid ── */
  const sectorGrid = useMemo(() => {
    const weeks = weekly.slice(-10).map((w) => w.week);
    const weekSet = new Set(weeks);
    const bySector = new Map<string, Map<string, Tally>>();
    for (const a of rows) {
      const w = weekStart(a.published_time);
      if (!weekSet.has(w)) continue;
      const cat = a.risk_category || "Macro";
      if (!bySector.has(cat)) bySector.set(cat, new Map());
      const row = bySector.get(cat)!;
      if (!row.has(w)) row.set(w, emptyTally());
      add(row.get(w)!, a.sentiment);
    }
    const cats = RISK_CATEGORIES.filter((c) => bySector.has(c));
    return {
      weeks,
      rows: cats.map((cat) => {
        const row = bySector.get(cat)!;
        const overall = emptyTally();
        row.forEach((t) => {
          overall.pos += t.pos;
          overall.neu += t.neu;
          overall.neg += t.neg;
          overall.total += t.total;
        });
        return {
          cat,
          overall: net(overall),
          n: overall.total,
          cells: weeks.map((w) => {
            const t = row.get(w) ?? emptyTally();
            return { week: w, n: t.total, net: net(t) };
          }),
        };
      }),
    };
  }, [rows, weekly]);

  /* ── by source ── */
  const bySource = useMemo(() => {
    const map = new Map<string, Tally>();
    for (const a of rows) {
      const s = a.source || "Unknown";
      if (!map.has(s)) map.set(s, emptyTally());
      add(map.get(s)!, a.sentiment);
    }
    return [...map.entries()]
      .map(([source, t]) => ({
        source,
        n: t.total,
        net: net(t),
        shareNeg: shareNeg(t),
        share: rows.length ? (t.total / rows.length) * 100 : 0,
      }))
      .sort((a, b) => b.n - a.n);
  }, [rows]);

  const topSourceShare = bySource[0]?.share ?? 0;

  /* ── geography split (over the unscoped set) ── */
  const geography = useMemo(() => {
    const all = (data?.articles ?? []).filter(
      (a) => !excludeFallback || !truthy(a.used_fallback_classifier)
    );
    const buckets: Record<string, Tally> = {
      Tanzania: emptyTally(),
      "Rest of Africa": emptyTally(),
      Global: emptyTally(),
    };
    for (const a of all) {
      const tz = a.tanzania_relevance ?? 0;
      const af = a.africa_relevance ?? 0;
      if (tz >= 60) add(buckets.Tanzania, a.sentiment);
      else if (af >= 50) add(buckets["Rest of Africa"], a.sentiment);
      else add(buckets.Global, a.sentiment);
    }
    return Object.entries(buckets).map(([name, t]) => ({
      name,
      n: t.total,
      net: net(t) ?? 0,
      reportable: t.total >= MIN_SAMPLE,
    }));
  }, [data, excludeFallback]);

  /* ── what moved it ── */
  const drivers = useMemo(() => {
    const cut = daysAgoStr(30);
    const recent = rows.filter((a) => (a.published_time || "").slice(0, 10) >= cut);
    const weight = (a: ApiArticle) =>
      (a.tanzania_relevance ?? 0) +
      (a.severity_level === "critical" ? 60 : a.severity_level === "high" ? 40 : 0);
    return {
      neg: recent.filter((a) => a.sentiment === "negative").sort((a, b) => weight(b) - weight(a)).slice(0, 6),
      pos: recent.filter((a) => a.sentiment === "positive").sort((a, b) => weight(b) - weight(a)).slice(0, 6),
    };
  }, [rows]);

  /* ── data quality ── */
  const quality = useMemo(() => {
    const all = data?.articles ?? [];
    const headlineOnly = rows.filter((a) => truthy(a.extraction_failed)).length;
    const fallback = all.filter((a) => truthy(a.used_fallback_classifier)).length;
    return {
      inScope: rows.length,
      collected: all.length,
      headlineOnly,
      headlineOnlyPct: rows.length ? Math.round((headlineOnly / rows.length) * 100) : 0,
      fallback,
      fallbackPct: all.length ? Math.round((fallback / all.length) * 100) : 0,
      sources: bySource.length,
      topSourceShare: Math.round(topSourceShare),
      truncated: (data?.total ?? 0) > all.length,
      total: data?.total ?? 0,
    };
  }, [data, rows, bySource, topSourceShare]);

  function exportCsv() {
    const meta = [
      "# FinWatch weekly sentiment series",
      `# generated ${new Date().toISOString()}`,
      `# scope=${scope} window=${period} exclude_fallback=${excludeFallback} min_sample=${MIN_SAMPLE}`,
      "# net_balance = (positive - negative) / total * 100",
    ];
    const header =
      "week_start,articles,positive,neutral,negative,net_balance,share_negative,opinionated_share";
    const lines = weekly.map((w) =>
      [w.week, w.n, w.pos, w.neu, w.neg, w.net ?? "", w.shareNeg ?? "", w.opinionated ?? ""].join(",")
    );
    const blob = new Blob([[...meta, header, ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `finwatch-sentiment-${scope}-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppLayout
      title="Sentiment Analysis"
      subtitle="News-based sentiment measurement for research use"
    >
      <Controls
        period={period}
        setPeriod={setPeriod}
        scope={scope}
        setScope={setScope}
        excludeFallback={excludeFallback}
        setExcludeFallback={setExcludeFallback}
        onExport={exportCsv}
        n={rows.length}
        totalCollected={data?.articles?.length ?? 0}
      />

      {isLoading ? (
        <Card>
          <div className="flex items-center gap-2 text-muted-foreground text-sm font-mono p-6">
            <Loader2 className="size-4 animate-spin" /> Reading the corpus…
          </div>
        </Card>
      ) : isError ? (
        <Card>
          <div className="flex items-center gap-2 text-[#ef4444] text-sm font-mono p-6">
            <AlertTriangle className="size-4" /> Could not load articles.
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          <IndexBand headline={headline} scope={scope} />
          <TrendPanel weekly={weekly} />
          <OverlaySlot />
          <SectorHeatmap grid={sectorGrid} />
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <DriversPanel drivers={drivers} />
            <div className="space-y-4">
              <GeographyPanel geography={geography} />
              <DispersionPanel weekly={weekly} />
            </div>
          </div>
          <SourcePanel sources={bySource} />
          <ToneDirectionSlot />
          <QualityPanel quality={quality} />
        </div>
      )}
    </AppLayout>
  );
}

/* ─────────────────────────────────────────────────────────────
   Controls
   ───────────────────────────────────────────────────────────── */
function Controls({
  period, setPeriod, scope, setScope, excludeFallback, setExcludeFallback,
  onExport, n, totalCollected,
}: {
  period: PeriodKey; setPeriod: (p: PeriodKey) => void;
  scope: ScopeKey; setScope: (s: ScopeKey) => void;
  excludeFallback: boolean; setExcludeFallback: (v: boolean) => void;
  onExport: () => void; n: number; totalCollected: number;
}) {
  return (
    <Card className="mb-4">
      <div className="px-5 py-3 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-2">
          <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
            Window
          </span>
          <div className="flex border border-border rounded-lg overflow-hidden">
            {PERIODS.map((p) => (
              <button
                key={p.key}
                onClick={() => setPeriod(p.key)}
                className={`px-2.5 py-1 text-[10px] font-mono font-bold border-r border-border last:border-r-0 transition-colors ${
                  period === p.key
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
            Scope
          </span>
          <div className="flex border border-border rounded-lg overflow-hidden">
            {SCOPES.map((s) => (
              <button
                key={s.key}
                onClick={() => setScope(s.key)}
                title={s.hint}
                className={`px-2.5 py-1 text-[10px] font-mono font-bold border-r border-border last:border-r-0 transition-colors ${
                  scope === s.key
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center gap-1.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={excludeFallback}
            onChange={(e) => setExcludeFallback(e.target.checked)}
            className="size-3 accent-[#c9a227]"
          />
          <span className="text-[10px] text-muted-foreground font-mono">
            exclude keyword-classified rows
          </span>
        </label>

        <div className="ml-auto flex items-center gap-3">
          <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
            n = {n.toLocaleString()} of {totalCollected.toLocaleString()} loaded
          </span>
          <button
            onClick={onExport}
            className="flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider border border-border rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors"
          >
            <Download className="size-3" /> CSV
          </button>
        </div>
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────────────────────
   1) The reading
   ───────────────────────────────────────────────────────────── */
function IndexBand({
  headline,
  scope,
}: {
  headline: { cur: Tally; curNet: number | null; prevNet: number | null };
  scope: ScopeKey;
}) {
  const { cur, curNet, prevNet } = headline;
  const scopeLabel = SCOPES.find((s) => s.key === scope)!.label;

  if (curNet === null) {
    return (
      <Card>
        <div className="p-6 text-[11px] font-mono text-muted-foreground">
          Not enough coverage in the last 30 days to report a reading
          {cur.total > 0
            ? ` (${cur.total} article${cur.total === 1 ? "" : "s"}, minimum ${MIN_SAMPLE})`
            : ""}
          .
        </div>
      </Card>
    );
  }

  const phrase = readingPhrase(curNet);
  const delta = prevNet !== null ? curNet - prevNet : null;

  let TrendIcon = Minus;
  let trendColor = "text-muted-foreground";
  let trendText = "level with the previous 30 days";
  if (delta !== null && delta > 1) {
    TrendIcon = TrendingUp;
    trendColor = "text-[#22c55e]";
    trendText = `up ${delta} points from ${prevNet} in the previous 30 days`;
  } else if (delta !== null && delta < -1) {
    TrendIcon = TrendingDown;
    trendColor = "text-[#ef4444]";
    trendText = `down ${Math.abs(delta)} points from ${prevNet} in the previous 30 days`;
  } else if (delta === null) {
    trendText = "no comparable prior period";
  }

  const pct = (v: number) => (cur.total ? Math.round((v / cur.total) * 100) : 0);

  return (
    <Card>
      <div className="p-6">
        <div className="flex flex-wrap items-start gap-x-10 gap-y-5">
          <div>
            <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground mb-1.5">
              Net sentiment · {scopeLabel} · last 30 days
            </div>
            <div className="flex items-baseline gap-2">
              <span
                className="text-[46px] leading-none font-bold font-mono tabular-nums"
                style={{ color: phrase.color }}
              >
                {curNet > 0 ? "+" : ""}
                {curNet}
              </span>
              <span className="text-[13px] text-muted-foreground font-mono">/ 100</span>
            </div>
            <div className="mt-2 text-[13px] text-foreground">
              Coverage is{" "}
              <span className="font-bold" style={{ color: phrase.color }}>
                {phrase.word}
              </span>
              .
            </div>
            <div className={`mt-1 flex items-center gap-1.5 text-[11px] font-mono ${trendColor}`}>
              <TrendIcon className="size-3.5" /> {trendText}
            </div>
          </div>

          <div className="flex-1 min-w-[260px]">
            <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground mb-2">
              Composition · {cur.total.toLocaleString()} articles
            </div>
            <div className="flex h-7 rounded-lg overflow-hidden border border-border">
              {([["positive", cur.pos, POS], ["neutral", cur.neu, NEU], ["negative", cur.neg, NEG]] as const).map(
                ([k, v, c]) =>
                  v > 0 ? (
                    <div
                      key={k}
                      style={{ width: `${pct(v)}%`, backgroundColor: c }}
                      className="flex items-center justify-center"
                      title={`${k}: ${v} (${pct(v)}%)`}
                    >
                      {pct(v) >= 8 && (
                        <span className="text-[9px] font-bold font-mono text-white/90">{pct(v)}%</span>
                      )}
                    </div>
                  ) : null
              )}
            </div>
            <div className="mt-2 flex gap-4 text-[10px] font-mono text-muted-foreground">
              <span>
                <span style={{ color: POS }}>●</span> {cur.pos} positive
              </span>
              <span>
                <span style={{ color: NEU }}>●</span> {cur.neu} neutral
              </span>
              <span>
                <span style={{ color: NEG }}>●</span> {cur.neg} negative
              </span>
            </div>
            <div className="mt-3 flex items-start gap-1.5 text-[10px] text-muted-foreground leading-relaxed">
              <Info className="size-3 shrink-0 mt-0.5" />
              <span>
                Net balance = (positive − negative) ÷ total. Neutral articles pull the reading
                toward zero, which is why it sits close to 0 most weeks.
              </span>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────────────────────
   2) Trend
   ───────────────────────────────────────────────────────────── */
function TrendPanel({ weekly }: { weekly: WeekPoint[] }) {
  const t = useChartTheme();
  const [measure, setMeasure] = useState<"net" | "shareNeg">("net");
  const data = weekly.filter((w) => w[measure] !== null);

  return (
    <Card>
      <CardHeader
        title="Sentiment over time"
        subtitle={`Weekly · ${data.length} reportable week${data.length === 1 ? "" : "s"} · weeks under ${MIN_SAMPLE} articles omitted`}
        right={
          <div className="flex border border-border rounded-lg overflow-hidden">
            {([["net", "Net balance"], ["shareNeg", "% negative"]] as const).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setMeasure(k)}
                className={`px-2.5 py-1 text-[10px] font-mono font-bold border-r border-border last:border-r-0 transition-colors ${
                  measure === k
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />
      <div className="p-4">
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={t.grid} vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: t.axis, fontSize: 10 }}
              tickLine={false}
              axisLine={{ stroke: t.grid }}
            />
            <YAxis
              tick={{ fill: t.axis, fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              domain={measure === "net" ? [-60, 60] : [0, "auto"]}
            />
            <Tooltip
              contentStyle={t.tooltip}
              formatter={(v: number, _n: string, p: { payload?: WeekPoint }) => [
                measure === "net" ? `${v > 0 ? "+" : ""}${v}` : `${v}%`,
                `${p.payload?.n ?? 0} articles`,
              ]}
            />
            {measure === "net" && <ReferenceLine y={0} stroke={t.axis} strokeDasharray="4 4" />}
            <Line
              type="monotone"
              dataKey={measure}
              stroke={GOLD}
              strokeWidth={2}
              dot={{ r: 2.5, fill: GOLD }}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────────────────────
   Empty slot: official-series overlay
   ───────────────────────────────────────────────────────────── */
function OverlaySlot() {
  return (
    <Card className="border-dashed">
      <div className="p-5 flex items-start gap-3">
        <div className="size-8 rounded-lg bg-[#c9a227]/10 border border-[#c9a227]/25 flex items-center justify-center shrink-0">
          <TrendingUp className="size-4 text-[#c9a227]" />
        </div>
        <div>
          <div className="text-[12px] font-bold text-foreground">
            Overlay against BoT's own series — not yet available
          </div>
          <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed max-w-3xl">
            This is the panel the research department will actually use: the sentiment line
            plotted against CPI, the TZS/USD rate and the policy rate, to test whether news
            sentiment turns <span className="italic">before</span> the official statistics do.
            It stays empty until BoT supplies those series — a spreadsheet is enough to start.
            Nothing is plotted here rather than showing invented figures.
          </p>
        </div>
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────────────────────
   3) Sector heatmap
   ───────────────────────────────────────────────────────────── */
function SectorHeatmap({
  grid,
}: {
  grid: {
    weeks: string[];
    rows: Array<{
      cat: string; overall: number | null; n: number;
      cells: Array<{ week: string; n: number; net: number | null }>;
    }>;
  };
}) {
  if (!grid.rows.length) {
    return (
      <Card>
        <CardHeader
          title="Sentiment by sector"
          subtitle="No sector has enough coverage in this window"
        />
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader
        title="Sentiment by sector"
        subtitle={`Net balance per week · blank cells are below the ${MIN_SAMPLE}-article minimum`}
      />
      <div className="p-4 overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse">
          <thead>
            <tr>
              <th className="text-left text-[9px] font-bold uppercase tracking-[0.15em] text-muted-foreground pb-2 pr-3">
                Sector
              </th>
              {grid.weeks.map((w) => (
                <th key={w} className="text-[9px] font-mono text-muted-foreground pb-2 px-1 font-normal">
                  {weekLabel(w)}
                </th>
              ))}
              <th className="text-[9px] font-bold uppercase tracking-[0.15em] text-muted-foreground pb-2 pl-3 text-right">
                Overall
              </th>
            </tr>
          </thead>
          <tbody>
            {grid.rows.map((r) => (
              <tr key={r.cat}>
                <td className="text-[11px] font-medium text-foreground pr-3 py-1 whitespace-nowrap">
                  {r.cat}
                </td>
                {r.cells.map((c) => (
                  <td key={c.week} className="px-1 py-1">
                    <div
                      className="h-7 rounded flex items-center justify-center border border-border/40"
                      style={{ backgroundColor: netColor(c.net) }}
                      title={`${r.cat} · week of ${weekLabel(c.week)} · ${c.n} articles${
                        c.net !== null ? ` · net ${c.net > 0 ? "+" : ""}${c.net}` : " · below minimum"
                      }`}
                    >
                      <span className="text-[9px] font-mono font-bold tabular-nums text-foreground/80">
                        {c.net === null ? "" : c.net}
                      </span>
                    </div>
                  </td>
                ))}
                <td className="pl-3 py-1 text-right">
                  <span
                    className="text-[11px] font-mono font-bold tabular-nums"
                    style={{ color: r.overall === null ? NEU : r.overall >= 0 ? POS : NEG }}
                  >
                    {r.overall === null ? "—" : `${r.overall > 0 ? "+" : ""}${r.overall}`}
                  </span>
                  <span className="block text-[9px] font-mono text-muted-foreground">n={r.n}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────────────────────
   4) What moved it
   ───────────────────────────────────────────────────────────── */
function DriversPanel({ drivers }: { drivers: { neg: ApiArticle[]; pos: ApiArticle[] } }) {
  const [side, setSide] = useState<"neg" | "pos">("neg");
  const list = side === "neg" ? drivers.neg : drivers.pos;

  return (
    <Card>
      <CardHeader
        title="What moved the reading"
        subtitle="Strongest signals in the last 30 days"
        right={
          <div className="flex border border-border rounded-lg overflow-hidden">
            {([["neg", "Negative"], ["pos", "Positive"]] as const).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setSide(k)}
                className={`px-2.5 py-1 text-[10px] font-mono font-bold border-r border-border last:border-r-0 transition-colors ${
                  side === k
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />
      <div className="divide-y divide-border">
        {list.length === 0 ? (
          <div className="p-5 text-[11px] font-mono text-muted-foreground">
            No {side === "neg" ? "negative" : "positive"} articles in this scope for the last 30 days.
          </div>
        ) : (
          list.map((a) => (
            <a
              key={a.id}
              href={a.link}
              target="_blank"
              rel="noopener noreferrer"
              className="block px-5 py-3 hover:bg-accent/30 transition-colors group"
            >
              <div className="flex items-start gap-2">
                <span
                  className="mt-1 size-2 rounded-full shrink-0"
                  style={{ backgroundColor: side === "neg" ? NEG : POS }}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] text-foreground leading-snug group-hover:text-primary transition-colors">
                    {a.title}
                    <ExternalLink className="inline size-3 ml-1 opacity-0 group-hover:opacity-60 transition-opacity" />
                  </div>
                  <div className="mt-1 text-[10px] font-mono text-muted-foreground">
                    {a.risk_category} · {a.severity_level} · tz {a.tanzania_relevance}
                    {a.source ? ` · ${a.source}` : ""}
                    {a.published_time ? ` · ${relativeTime(a.published_time)}` : ""}
                  </div>
                </div>
              </div>
            </a>
          ))
        )}
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────────────────────
   5) Geography
   ───────────────────────────────────────────────────────────── */
function GeographyPanel({
  geography,
}: {
  geography: Array<{ name: string; n: number; net: number; reportable: boolean }>;
}) {
  const t = useChartTheme();
  return (
    <Card>
      <CardHeader title="Where the sentiment comes from" subtitle="Net balance by geographic bearing" />
      <div className="p-4">
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={geography} layout="vertical" margin={{ top: 4, right: 24, bottom: 4, left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={t.grid} horizontal={false} />
            <XAxis
              type="number"
              domain={[-50, 50]}
              tick={{ fill: t.axis, fontSize: 10 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={100}
              tick={{ fill: t.axis, fontSize: 10 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              contentStyle={t.tooltip}
              formatter={(v: number, _n: string, p: { payload?: { n: number } }) => [
                `${v > 0 ? "+" : ""}${v}`,
                `${p.payload?.n ?? 0} articles`,
              ]}
            />
            <ReferenceLine x={0} stroke={t.axis} />
            <Bar dataKey="net" radius={[0, 3, 3, 0]} isAnimationActive={false}>
              {geography.map((g, i) => (
                <Cell key={i} fill={!g.reportable ? NEU : g.net >= 0 ? POS : NEG} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <p className="px-1 text-[10px] text-muted-foreground leading-relaxed">
          Tanzania = relevance ≥ 60. A Tanzania-branded reading should be driven by the first
          bar; a large gap between the bars means other countries' news is shaping the national
          picture.
        </p>
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────────────────────
   6) Dispersion
   ───────────────────────────────────────────────────────────── */
function DispersionPanel({ weekly }: { weekly: WeekPoint[] }) {
  const t = useChartTheme();
  const data = weekly.filter((w) => w.opinionated !== null);
  return (
    <Card>
      <CardHeader
        title="How contested the news is"
        subtitle="Share of coverage taking a side, rather than reporting neutrally"
      />
      <div className="p-4">
        <ResponsiveContainer width="100%" height={160}>
          <LineChart data={data} margin={{ top: 4, right: 16, bottom: 4, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={t.grid} vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: t.axis, fontSize: 10 }}
              tickLine={false}
              axisLine={{ stroke: t.grid }}
            />
            <YAxis tick={{ fill: t.axis, fontSize: 10 }} tickLine={false} axisLine={false} unit="%" />
            <Tooltip
              contentStyle={t.tooltip}
              formatter={(v: number, _n: string, p: { payload?: WeekPoint }) => [
                `${v}%`,
                `${p.payload?.n ?? 0} articles`,
              ]}
            />
            <Line
              type="monotone"
              dataKey="opinionated"
              stroke="#8b5cf6"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
        <p className="px-1 text-[10px] text-muted-foreground leading-relaxed">
          A rising line means the press is increasingly taking positions instead of reporting
          flatly — a recognised early signal of economic uncertainty, and one the net balance
          alone cannot show.
        </p>
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────────────────────
   7) Sources
   ───────────────────────────────────────────────────────────── */
function SourcePanel({
  sources,
}: {
  sources: Array<{
    source: string; n: number; net: number | null; shareNeg: number | null; share: number;
  }>;
}) {
  const dominant = sources[0] && sources[0].share > 25 ? sources[0] : null;
  return (
    <Card>
      <CardHeader
        title="Sentiment by source"
        subtitle="Does the reading reflect Tanzania, or one outlet's house style?"
      />
      {dominant && (
        <div className="mx-5 mt-3 flex items-start gap-2 px-3 py-2 bg-[#eab308]/10 border border-[#eab308]/25 rounded-lg">
          <AlertTriangle className="size-3.5 text-[#eab308] shrink-0 mt-0.5" />
          <span className="text-[11px] text-foreground leading-relaxed">
            <span className="font-bold">{dominant.source}</span> supplies{" "}
            {Math.round(dominant.share)}% of articles in this scope. Its own editorial tone will
            move the overall reading on its own — treat the aggregate with care.
          </span>
        </div>
      )}
      <div className="p-4 overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse">
          <thead>
            <tr className="border-b border-border">
              {["Source", "Articles", "Share", "Net balance", "% negative"].map((h, i) => (
                <th
                  key={h}
                  className={`text-[9px] font-bold uppercase tracking-[0.15em] text-muted-foreground pb-2 ${
                    i === 0 ? "text-left" : "text-right"
                  }`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sources.map((s) => (
              <tr key={s.source} className="border-b border-border/50 last:border-0 hover:bg-accent/20">
                <td className="py-2 text-[11px] text-foreground font-medium">{s.source}</td>
                <td className="py-2 text-[11px] font-mono tabular-nums text-muted-foreground text-right">
                  {s.n}
                </td>
                <td className="py-2 text-[11px] font-mono tabular-nums text-muted-foreground text-right">
                  {s.share.toFixed(1)}%
                </td>
                <td className="py-2 text-right">
                  {s.net === null ? (
                    <span className="text-[11px] font-mono text-muted-foreground/50">—</span>
                  ) : (
                    <span
                      className="text-[11px] font-mono font-bold tabular-nums"
                      style={{ color: s.net >= 0 ? POS : NEG }}
                    >
                      {s.net > 0 ? "+" : ""}
                      {s.net}
                    </span>
                  )}
                </td>
                <td className="py-2 text-[11px] font-mono tabular-nums text-muted-foreground text-right">
                  {s.shareNeg === null ? "—" : `${s.shareNeg}%`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-[10px] text-muted-foreground">
          Sources below the {MIN_SAMPLE}-article minimum show “—” rather than a number.
        </p>
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────────────────────
   Empty slot: tone vs economic direction
   ───────────────────────────────────────────────────────────── */
function ToneDirectionSlot() {
  return (
    <Card className="border-dashed">
      <div className="p-5 flex items-start gap-3">
        <div className="size-8 rounded-lg bg-[#8b5cf6]/10 border border-[#8b5cf6]/25 flex items-center justify-center shrink-0">
          <Info className="size-4 text-[#8b5cf6]" />
        </div>
        <div>
          <div className="text-[12px] font-bold text-foreground">
            Tone vs economic direction — needs a second AI field
          </div>
          <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed max-w-3xl">
            Everything above measures <span className="italic">tone</span>: how gloomy the writing
            is. “Tanzania inflation drops to 3.1%” reads as gloomy wording but is good economic
            news, and today it is counted as negative. Capturing direction as a separate field
            would let this panel chart the gap between the two — where the press is more
            pessimistic than the facts warrant. That gap is itself a finding.
          </p>
        </div>
      </div>
    </Card>
  );
}

/* ─────────────────────────────────────────────────────────────
   8) Data quality
   ───────────────────────────────────────────────────────────── */
function QualityPanel({
  quality,
}: {
  quality: {
    inScope: number; collected: number; headlineOnly: number; headlineOnlyPct: number;
    fallback: number; fallbackPct: number; sources: number; topSourceShare: number;
    truncated: boolean; total: number;
  };
}) {
  const tiles = [
    {
      label: "Articles in scope",
      value: quality.inScope.toLocaleString(),
      note: `of ${quality.collected.toLocaleString()} loaded`,
    },
    {
      label: "Headline only",
      value: `${quality.headlineOnlyPct}%`,
      note: `${quality.headlineOnly.toLocaleString()} never scraped`,
    },
    {
      label: "Keyword-classified",
      value: `${quality.fallbackPct}%`,
      note: `${quality.fallback.toLocaleString()} without an AI read`,
    },
    {
      label: "Distinct sources",
      value: String(quality.sources),
      note: `largest ${quality.topSourceShare}%`,
    },
  ];
  return (
    <Card>
      <CardHeader
        title="Data quality"
        subtitle="What this reading is built on — stated openly, so it can be defended"
      />
      <div className="p-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {tiles.map((t) => (
            <div key={t.label} className="border border-border rounded-xl p-3">
              <div className="text-[9px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
                {t.label}
              </div>
              <div className="text-[22px] font-bold font-mono tabular-nums text-foreground mt-1 leading-none">
                {t.value}
              </div>
              <div className="text-[10px] font-mono text-muted-foreground mt-1">{t.note}</div>
            </div>
          ))}
        </div>

        <div className="mt-4 space-y-2">
          <div className="flex items-start gap-2 px-3 py-2 bg-muted/40 border border-border rounded-lg">
            <Languages className="size-3.5 text-muted-foreground shrink-0 mt-0.5" />
            <span className="text-[11px] text-muted-foreground leading-relaxed">
              <span className="font-bold text-foreground">English only.</span> Every article in the
              corpus is English. Swahili news — where much Tanzanian business and public commentary
              actually lives — never reaches the pipeline, because the relevance filter at ingestion
              holds no Swahili terms. This measures the English-language press's view of Tanzania,
              which is not the same thing as Tanzanian sentiment.
            </span>
          </div>

          {quality.headlineOnlyPct > 20 && (
            <div className="flex items-start gap-2 px-3 py-2 bg-muted/40 border border-border rounded-lg">
              <AlertTriangle className="size-3.5 text-[#eab308] shrink-0 mt-0.5" />
              <span className="text-[11px] text-muted-foreground leading-relaxed">
                <span className="font-bold text-foreground">
                  {quality.headlineOnlyPct}% judged from the headline alone.
                </span>{" "}
                Those articles were never scraped, so the AI graded a headline — and headlines are
                written to be dramatic. Expect this share to read more negatively than full text
                would.
              </span>
            </div>
          )}

          {quality.truncated && (
            <div className="flex items-start gap-2 px-3 py-2 bg-muted/40 border border-border rounded-lg">
              <Info className="size-3.5 text-muted-foreground shrink-0 mt-0.5" />
              <span className="text-[11px] text-muted-foreground leading-relaxed">
                <span className="font-bold text-foreground">Sample is truncated.</span>{" "}
                {quality.total.toLocaleString()} articles match this window but the page loads the
                5,000 most recent. A server-side aggregation endpoint removes this cap.
              </span>
            </div>
          )}

          <div className="flex items-start gap-2 px-3 py-2 bg-muted/40 border border-border rounded-lg">
            <AlertTriangle className="size-3.5 text-[#ef4444] shrink-0 mt-0.5" />
            <span className="text-[11px] text-muted-foreground leading-relaxed">
              <span className="font-bold text-foreground">Break in the series, 28 July 2026.</span>{" "}
              The classifier's instructions changed on that date, so articles before and after were
              graded by different rules and are not strictly comparable. Re-scoring the whole
              backlog under one set of rules is what turns this into a citable series.
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}

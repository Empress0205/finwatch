import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import { AppLayout } from "@/components/finwatch/AppLayout";
import {
  MapPin, AlertTriangle, Activity, TrendingUp, Calendar,
  ChevronLeft, ChevronRight, CheckCircle2, Database, Zap,
  ArrowUp, ArrowDown, Minus,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { useChartTheme } from "@/components/finwatch/ChartCard";
import { useArticles, useDashboardStats, useMarkReviewed } from "@/hooks/useNewsData";
import { useSearchContext } from "@/lib/search-context";
import { SEV_ORDER, SEV_COLOR, SEV_LABEL, type Sev, FilterPill, ThreatCard } from "@/components/finwatch/ThreatCard";

export const Route = createFileRoute("/tanzania")({
  component: TanzaniaPage,
  head: () => ({ meta: [{ title: "Tanzania Insights - Bank of Tanzania" }] }),
});

// ── Constants ──────────────────────────────────────────────────────────────────

const DATE_RANGES = [
  { label: "24h", hours: 24 },
  { label: "7d", hours: 7 * 24 },
  { label: "30d", hours: 30 * 24 },
  { label: "All Time", hours: null },
] as const;

function toDateFrom(hours: number | null): string | undefined {
  if (!hours) return undefined;
  const d = new Date(Date.now() - hours * 3_600_000);
  return d.toISOString().replace("T", " ").slice(0, 19);
}

const THREATS_PER_PAGE = 10;

// ── Sub-components ─────────────────────────────────────────────────────────────

function MiniStatCard({
  label, value, sub, accent, icon: Icon,
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
  icon: React.ElementType;
}) {
  return (
    <div className="bg-card border border-border rounded-2xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <Icon className="size-3.5 text-muted-foreground" />
        <span className="text-[9px] font-mono font-bold uppercase tracking-[0.15em] text-muted-foreground">
          {label}
        </span>
      </div>
      <div
        className="text-[26px] font-bold font-mono tabular-nums leading-none"
        style={{ color: accent ?? "var(--color-foreground)" }}
      >
        {value}
      </div>
      {sub && (
        <div className="text-[10px] text-muted-foreground mt-1.5">{sub}</div>
      )}
    </div>
  );
}

function Skeleton({ className }: { className?: string }) {
  return <div className={`rounded-2xl bg-muted/50 animate-pulse ${className ?? ""}`} />;
}

// ── Page ───────────────────────────────────────────────────────────────────────

function TanzaniaPage() {
  const chartTheme = useChartTheme();
  const [threatPage, setThreatPage]     = useState(0);
  const [filterSev, setFilterSev]       = useState<Sev | null>(null);
  const [dateRange, setDateRange]       = useState<(typeof DATE_RANGES)[number]["label"]>("All Time");
  const markReviewed = useMarkReviewed();

  const selectedRange = DATE_RANGES.find((r) => r.label === dateRange) ?? DATE_RANGES[3];
  const { debounced: search, setResultCount } = useSearchContext();

  const { data, isLoading } = useArticles({
    tanzania_relevance_min: 60,
    limit: 5000,
    date_from: toDateFrom(selectedRange.hours),
    search: search || undefined,
    // Stats/charts only need the small fields; the visible ThreatCards
    // fetch their own summary/insights per article.
    fields: "compact",
  });
  const { data: statsData } = useDashboardStats();

  // Report result count back to the shared header search box
  useEffect(() => {
    if (search && data) setResultCount(data.total);
  }, [search, data, setResultCount]);

  const articles = useMemo(() => data?.articles ?? [], [data?.articles]);

  const rangeLabel = dateRange === "All Time" ? "all time" : `in the last ${dateRange}`;

  const uniqueSources = useMemo(
    () => new Set(articles.map((a) => a.source).filter(Boolean)).size,
    [articles],
  );

  const thisWeekCount = useMemo(() => {
    const cutoff = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    return articles.filter((a) => (a.published_time ?? "").slice(0, 10) >= cutoff).length;
  }, [articles]);

  // Week-over-week delta for the 30-Day Activity Trend chart
  const weekDelta = useMemo(() => {
    const now = Date.now();
    const cutoffThisWeek = new Date(now - 7 * 86400000).toISOString().slice(0, 10);
    const cutoffLastWeek = new Date(now - 14 * 86400000).toISOString().slice(0, 10);
    let lastWeekCount = 0;
    articles.forEach((a) => {
      const d = (a.published_time ?? "").slice(0, 10);
      if (d >= cutoffLastWeek && d < cutoffThisWeek) lastWeekCount++;
    });
    if (lastWeekCount === 0) return thisWeekCount > 0 ? { pct: null, lastWeekCount } : { pct: 0, lastWeekCount };
    const pct = Math.round(((thisWeekCount - lastWeekCount) / lastWeekCount) * 100);
    return { pct, lastWeekCount };
  }, [articles, thisWeekCount]);

  const topRiskCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    articles.forEach((a) => {
      const cat = a.risk_category || "Macro";
      counts[cat] = (counts[cat] ?? 0) + 1;
    });
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    return top ? top[0] : "—";
  }, [articles]);

  // Transmission channels
  const channelMap = useMemo(() => {
    const map: Record<string, { count: number; topSev: Sev }> = {};
    articles.forEach((a) => {
      const ch = a.transmission_channel || "General";
      if (!map[ch]) map[ch] = { count: 0, topSev: "info" };
      map[ch].count++;
      const cur = SEV_ORDER.indexOf(a.severity_level as Sev);
      const top = SEV_ORDER.indexOf(map[ch].topSev);
      if (cur !== -1 && (top === -1 || cur < top)) map[ch].topSev = a.severity_level as Sev;
    });
    return map;
  }, [articles]);

  const topChannels = useMemo(
    () => Object.entries(channelMap).sort((a, b) => b[1].count - a[1].count).slice(0, 6),
    [channelMap],
  );

  // Threats: unresolved first (unreviewed before reviewed), newest-first within each group → filtered by severity → paginated
  const sortedThreats = useMemo(
    () =>
      [...articles].sort((a, b) => {
        const rw = Number(a.reviewed ?? 0) - Number(b.reviewed ?? 0);
        if (rw !== 0) return rw;
        const at = a.published_time ?? a.collected_time ?? "";
        const bt = b.published_time ?? b.collected_time ?? "";
        return bt.localeCompare(at);
      }),
    [articles],
  );

  const filteredThreats = useMemo(
    () => sortedThreats.filter((a) => !filterSev || a.severity_level === filterSev),
    [sortedThreats, filterSev],
  );

  // Reset to page 0 whenever filters change
  useEffect(() => { setThreatPage(0); }, [filterSev, dateRange, search]);

  const totalThreatPages = Math.ceil(filteredThreats.length / THREATS_PER_PAGE);
  const threatsPage = filteredThreats.slice(
    threatPage * THREATS_PER_PAGE,
    (threatPage + 1) * THREATS_PER_PAGE,
  );

  // Severity breakdown
  const sevBreakdown = useMemo(() => {
    const counts: Record<string, number> = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
    articles.forEach((a) => {
      const s = a.severity_level || "info";
      if (s in counts) counts[s]++;
    });
    const max = Math.max(...Object.values(counts), 1);
    return SEV_ORDER.map((sev) => ({
      sev,
      count: counts[sev],
      pct: Math.round((counts[sev] / max) * 100),
    }));
  }, [articles]);

  // 30-day trend using published_time
  const trendData = useMemo(() => {
    const eatNow = new Date(Date.now() + 3 * 3600 * 1000);
    const days = Array.from({ length: 30 }, (_, i) => {
      const d = new Date(eatNow.getTime() - (29 - i) * 86400000);
      return {
        date:  d.toISOString().slice(0, 10),
        label: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
        count: 0,
      };
    });
    articles.forEach((a) => {
      const date = (a.published_time || "").slice(0, 10);
      const day = days.find((d) => d.date === date);
      if (day) day.count++;
    });
    return days;
  }, [articles]);

  const criticalCount = articles.filter((a) => a.severity_level === "critical").length;
  const highCount     = articles.filter((a) => a.severity_level === "high").length;
  const isCalm        = !isLoading && articles.length > 0 && criticalCount === 0 && highCount === 0;

  return (
    <AppLayout title="Tanzania Impact">
      <div className="space-y-6 w-full max-w-5xl mx-auto pb-10">

        {/* ── Regional Watch Notice ───────────────────────────────────────── */}
        {!isLoading && (criticalCount > 0 || highCount > 0) && (
          <div className="p-5 rounded-3xl border border-[#f97316]/30 bg-[#f97316]/5 flex items-start gap-3">
            <AlertTriangle className="size-4 text-[#f97316] shrink-0 mt-0.5" />
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#f97316] mb-1">
                REGIONAL WATCH NOTICE
              </div>
              <div className="text-[12px] text-foreground leading-relaxed">
                {criticalCount > 0 && (
                  <span>
                    <span className="text-[#ef4444] font-semibold">{criticalCount} critical</span>
                    {highCount > 0 ? " and " : " "}
                  </span>
                )}
                {highCount > 0 && (
                  <span>
                    <span className="text-[#f97316] font-semibold">{highCount} high-severity</span>{" "}
                  </span>
                )}
                Tanzania-relevant alert{criticalCount + highCount !== 1 ? "s" : ""} detected.{" "}
                {topChannels.length > 0 && (
                  <>Primary transmission via <strong>{topChannels[0][0]}</strong>.</>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── All Clear Notice ────────────────────────────────────────────── */}
        {isCalm && (
          <div className="p-5 rounded-3xl border border-green-500/20 bg-green-500/5 flex items-start gap-3">
            <CheckCircle2 className="size-4 text-green-500 shrink-0 mt-0.5" />
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-green-500 mb-1">
                ALL CLEAR
              </div>
              <div className="text-[12px] text-foreground leading-relaxed">
                No critical or high-severity Tanzania alerts {rangeLabel}.{" "}
                {articles.length} article{articles.length !== 1 ? "s" : ""} monitored — all at medium severity or below.
              </div>
            </div>
          </div>
        )}

        {/* ── Stats Strip ────────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24" />)
          ) : (
            <>
              <MiniStatCard
                label="Articles Monitored"
                value={(statsData?.total_articles ?? 0).toLocaleString()}
                sub="total in pipeline"
                icon={Activity}
              />
              <MiniStatCard
                label="Tanzania-Relevant"
                value={(data?.total ?? articles.length).toLocaleString()}
                sub={rangeLabel}
                accent="#c9a227"
                icon={MapPin}
              />
              <MiniStatCard
                label="This Week"
                value={thisWeekCount}
                sub="last 7 days"
                accent="#6366f1"
                icon={Zap}
              />
              <MiniStatCard
                label="Top Risk Category"
                value={topRiskCategory}
                sub="most active category"
                accent="#f97316"
                icon={TrendingUp}
              />
              <MiniStatCard
                label="Unique Sources"
                value={uniqueSources}
                sub="news sources"
                accent="#22c55e"
                icon={Database}
              />
            </>
          )}
        </div>

        {/* ── Severity Breakdown + 30-day Trend ─────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

          {/* Severity Breakdown */}
          <div className="bg-card border border-border rounded-3xl overflow-hidden">
            <div className="px-6 py-5 border-b border-border">
              <h2 className="text-[13px] font-bold text-foreground">Severity Breakdown</h2>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Tanzania-relevant articles by severity level
              </p>
            </div>
            <div className="p-5 space-y-3">
              {isLoading
                ? Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-8" />)
                : sevBreakdown.map(({ sev, count, pct }) => (
                    <div key={sev} className="flex items-center gap-3">
                      <div
                        className="text-[10px] font-mono font-bold w-16 shrink-0"
                        style={{ color: SEV_COLOR[sev] }}
                      >
                        {SEV_LABEL[sev]}
                      </div>
                      <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pct}%`, background: SEV_COLOR[sev] }}
                        />
                      </div>
                      <div
                        className="text-[11px] font-mono font-bold tabular-nums w-6 text-right"
                        style={{ color: SEV_COLOR[sev] }}
                      >
                        {count}
                      </div>
                    </div>
                  ))}
            </div>
          </div>

          {/* 30-day Trend */}
          <div className="bg-card border border-border rounded-3xl overflow-hidden">
            <div className="px-6 py-5 border-b border-border flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[13px] font-bold text-foreground">30-Day Activity Trend</h2>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Tanzania-relevant articles by published date
                </p>
              </div>
              {!isLoading && (
                <div
                  className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-mono font-bold shrink-0"
                  style={{
                    background: weekDelta.pct === null || weekDelta.pct > 0 ? "#22c55e20" : weekDelta.pct < 0 ? "#ef444420" : "var(--color-muted)",
                    color: weekDelta.pct === null || weekDelta.pct > 0 ? "#22c55e" : weekDelta.pct < 0 ? "#ef4444" : "var(--color-muted-foreground)",
                  }}
                  title={`${weekDelta.lastWeekCount} articles last week vs ${thisWeekCount} this week`}
                >
                  {weekDelta.pct === null ? (
                    <>
                      <ArrowUp className="size-3" /> New activity
                    </>
                  ) : weekDelta.pct > 0 ? (
                    <><ArrowUp className="size-3" /> {weekDelta.pct}% vs last week</>
                  ) : weekDelta.pct < 0 ? (
                    <><ArrowDown className="size-3" /> {Math.abs(weekDelta.pct)}% vs last week</>
                  ) : (
                    <><Minus className="size-3" /> Flat vs last week</>
                  )}
                </div>
              )}
            </div>
            <div className="h-[200px] p-4">
              {isLoading ? (
                <Skeleton className="w-full h-full" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trendData} barCategoryGap="20%">
                    <XAxis
                      dataKey="label"
                      tick={{ fill: chartTheme.axis, fontSize: 9, fontFamily: "monospace" }}
                      axisLine={false}
                      tickLine={false}
                      interval={4}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: chartTheme.axis, fontSize: 9 }}
                      axisLine={false}
                      tickLine={false}
                      width={24}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "var(--color-card)",
                        border: "1px solid var(--color-border)",
                        borderRadius: "12px",
                        fontSize: "11px",
                        fontFamily: "monospace",
                      }}
                      cursor={{ fill: "var(--color-muted)", opacity: 0.4 }}
                      formatter={(v: number) => [v, "Articles"]}
                      labelFormatter={(label) => label}
                    />
                    <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                      {trendData.map((entry, i) => (
                        <Cell
                          key={i}
                          fill={entry.count === 0 ? "var(--color-muted)" : "#f97316"}
                          fillOpacity={entry.count === 0 ? 0.3 : 0.85}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

        </div>

        {/* ── Tanzania Threats ───────────────────────────────────────────── */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[13px] font-bold text-foreground">Tanzania Threats</h2>
            {!isLoading && filteredThreats.length > 0 && (
              <span className="text-[10px] font-mono text-muted-foreground">
                {filteredThreats.length} of {articles.length} article{articles.length !== 1 ? "s" : ""}
              </span>
            )}
          </div>

          {/* Date range — free-text search lives in the header search box */}
          <div className="mb-3 flex items-center gap-2">
            <Calendar size={13} className="text-muted-foreground" />
            <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Range:</span>
            <div className="flex gap-1">
              {DATE_RANGES.map((r) => (
                <button
                  key={r.label}
                  onClick={() => setDateRange(r.label)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-mono font-bold transition-colors ${
                    dateRange === r.label
                      ? "bg-[#c9a227] text-black"
                      : "border border-border bg-card text-muted-foreground hover:bg-muted/50"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* Severity Filter */}
          {!isLoading && articles.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              <FilterPill
                label="All Severity"
                active={filterSev === null}
                onClick={() => setFilterSev(null)}
              />
              {SEV_ORDER.filter((s) => sevBreakdown.find((b) => b.sev === s)?.count ?? 0 > 0).map((s) => (
                <FilterPill
                  key={s}
                  label={SEV_LABEL[s]}
                  active={filterSev === s}
                  color={SEV_COLOR[s]}
                  onClick={() => setFilterSev(filterSev === s ? null : s)}
                />
              ))}
            </div>
          )}

          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-36" />
              ))}
            </div>
          ) : threatsPage.length === 0 ? (
            <div className="bg-card border border-border rounded-3xl p-10 text-center text-[12px] text-muted-foreground">
              {filterSev
                ? "No articles match the selected filters"
                : "No Tanzania-relevant articles detected yet"}
            </div>
          ) : (
            <>
              <div className="space-y-4">
                {threatsPage.map((article, idx) => {
                  const globalIdx = threatPage * THREATS_PER_PAGE + idx + 1;
                  return (
                    <ThreatCard
                      key={article.id}
                      article={article}
                      index={globalIdx}
                      labelPrefix="Tanzania Impact"
                      showChannel
                      onMarkReviewed={() => markReviewed.mutate(article.id)}
                      isMarkReviewedPending={markReviewed.isPending && markReviewed.variables === article.id}
                    />
                  );
                })}
              </div>

              {/* Pagination */}
              {totalThreatPages > 1 && (
                <div className="flex items-center justify-between mt-4 px-1">
                  <button
                    onClick={() => setThreatPage((p) => Math.max(0, p - 1))}
                    disabled={threatPage === 0}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono rounded-xl border border-border bg-card hover:bg-muted/50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="size-3.5" /> Prev
                  </button>
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {threatPage * THREATS_PER_PAGE + 1}–{Math.min((threatPage + 1) * THREATS_PER_PAGE, filteredThreats.length)} of {filteredThreats.length}
                  </span>
                  <button
                    onClick={() => setThreatPage((p) => Math.min(totalThreatPages - 1, p + 1))}
                    disabled={threatPage >= totalThreatPages - 1}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono rounded-xl border border-border bg-card hover:bg-muted/50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  >
                    Next <ChevronRight className="size-3.5" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>

      </div>
    </AppLayout>
  );
}

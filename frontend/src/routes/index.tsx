import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { AppLayout, SeverityBadge, Card, CardHeader } from "@/components/finwatch/AppLayout";
import { StatCard } from "@/components/finwatch/StatCard";
import { LineChartCard, BarChartCard, useChartTheme } from "@/components/finwatch/ChartCard";
import { ShieldAlert, Bell, Newspaper, AlertTriangle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Cell, LabelList, ResponsiveContainer, Tooltip } from "recharts";
import { riskTrend as mockRiskTrend, sentimentData as mockSentimentData, riskCategories as mockCategories, liveNews as mockLiveNews } from "@/data/dashboard";
import { useDashboardStats, useRiskScores, useLiveNews } from "@/hooks/useNewsData";
import { relativeTime } from "@/lib/api";
import type { RiskTrendData, SentimentData, RiskCategory } from "@/types/dashboard";

export const Route = createFileRoute("/")({
  component: DashboardPage,
  head: () => ({ meta: [{ title: "Dashboard - Bank of Tanzania" }] }),
});

const MONTH_ABBR = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function formatMonth(ym: string): string {
  if (!ym) return "";
  const [year, mon] = ym.split("-");
  return `${MONTH_ABBR[parseInt(mon, 10) - 1] ?? mon} '${year.slice(2)}`;
}

const badgeStyles: Record<string, { bg: string; text: string }> = {
  HIGH:   { bg: "#f97316", text: "#fff" },
  MEDIUM: { bg: "#eab308", text: "#fff" },
  LOW:    { bg: "#22c55e", text: "#fff" },
};

const dotColors: Record<string, string> = {
  critical: "#ef4444",
  high:     "#f97316",
  medium:   "#eab308",
  low:      "#22c55e",
  info:     "#22c55e",
};

function severityBadgeLabel(level: string): string {
  if (level === "critical" || level === "high") return "HIGH";
  if (level === "medium") return "MEDIUM";
  return "LOW";
}

function DashboardPage() {
  const { data: statsData } = useDashboardStats();
  const { data: riskData } = useRiskScores();
  const { data: liveData } = useLiveNews(8);
  const chartTheme = useChartTheme();

  // ── KPI values (real or mock) ───────────────────────────────────────────
  const totalArticles = statsData?.total_articles ?? 1847;
  const criticalCount = statsData?.critical_count ?? 0;
  const highRiskCount = statsData?.high_risk_count ?? 7;
  const last24h = statsData?.last_24h_count ?? 213;

  const overallLevel = statsData?.composite_level ?? (criticalCount > 0 ? "CRITICAL" : highRiskCount > 0 ? "HIGH" : "NORMAL");
  const compositeScore = statsData?.composite_score ?? 0;
  const overallColor =
    overallLevel === "CRITICAL" ? "#ef4444" :
    overallLevel === "HIGH"     ? "#f97316" :
    overallLevel === "ELEVATED" ? "#eab308" :
                                  "#22c55e";

  // ── Risk trend chart ────────────────────────────────────────────────────
  const riskTrend: RiskTrendData[] = useMemo(() => {
    if (!statsData?.risk_trend?.length) return mockRiskTrend;
    return statsData.risk_trend.map((row) => {
      const total = row.total || 1;
      const score = Math.min(100, Math.round(
        ((row.critical * 3 + row.high * 2 + row.medium * 1) / Math.max(total * 3, 1)) * 100
      ));
      return { m: formatMonth(row.month ?? ""), v: score };
    });
  }, [statsData]);

  // ── Sentiment chart ─────────────────────────────────────────────────────
  const sentimentData: SentimentData[] = useMemo(() => {
    if (!statsData?.sentiment_trend?.length) return mockSentimentData;
    return statsData.sentiment_trend.slice(-6).map((row) => ({
      m: formatMonth(row.month ?? ""),
      Negative: row.negative,
      Neutral:  row.neutral,
      Positive: row.positive,
    }));
  }, [statsData]);

  // ── Risk categories ─────────────────────────────────────────────────────
  const riskCategories: RiskCategory[] = useMemo(() => {
    if (!riskData?.risk_scores?.length) return mockCategories;
    return riskData.risk_scores.map((cat) => ({
      name: cat.name,
      score: cat.score,
      delta: 0,
    }));
  }, [riskData]);

  // ── Live news ───────────────────────────────────────────────────────────
  const liveNews = useMemo(() => {
    if (!liveData?.items?.length) return mockLiveNews;
    return liveData.items.map((item) => ({
      src: item.source,
      time: relativeTime(item.collected_time),
      badge: severityBadgeLabel(item.severity_level),
      level: item.severity_level as "critical" | "high" | "medium" | "low" | "info",
      title: item.title,
      description: item.summary ? item.summary.slice(0, 120) + "…" : "",
      tags: item.tags ?? [],
    }));
  }, [liveData]);

  return (
    <AppLayout
      title="Financial Stability Overview"
      subtitle="COMPOSITE INTELLIGENCE DASHBOARD  ·  AUTO-REFRESH: 2min  ·  CLASSIFICATION: RESTRICTED"
      classified
    >
      {/* KPI Row */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <StatCard
          label="Total Articles in DB"
          value={totalArticles.toLocaleString()}
          subtitle={last24h > 0 ? `+${last24h} in last 24h` : "All time"}
          icon={<Newspaper className="size-5" style={{ color: "#22c55e" }} />}
          iconBg="rgba(34, 197, 94, 0.10)"
          iconBorderColor="rgba(34, 197, 94, 0.30)"
        />
        {/* Links to Risk Analysis, where the affected sectors and their
            driving news are shown in full. */}
        <Link to="/risk" className="block rounded-2xl transition-transform hover:-translate-y-0.5">
          <StatCard
            label="Overall Risk Level · 7 Days"
            value={<span style={{ color: overallColor }}>{overallLevel}</span>}
            subtitle={statsData ? `${compositeScore}%` : "Calculating…"}
            icon={<ShieldAlert className="size-5" style={{ color: overallColor }} />}
            iconBg={`${overallColor}18`}
            iconBorderColor={`${overallColor}40`}
            critical={overallLevel === "CRITICAL"}
          />
        </Link>
        <StatCard
          label="Active Alerts"
          value={String(highRiskCount)}
          subtitle={criticalCount > 0 ? `${criticalCount} critical unreviewed` : "High & Critical"}
          icon={<Bell className="size-5" style={{ color: "#c9a227" }} />}
          iconBg="rgba(245, 158, 11, 0.10)"
          iconBorderColor="rgba(245, 158, 11, 0.30)"
        />
        <StatCard
          label="Articles Analyzed"
          value={(statsData?.summarized_count ?? 0).toLocaleString()}
          subtitle={statsData ? `${Math.round((statsData.summarized_count / Math.max(statsData.total_articles, 1)) * 100)}% of total` : "Pipeline status"}
          icon={<AlertTriangle className="size-5" style={{ color: "#c9a227" }} />}
          iconBg="rgba(245, 158, 11, 0.10)"
          iconBorderColor="rgba(245, 158, 11, 0.30)"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-3 mt-4">
        <LineChartCard
          title="Financial Risk Trend"
          subtitle="Monthly composite risk index (0–100)"
          data={riskTrend}
          dataKey="v"
          yAxisLabel="Risk Score"
          threshold={{ value: 65, label: "CRITICAL", color: "#ef4444" }}
        />
        <BarChartCard
          title="Sentiment Distribution"
          subtitle="Article tone breakdown by publication month"
          data={sentimentData}
          yAxisLabel="Articles"
          dataKeys={[
            { key: "Negative", fill: "#ef4444" },
            { key: "Neutral",  fill: "#94a3b8" },
            { key: "Positive", fill: "#22c55e" },
          ]}
        />
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mt-4">

        {/* Risk Categories */}
        <Card>
          <CardHeader
            title="Risk Category Scores"
            subtitle="Weighted severity — critical × 3, high × 2, medium × 1"
          />
          <div className="px-4 pb-4 pt-2">
            <ResponsiveContainer width="100%" height={riskCategories.length * 44}>
              <BarChart
                data={[...riskCategories].sort((a, b) => b.score - a.score)}
                layout="vertical"
                margin={{ top: 0, right: 44, bottom: 0, left: 0 }}
                barSize={10}
              >
                <XAxis type="number" domain={[0, Math.max(...riskCategories.map(c => c.score), 20)]} hide />
                <YAxis
                  type="category"
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: chartTheme.axis, fontFamily: "JetBrains Mono, monospace" }}
                  width={115}
                />
                <Tooltip
                  cursor={{ fill: "#ffffff08" }}
                  contentStyle={chartTheme.tooltip}
                  formatter={(value: number) => [`${value} / 100`, "Risk Score"]}
                />
                <Bar dataKey="score" radius={[0, 4, 4, 0]} isAnimationActive>
                  {[...riskCategories]
                    .sort((a, b) => b.score - a.score)
                    .map((cat) => (
                      <Cell
                        key={cat.name}
                        fill={cat.score >= 70 ? "#ef4444" : cat.score >= 45 ? "#f97316" : "#22c55e"}
                      />
                    ))}
                  <LabelList
                    dataKey="score"
                    position="right"
                    style={{ fontSize: 11, fontFamily: "JetBrains Mono, monospace", fill: chartTheme.axis, fontWeight: 700 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Live News Intelligence */}
        <Card>
          <CardHeader
            title="Live News Intelligence"
            right={
              <span className="flex items-center gap-1.5 text-[10px] font-mono text-[#22c55e] font-bold uppercase tracking-wider">
                <span className="size-2 rounded-full bg-[#22c55e] status-pulse inline-block" />
                Live
              </span>
            }
          />
          <div className="divide-y divide-border/40 max-h-[360px] overflow-y-auto">
            {liveNews.map((item) => {
              const dotColor = dotColors[item.level] ?? dotColors.info;
              const badge = badgeStyles[item.badge] ?? badgeStyles.LOW;
              return (
                <div
                  key={item.title}
                  className="px-5 py-4 hover:bg-muted/20 transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-3">
                    <span className="size-2.5 rounded-full shrink-0 mt-1.5" style={{ background: dotColor }} />
                    <div className="flex-1 min-w-0">
                      <div className="text-[12.5px] font-semibold text-foreground leading-snug">
                        {item.title}
                      </div>
                      {item.description && (
                        <div className="mt-1 text-[11px] text-muted-foreground leading-relaxed">
                          {item.description}
                        </div>
                      )}
                      <div className="mt-2 flex items-center gap-2 text-[10px] text-muted-foreground font-mono">
                        <span className="font-semibold">{item.src}</span>
                        <span>·</span>
                        <span>{item.time}</span>
                        {item.tags.map((tag) => (
                          <span
                            key={tag}
                            className="ml-1 px-1.5 py-0.5 text-[9px] font-semibold rounded bg-[#c9a227]/10 text-[#c9a227] border border-[#c9a227]/20 tracking-wide"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                    <span
                      className="shrink-0 mt-0.5 inline-flex items-center px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] rounded"
                      style={{ background: badge.bg, color: badge.text }}
                    >
                      {item.badge}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}

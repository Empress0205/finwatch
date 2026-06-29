import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { AppLayout, Card, SeverityBadge } from "@/components/finwatch/AppLayout";
import { Clock, CheckCircle2, ChevronRight, ChevronLeft, Shield, ExternalLink } from "lucide-react";
import { useAlerts, useAlertsCounts, useDashboardStats, useMarkReviewed } from "@/hooks/useNewsData";
import { useSearchContext } from "@/lib/search-context";
import { relativeTime, type ApiArticle } from "@/lib/api";

export const Route = createFileRoute("/alerts")({
  component: AlertsPage,
  head: () => ({ meta: [{ title: "Alerts - Bank of Tanzania" }] }),
});

const ACCENT: Record<string, string> = {
  critical: "#ef4444",
  high:     "#f97316",
  medium:   "#eab308",
  low:      "#6366f1",
  info:     "#6b7280",
};

const LABEL: Record<string, string> = {
  critical: "CRITICAL",
  high:     "HIGH",
  medium:   "MEDIUM",
  low:      "LOW",
  info:     "INFO",
};

type Tab = "pending" | "reviewed" | "all";

function AlertCard({
  article,
  reviewed,
  onMarkReviewed,
  isPending,
}: {
  article: ApiArticle;
  reviewed: boolean;
  onMarkReviewed: () => void;
  isPending?: boolean;
}) {
  const level  = article.severity_level ?? "info";
  const color  = ACCENT[level] ?? ACCENT.info;
  const label  = LABEL[level] ?? "INFO";
  const time   = relativeTime(article.collected_time);
  const alertId = `ALT-${article.id}`;

  return (
    <Card className="overflow-hidden hover:border-[#ffffff15] transition-colors">
      <div className="p-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5 flex-wrap">
            <SeverityBadge level={level as "critical" | "high" | "medium" | "low"}>{label}</SeverityBadge>
            <span
              className="text-[9px] font-mono font-bold tracking-widest rounded-lg border px-2.5 py-1"
              style={{ color, borderColor: `${color}40`, background: `${color}10` }}
            >
              {(article.risk_category ?? "MACRO").toUpperCase()}
            </span>
            <span className="text-[9px] font-mono text-muted-foreground/40">{alertId}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {reviewed && (
              <span className="flex items-center gap-1.5 text-[9.5px] font-mono font-medium text-emerald-500">
                <Shield className="size-3" /> REVIEWED
              </span>
            )}
            <span className="flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground">
              <Clock className="size-3" /> {time}
            </span>
          </div>
        </div>

        {/* Content */}
        <h3 className="text-[14px] font-semibold text-foreground leading-snug">{article.title}</h3>
        {article.summary && (
          <p className="mt-2 text-[12.5px] text-muted-foreground leading-relaxed">
            {article.summary.slice(0, 280)}{article.summary.length > 280 ? "…" : ""}
          </p>
        )}

        {article.transmission_channel && (
          <p className="mt-2 text-[11px] font-mono text-muted-foreground/60 italic">
            {article.transmission_channel}
          </p>
        )}

        <div className="mt-3 flex gap-3 text-[11px] text-muted-foreground font-mono">
          {article.source && <span>{article.source}</span>}
          {article.tanzania_relevance != null && (
            <span>TZ relevance: {article.tanzania_relevance}%</span>
          )}
          {article.confidence_score != null && (
            <span>Confidence: {article.confidence_score}%</span>
          )}
        </div>

        {/* Actions */}
        <div className="mt-5 flex items-center gap-3">
          {!reviewed && (
            <button
              onClick={onMarkReviewed}
              disabled={isPending}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-[10.5px] font-mono font-semibold border border-border bg-card hover:bg-accent hover:border-foreground/20 transition-all uppercase tracking-wide disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <CheckCircle2 className="size-3.5" />
              {isPending ? "Saving…" : "Mark Reviewed"}
            </button>
          )}
          {article.link && (
            <a
              href={article.link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-[10.5px] font-mono font-semibold text-[#c9a227] hover:bg-[#c9a227]/10 border border-transparent hover:border-[#c9a227]/20 transition-all uppercase tracking-wide"
            >
              <ExternalLink className="size-3.5" /> View Source
            </a>
          )}
          <button className="ml-auto flex items-center gap-1 text-[9.5px] font-mono text-muted-foreground/50 hover:text-muted-foreground transition-colors uppercase tracking-wider">
            Escalate <ChevronRight className="size-3" />
          </button>
        </div>
      </div>
    </Card>
  );
}

const PAGE_SIZE = 10;

const TAB_CONFIG: { key: Tab; label: string }[] = [
  { key: "pending",  label: "Pending Review" },
  { key: "reviewed", label: "Reviewed" },
  { key: "all",      label: "All" },
];

function AlertsPage() {
  const { debounced: searchQuery, setResultCount } = useSearchContext();
  const [page, setPage]         = useState(0);
  const [activeTab, setActiveTab] = useState<Tab>("pending");

  // Derive the reviewed filter value for the API
  const reviewedFilter = activeTab === "pending" ? 0 : activeTab === "reviewed" ? 1 : undefined;

  // Reset to first page when search or tab changes
  useEffect(() => { setPage(0); }, [searchQuery, activeTab]);

  const { data, isLoading, isError } = useAlerts(PAGE_SIZE, page * PAGE_SIZE, searchQuery, reviewedFilter);
  const { data: counts }             = useAlertsCounts();
  const { data: statsData }          = useDashboardStats();
  const { mutate: markReviewed, isPending: isMarkingReviewed, variables: reviewingId } = useMarkReviewed();

  // Mark alerts as seen — clears the sidebar badge
  useEffect(() => {
    const count = statsData?.high_risk_count;
    if (count != null) {
      localStorage.setItem("alertsLastSeenCount", String(count));
      window.dispatchEvent(new Event("alertsSeen"));
    }
  }, [statsData?.high_risk_count]);

  const alerts: ApiArticle[] = data?.alerts ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Report result count to the shared banner in AppLayout
  useEffect(() => {
    if (searchQuery && data) setResultCount(data.total);
  }, [searchQuery, data]);

  // Summary strip counts (unreviewed critical / high)
  const totalCritical = statsData?.critical_count ?? 0;
  const totalHigh = (statsData?.high_risk_count ?? 0) - totalCritical;

  const summaryTabs = [
    { label: "CRITICAL", count: totalCritical, color: "#ef4444" },
    { label: "HIGH",     count: totalHigh,     color: "#f97316" },
  ];

  // Tab counts — from /alerts/counts so they're always accurate
  const tabCounts: Record<Tab, number> = {
    pending:  counts?.pending  ?? 0,
    reviewed: counts?.reviewed ?? 0,
    all:      counts?.all      ?? 0,
  };

  return (
    <AppLayout
      title="Alert Management"
      subtitle={
        isLoading
          ? "Loading alerts…"
          : isError
          ? "API offline — connect backend to see live alerts"
          : `${total.toLocaleString()} ${activeTab === "pending" ? "pending" : activeTab === "reviewed" ? "reviewed" : ""} alerts`
      }
      classified
    >
      {/* Summary strip — unreviewed critical / high counts */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        {summaryTabs.map((t) => (
          <Card key={t.label} className="px-5 py-4 flex items-center justify-between">
            <span
              className="text-[10px] font-bold uppercase tracking-[0.18em]"
              style={{ color: t.color }}
            >
              {t.label}
            </span>
            <span
              className="text-[24px] font-bold font-mono tabular-nums"
              style={{ color: t.color }}
            >
              {statsData == null ? "—" : t.count.toLocaleString()}
            </span>
          </Card>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2 mb-5">
        {TAB_CONFIG.map((tab) => {
          const active = activeTab === tab.key;
          const count  = tabCounts[tab.key];
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors border ${
                active
                  ? "bg-primary/15 text-primary border-primary/30"
                  : "bg-muted text-muted-foreground border-transparent hover:bg-muted/80"
              }`}
            >
              {tab.label}
              <span
                className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                  active
                    ? "bg-primary/20 text-primary"
                    : "bg-muted-foreground/20 text-muted-foreground"
                }`}
              >
                {counts == null ? "—" : count.toLocaleString()}
              </span>
            </button>
          );
        })}
      </div>

      {/* Loading skeletons */}
      {isLoading && (
        <div className="space-y-4">
          {Array.from({ length: PAGE_SIZE }).map((_, i) => (
            <div key={i} className="h-40 rounded-lg bg-muted animate-pulse" />
          ))}
        </div>
      )}

      {/* Error state */}
      {isError && !isLoading && (
        <Card>
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <span className="text-[14px] font-medium">Backend offline</span>
            <span className="text-[12px] mt-1">Start the API server to see live alerts.</span>
          </div>
        </Card>
      )}

      {/* Empty state */}
      {!isLoading && !isError && alerts.length === 0 && (
        <Card>
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <span className="text-[14px] font-medium">
              {activeTab === "pending" ? "No pending alerts" : activeTab === "reviewed" ? "No reviewed alerts yet" : "No alerts found"}
            </span>
            <span className="text-[12px] mt-1">
              {searchQuery
                ? "Try a different search term."
                : activeTab === "reviewed"
                ? "Mark alerts as reviewed to see them here."
                : "No critical or high alerts in the database."}
            </span>
          </div>
        </Card>
      )}

      {/* Alert list */}
      {!isLoading && !isError && alerts.length > 0 && (
        <div className="space-y-4">
          {alerts.map((a) => (
            <AlertCard
              key={a.id}
              article={a}
              reviewed={Boolean(a.reviewed)}
              onMarkReviewed={() => markReviewed(a.id)}
              isPending={isMarkingReviewed && reviewingId === a.id}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {!isError && totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between">
          <button
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0 || isLoading}
            className="flex items-center gap-1 px-3 py-1.5 rounded text-[12px] font-medium bg-muted text-muted-foreground hover:bg-muted/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft size={14} /> Prev
          </button>

          <span className="text-[12px] text-muted-foreground">
            Page <span className="text-foreground font-semibold">{page + 1}</span>
            {" "}of{" "}
            <span className="text-foreground font-semibold">{totalPages.toLocaleString()}</span>
            <span className="ml-2 text-[11px]">({total.toLocaleString()} alerts)</span>
          </span>

          <button
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            disabled={page >= totalPages - 1 || isLoading}
            className="flex items-center gap-1 px-3 py-1.5 rounded text-[12px] font-medium bg-muted text-muted-foreground hover:bg-muted/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      )}
    </AppLayout>
  );
}

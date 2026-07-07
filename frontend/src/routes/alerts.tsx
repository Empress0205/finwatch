import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { AppLayout, Card } from "@/components/finwatch/AppLayout";
import { ChevronRight, ChevronLeft, Calendar, CheckCheck, Loader2, X } from "lucide-react";
import { useAlerts, useAlertsCounts, useDashboardStats, useMarkReviewed, useReviewBacklog } from "@/hooks/useNewsData";
import { useSearchContext } from "@/lib/search-context";
import { type ApiArticle } from "@/lib/api";
import { FilterPill, ThreatCard, type Sev } from "@/components/finwatch/ThreatCard";

export const Route = createFileRoute("/alerts")({
  component: AlertsPage,
  head: () => ({ meta: [{ title: "Alerts - Bank of Tanzania" }] }),
});

type Tab = "pending" | "reviewed" | "all";

const PAGE_SIZE = 10;

const TAB_CONFIG: { key: Tab; label: string }[] = [
  { key: "pending",  label: "Pending Review" },
  { key: "reviewed", label: "Reviewed" },
  { key: "all",      label: "All" },
];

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

function AlertsPage() {
  const { debounced: searchQuery, setResultCount } = useSearchContext();
  const [page, setPage]           = useState(0);
  const [activeTab, setActiveTab] = useState<Tab>("pending");
  const [filterSev, setFilterSev] = useState<Sev | null>(null);
  const [dateRange, setDateRange] = useState<(typeof DATE_RANGES)[number]["label"]>("All Time");

  // Derive the reviewed filter value for the API
  const reviewedFilter = activeTab === "pending" ? 0 : activeTab === "reviewed" ? 1 : undefined;
  const selectedRange = DATE_RANGES.find((r) => r.label === dateRange) ?? DATE_RANGES[3];

  // Reset to first page when search, tab, or filters change
  useEffect(() => { setPage(0); }, [searchQuery, activeTab, filterSev, dateRange]);

  const { data, isLoading, isError } = useAlerts(
    PAGE_SIZE, page * PAGE_SIZE, searchQuery, reviewedFilter,
    filterSev ?? undefined, toDateFrom(selectedRange.hours),
  );
  const { data: counts }             = useAlertsCounts();
  const { data: statsData }          = useDashboardStats();
  const { mutate: markReviewed, isPending: isMarkingReviewed, variables: reviewingId } = useMarkReviewed();
  const { mutate: reviewBacklog, isPending: isClearing } = useReviewBacklog();
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearResult, setClearResult] = useState<number | null>(null);

  const BACKLOG_HOURS = 48;
  function handleClearBacklog() {
    reviewBacklog(BACKLOG_HOURS, {
      onSuccess: (res) => {
        setConfirmClear(false);
        setClearResult(res.marked_reviewed);
        setTimeout(() => setClearResult(null), 6000);
      },
    });
  }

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
      <div className="flex flex-wrap items-center gap-2 mb-3">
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

        {activeTab === "pending" && (counts?.pending ?? 0) > 0 && (
          <button
            onClick={() => setConfirmClear(true)}
            disabled={isClearing}
            className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium border border-border bg-card text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors disabled:opacity-50"
            title="Mark alerts older than 48 hours as reviewed"
          >
            {isClearing ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCheck className="size-3.5" />}
            Clear backlog · older than 48h
          </button>
        )}
      </div>

      {clearResult !== null && (
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-[#22c55e]/30 bg-[#22c55e]/10 px-3 py-2 text-[12px] text-[#16a34a]">
          <CheckCheck className="size-4 shrink-0" />
          Marked {clearResult.toLocaleString()} older {clearResult === 1 ? "alert" : "alerts"} as reviewed. The last 48 hours stay in your queue.
        </div>
      )}

      {/* Severity filter */}
      <div className="flex flex-wrap gap-2 mb-3">
        <FilterPill label="All Severity" active={filterSev === null} onClick={() => setFilterSev(null)} />
        <FilterPill label="Critical" active={filterSev === "critical"} color="#ef4444" onClick={() => setFilterSev(filterSev === "critical" ? null : "critical")} />
        <FilterPill label="High" active={filterSev === "high"} color="#f97316" onClick={() => setFilterSev(filterSev === "high" ? null : "high")} />
      </div>

      {/* Date range */}
      <div className="mb-5 flex items-center gap-2">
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
                : filterSev || dateRange !== "All Time"
                ? "Try a wider date range or different severity filter."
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
          {alerts.map((a, idx) => (
            <ThreatCard
              key={a.id}
              article={a}
              index={page * PAGE_SIZE + idx + 1}
              labelPrefix="Alert"
              showChannel={false}
              onMarkReviewed={() => markReviewed(a.id)}
              isMarkReviewedPending={isMarkingReviewed && reviewingId === a.id}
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

      {/* Confirm: clear backlog */}
      {confirmClear && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => !isClearing && setConfirmClear(false)} />
          <div className="relative w-full max-w-md rounded-xl border border-border bg-card shadow-xl">
            <div className="flex items-start justify-between p-5 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="grid size-9 place-items-center rounded-full bg-[#c9a227]/15">
                  <CheckCheck className="size-4.5 text-[#c9a227]" />
                </div>
                <h3 className="text-[15px] font-semibold text-foreground">Clear the alert backlog?</h3>
              </div>
              <button onClick={() => !isClearing && setConfirmClear(false)} className="text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            </div>
            <div className="px-5 pb-5">
              <p className="text-[13px] text-muted-foreground leading-relaxed">
                This marks every pending alert <span className="font-semibold text-foreground">older than 48 hours</span> as reviewed.
                Alerts from the last 48 hours stay in your queue.
              </p>
              <p className="mt-2 text-[12px] text-muted-foreground/80">
                Nothing is deleted — “reviewed” just means acknowledged, and you can still find them under the Reviewed tab.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  onClick={() => setConfirmClear(false)}
                  disabled={isClearing}
                  className="px-3.5 py-2 rounded-lg text-[12px] font-medium bg-muted text-muted-foreground hover:bg-muted/80 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleClearBacklog}
                  disabled={isClearing}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12px] font-semibold bg-[#c9a227] text-black hover:bg-[#c9a227]/90 disabled:opacity-50"
                >
                  {isClearing ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCheck className="size-3.5" />}
                  Mark older than 48h reviewed
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

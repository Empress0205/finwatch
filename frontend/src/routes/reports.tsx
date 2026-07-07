import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  FileText, Download, Eye, RefreshCw, X,
  AlertTriangle, ChevronLeft, ChevronRight, Globe, MapPin,
} from "lucide-react";
import { AppLayout, Card } from "@/components/finwatch/AppLayout";
import { useReports, useReport, useTriggerReport } from "@/hooks/useNewsData";
import { api, type ReportSummary, type ReportScope, type ReportPeriodType } from "@/lib/api";

export const Route = createFileRoute("/reports")({
  component: ReportsPage,
  head: () => ({ meta: [{ title: "Reports - Bank of Tanzania" }] }),
});

const LIMIT = 10;

// ─── Scope config ─────────────────────────────────────────────────────────────

const SCOPES: { key: ReportScope; label: string; description: string }[] = [
  {
    key:         "tanzania",
    label:       "Tanzania",
    description: "Purely national — strongly Tanzania-focused articles only",
  },
  {
    key:         "east_africa",
    label:       "East Africa",
    description: "Tanzania, Kenya, Uganda, Rwanda, EAC",
  },
  {
    key:         "africa",
    label:       "Africa",
    description: "All African articles, AU, AfDB, SADC, ECOWAS",
  },
  {
    key:         "global",
    label:       "Global",
    description: "All monitored intelligence worldwide",
  },
];

// ─── Period config ────────────────────────────────────────────────────────────

const PERIODS: { key: ReportPeriodType; label: string; schedule: string }[] = [
  { key: "daily",   label: "Daily",   schedule: "Auto-generated midnight EAT" },
  { key: "weekly",  label: "Weekly",  schedule: "Auto-generated every Friday midnight EAT" },
  { key: "monthly", label: "Monthly", schedule: "Auto-generated last day of month" },
];

// ─── Severity colours ─────────────────────────────────────────────────────────

const SEVERITY_COLORS: Record<string, string> = {
  critical: "#DC2626",
  high:     "#EA580C",
  medium:   "#D97706",
  low:      "#16A34A",
  info:     "#6B7280",
};

// ─── Preview drawer ───────────────────────────────────────────────────────────

function PreviewDrawer({ reportId, onClose }: { reportId: number; onClose: () => void }) {
  const { data, isLoading } = useReport(reportId);

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/40" onClick={onClose} />
      <div className="w-full max-w-2xl bg-background border-l border-border flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-border shrink-0">
          <span className="text-[13px] font-semibold text-foreground">Report Preview</span>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X size={16} />
          </button>
        </div>

        {isLoading && (
          <div className="flex-1 flex items-center justify-center text-muted-foreground text-[13px]">
            Loading report…
          </div>
        )}

        {data && (
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 text-[13px]">
            <div className="border border-border rounded-lg p-4 bg-muted/30">
              <div className="text-[11px] text-muted-foreground uppercase tracking-widest mb-1">
                Bank of Tanzania · Restricted
              </div>
              <div className="text-[15px] font-bold text-foreground">{data.title}</div>
              <div className="text-[11px] text-muted-foreground mt-1 font-mono">
                Period: {data.date_covered} · Generated: {data.generated_at} EAT ·{" "}
                {data.article_count} articles
              </div>
            </div>

            {data.stats_json && (
              <div>
                <SectionHeader>Risk Alert Dashboard</SectionHeader>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mt-2">
                  {Object.entries(data.stats_json.severity_counts).map(([sev, count]) => (
                    <div key={sev} className="rounded-lg border border-border p-2 text-center">
                      <div className="text-[17px] font-bold" style={{ color: SEVERITY_COLORS[sev] }}>
                        {count}
                      </div>
                      <div className="text-[10px] text-muted-foreground capitalize">{sev}</div>
                    </div>
                  ))}
                </div>
                {data.stats_json.top_categories.length > 0 && (
                  <div className="mt-2 flex gap-2 flex-wrap">
                    {data.stats_json.top_categories.map((c) => (
                      <span key={c.name} className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-medium">
                        {c.name} · {c.count}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {data.stats_json?.top_alerts && data.stats_json.top_alerts.length > 0 && (
              <div>
                <SectionHeader>Critical &amp; High Alerts</SectionHeader>
                <div className="mt-2 space-y-3">
                  {data.stats_json.top_alerts.map((alert, i) => (
                    <div key={i} className="border border-border rounded-lg p-3 space-y-1">
                      <div className="flex items-start gap-2">
                        <span
                          className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0"
                          style={{
                            color: SEVERITY_COLORS[alert.severity_level] ?? "#6B7280",
                            backgroundColor: (SEVERITY_COLORS[alert.severity_level] ?? "#6B7280") + "18",
                          }}
                        >
                          {alert.severity_level}
                        </span>
                        <span className="text-[12px] font-medium text-foreground leading-snug">
                          {alert.title}
                        </span>
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {alert.risk_category}
                        {alert.transmission_channel ? ` · ${alert.transmission_channel}` : ""}
                        {" · "}TZ {alert.tanzania_relevance}%
                        {alert.source ? ` · ${alert.source}` : ""}
                      </div>
                      {alert.summary && (
                        <p className="text-[11px] text-muted-foreground leading-relaxed">{alert.summary}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <SectionHeader>Executive Summary</SectionHeader>
              <p className="mt-2 text-muted-foreground leading-relaxed">{data.executive_summary}</p>
            </div>

            <div>
              <SectionHeader>Recommendations for BoT Leadership</SectionHeader>
              <div className="mt-2 space-y-1.5">
                {data.recommendations.split("\n").filter(Boolean).map((line, i) => (
                  <p key={i} className="text-muted-foreground leading-relaxed">{line}</p>
                ))}
              </div>
            </div>

            <div>
              <SectionHeader>Short-Term Predictions &amp; Outlook (7–30 days)</SectionHeader>
              <div className="mt-2 space-y-1.5">
                {data.predictions.split("\n").filter(Boolean).map((line, i) => (
                  <p key={i} className="text-muted-foreground leading-relaxed">{line}</p>
                ))}
              </div>
            </div>

            {data.stats_json?.sources?.length ? (
              <div>
                <SectionHeader>Data Sources</SectionHeader>
                <p className="mt-1 text-muted-foreground text-[12px]">
                  {data.stats_json.sources.join(" · ")}
                </p>
                <p className="mt-1 text-muted-foreground text-[12px]">
                  Average confidence score: {data.stats_json.avg_confidence}%
                </p>
              </div>
            ) : null}

            <div className="flex gap-2 pt-2 border-t border-border">
              {data.pdf_path && (
                <a
                  href={api.reportPdfUrl(data.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-[12px] font-medium hover:bg-accent"
                >
                  <Download size={13} /> PDF
                </a>
              )}
              {data.docx_path && (
                <a
                  href={api.reportDocxUrl(data.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-[12px] font-medium hover:bg-accent"
                >
                  <Download size={13} /> Word
                </a>
              )}
              {!data.pdf_path && !data.docx_path && (
                <span className="text-[12px] text-muted-foreground">Files not available for this report.</span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SectionHeader({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[11px] font-semibold uppercase tracking-widest text-primary border-b border-border pb-1">
      {children}
    </div>
  );
}

// ─── Report row ───────────────────────────────────────────────────────────────

function ReportRow({ report, onPreview }: { report: ReportSummary; onPreview: () => void }) {
  return (
    <div className="flex items-center gap-4 p-4">
      <div className="size-10 rounded-2xl bg-muted flex items-center justify-center shrink-0">
        <FileText className="size-5 text-muted-foreground" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[13px] font-medium text-foreground truncate">{report.title}</div>
        <div className="text-[11px] text-muted-foreground mt-0.5 font-mono">
          {report.date_covered} · {report.article_count} articles · Generated {report.generated_at} EAT
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {report.pdf_path && (
          <a
            href={api.reportPdfUrl(report.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-border hover:bg-accent"
          >
            <Download size={11} /> PDF
          </a>
        )}
        {report.docx_path && (
          <a
            href={api.reportDocxUrl(report.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-border hover:bg-accent"
          >
            <Download size={11} /> Word
          </a>
        )}
        <button
          onClick={onPreview}
          className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
        >
          <Eye size={11} /> Preview
        </button>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function ReportsPage() {
  const [scope, setScope]           = useState<ReportScope | null>(null);
  const [periodType, setPeriodType] = useState<ReportPeriodType>("daily");
  const [previewId, setPreviewId]   = useState<number | null>(null);
  const [offset, setOffset]         = useState(0);
  const [showBanner, setShowBanner] = useState(false);
  const [polling, setPolling]       = useState(false);

  const qc = useQueryClient();
  const { data, isLoading, isError } = useReports(LIMIT, offset, scope, periodType);
  const trigger = useTriggerReport();

  const total   = data?.total ?? 0;
  const reports = data?.reports ?? [];
  const hasPrev = offset > 0;
  const hasNext = offset + LIMIT < total;

  // Reset offset when scope/period changes
  useEffect(() => { setOffset(0); }, [scope, periodType]);

  // Auto-dismiss success banner after 5 seconds
  useEffect(() => {
    if (!showBanner) return;
    const t = setTimeout(() => setShowBanner(false), 5_000);
    return () => clearTimeout(t);
  }, [showBanner]);

  // Poll every 10s for up to 2 minutes after Generate Now
  useEffect(() => {
    if (!polling) return;
    let ticks = 0;
    const id = setInterval(() => {
      ticks += 1;
      qc.invalidateQueries({ queryKey: ["reports"] });
      if (ticks >= 12) {
        clearInterval(id);
        setPolling(false);
      }
    }, 10_000);
    return () => clearInterval(id);
  }, [polling, qc]);

  const handleGenerate = () => {
    if (!scope) return;
    trigger.mutate({ scope, periodType }, {
      onSuccess: () => {
        setShowBanner(true);
        setPolling(true);
      },
    });
  };

  const activePeriod = PERIODS.find((p) => p.key === periodType)!;
  const activeScope  = SCOPES.find((s)  => s.key  === scope);

  return (
    <AppLayout
      title="Report Generation"
      subtitle="Auto-generated financial stability reports and intelligence briefings"
    >
      {/* ── Step 1: Scope selector ── */}
      <div className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-2">
        Step 1 — Select a scope
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        {SCOPES.map((s) => (
          <button
            key={s.key}
            onClick={() => setScope(s.key)}
            className={[
              "rounded-xl border p-4 text-left transition-all",
              scope === s.key
                ? "border-primary bg-primary/5 shadow-sm"
                : "border-border hover:border-primary/40 hover:bg-muted/40",
            ].join(" ")}
          >
            <div className="flex items-center gap-2 mb-1">
              {s.key === "global" ? (
                <Globe size={15} className={scope === s.key ? "text-primary" : "text-muted-foreground"} />
              ) : (
                <MapPin size={15} className={scope === s.key ? "text-primary" : "text-muted-foreground"} />
              )}
              <span className={`text-[13px] font-semibold ${scope === s.key ? "text-primary" : "text-foreground"}`}>
                {s.label}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-snug">{s.description}</p>
          </button>
        ))}
      </div>

      {/* ── Step 2: Period selector — only after scope is chosen ── */}
      {scope === null ? (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl border border-dashed border-border text-[12px] text-muted-foreground mb-5">
          <MapPin size={13} className="shrink-0 opacity-50" />
          Select a scope above to choose a report period.
        </div>
      ) : (
        <>
          <div className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-2">
            Step 2 — Select a period
          </div>
          <div className="grid grid-cols-3 gap-3 mb-5">
            {PERIODS.map((p) => (
              <button
                key={p.key}
                onClick={() => setPeriodType(p.key)}
                className={[
                  "rounded-xl border p-3 text-left transition-all",
                  periodType === p.key
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/40 hover:bg-muted/40",
                ].join(" ")}
              >
                <div className={`text-[13px] font-semibold mb-0.5 ${periodType === p.key ? "text-primary" : "text-foreground"}`}>
                  {p.label}
                </div>
                <div className="text-[10px] text-muted-foreground">{p.schedule}</div>
              </button>
            ))}
          </div>

          {/* ── Toolbar ── */}
          <div className="flex items-center justify-between mb-4">
            <div className="text-[12px] text-muted-foreground">
              {isLoading
                ? "Loading…"
                : `${total} ${periodType} report${total !== 1 ? "s" : ""} — ${activeScope?.label}`}
              {polling && (
                <span className="ml-2 text-primary animate-pulse">· Checking for new report…</span>
              )}
            </div>
            <button
              onClick={handleGenerate}
              disabled={trigger.isPending}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RefreshCw size={12} className={trigger.isPending ? "animate-spin" : ""} />
              {trigger.isPending ? "Generating…" : `Generate ${activePeriod.label} Now`}
            </button>
          </div>

          {showBanner && (
            <div className="mb-3 flex items-center justify-between px-3 py-2 rounded-lg bg-green-500/10 border border-green-500/20 text-[12px] text-green-600">
              <span>
                {activePeriod.label} report for <strong>{activeScope?.label}</strong> started.
                It will appear here once complete (may take 1–2 minutes).
              </span>
              <button onClick={() => setShowBanner(false)} className="ml-3 opacity-60 hover:opacity-100">
                <X size={13} />
              </button>
            </div>
          )}

          {isError && (
            <div className="mb-3 flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[12px] text-amber-600">
              <AlertTriangle size={13} />
              API offline — connect the backend to see reports.
            </div>
          )}

          {isLoading && (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-20 rounded-lg bg-muted animate-pulse" />
              ))}
            </div>
          )}

          {!isLoading && reports.length === 0 && !isError && (
            <Card>
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <FileText size={32} className="mb-3 opacity-30" />
                <span className="text-[14px] font-medium">No {periodType} reports for {activeScope?.label} yet</span>
                <span className="text-[12px] mt-1 text-center max-w-xs">
                  {activePeriod.schedule}. Click "Generate {activePeriod.label} Now" to create one immediately.
                </span>
              </div>
            </Card>
          )}

          {!isLoading && reports.length > 0 && (
            <Card>
              {reports.map((r, i) => (
                <div key={r.id} className={i > 0 ? "border-t border-border" : ""}>
                  <ReportRow report={r} onPreview={() => setPreviewId(r.id)} />
                </div>
              ))}
            </Card>
          )}

          {/* ── Pagination ── */}
          {total > LIMIT && (
            <div className="flex items-center justify-between mt-4 text-[12px] text-muted-foreground">
              <span>Showing {offset + 1}–{Math.min(offset + LIMIT, total)} of {total}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setOffset(Math.max(0, offset - LIMIT))}
                  disabled={!hasPrev}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={13} /> Prev
                </button>
                <button
                  onClick={() => setOffset(offset + LIMIT)}
                  disabled={!hasNext}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Next <ChevronRight size={13} />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {previewId !== null && (
        <PreviewDrawer reportId={previewId} onClose={() => setPreviewId(null)} />
      )}
    </AppLayout>
  );
}

import { MapPin, ExternalLink, Check, Loader2 } from "lucide-react";
import { type ApiArticle, relativeTime, formatPubDate } from "@/lib/api";
import { useArticle } from "@/hooks/useNewsData";

export const SEV_ORDER = ["critical", "high", "medium", "low", "info"] as const;
export type Sev = (typeof SEV_ORDER)[number];

export const SEV_COLOR: Record<string, string> = {
  critical: "#ef4444",
  high:     "#f97316",
  medium:   "#eab308",
  low:      "#6366f1",
  info:     "#6b7280",
};

export const SEV_LABEL: Record<string, string> = {
  critical: "Critical",
  high:     "High",
  medium:   "Medium",
  low:      "Low",
  info:     "Info",
};

export function FilterPill({
  label, active, color, onClick,
}: {
  label: string;
  active: boolean;
  color?: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-wider rounded-xl border transition-all"
      style={
        active
          ? { background: color ? `${color}20` : "var(--color-muted)", borderColor: color ?? "var(--color-border)", color: color ?? "var(--color-foreground)" }
          : { background: "transparent", borderColor: "var(--color-border)", color: "var(--color-muted-foreground)" }
      }
    >
      {label}
    </button>
  );
}

export function ThreatCard({
  article: listArticle,
  index,
  labelPrefix,
  showChannel,
  onMarkReviewed,
  isMarkReviewedPending,
}: {
  article: ApiArticle;
  index: number;
  labelPrefix: string;
  showChannel: boolean;
  onMarkReviewed: () => void;
  isMarkReviewedPending: boolean;
}) {
  // Compact list responses omit summary/key_insights/economic_impact;
  // fetch them for the cards actually on screen. List fields are spread
  // last so fresher values (e.g. reviewed) always win over the cached detail.
  const needsDetail = listArticle.summary === undefined;
  const { data: detail, isLoading: detailLoading } = useArticle(needsDetail ? listArticle.id : 0);
  const article = needsDetail && detail ? { ...detail, ...listArticle } : listArticle;

  const c = SEV_COLOR[article.severity_level] ?? "#6b7280";

  return (
    <div className="bg-card border rounded-3xl overflow-hidden" style={{ borderColor: `${c}30` }}>
      <div className="p-5">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-4">
          <div>
            {/* Meta row */}
            <div className="flex items-center gap-2.5 mb-3">
              <MapPin className="size-3.5 shrink-0" style={{ color: c }} />
              <span
                className="text-[9.5px] font-mono font-bold tracking-[0.18em] uppercase"
                style={{ color: c }}
              >
                {labelPrefix} #{index}
              </span>
              <span className="text-[9.5px] font-mono text-muted-foreground/40">
                {article.source}
              </span>
            </div>

            {/* Title + source link */}
            <div className="flex items-start gap-2 mb-2">
              <div className="text-[15px] font-bold text-foreground leading-snug break-words flex-1">
                {article.title}
              </div>
              {article.link && (
                <a
                  href={article.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 mt-0.5 p-1.5 rounded-lg border border-border hover:bg-muted/40 transition-colors"
                  title="Open original article"
                >
                  <ExternalLink className="size-3.5 text-muted-foreground" />
                </a>
              )}
            </div>

            {showChannel && article.transmission_channel && (
              <div className="text-[10px] font-mono text-muted-foreground mb-2 break-words">
                CHANNEL: {article.transmission_channel}
              </div>
            )}

            {article.extraction_failed ? (
              <div className="text-[11px] font-mono uppercase tracking-wider text-amber-500/70 italic">
                Content could not be scraped from this source — this outlet
                may require a paid scraping API to read
              </div>
            ) : article.summary === null ? (
              <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground/50 italic">
                Not yet analyzed — queued for AI review
              </div>
            ) : article.summary ? (
              <div className="text-[12px] text-muted-foreground leading-relaxed break-words">
                {article.summary}
              </div>
            ) : detailLoading ? (
              <div className="space-y-1.5">
                <div className="h-3 rounded bg-muted/50 animate-pulse w-full" />
                <div className="h-3 rounded bg-muted/50 animate-pulse w-3/4" />
              </div>
            ) : null}

            {article.economic_impact && (
              <div className="mt-2 text-[11px] text-muted-foreground leading-relaxed break-words">
                <span className="font-mono font-bold uppercase tracking-wider text-[9.5px]" style={{ color: c }}>
                  Economic Impact:{" "}
                </span>
                {article.economic_impact}
              </div>
            )}

            {article.key_insights && article.key_insights.length > 0 && (
              <ul className="mt-2 space-y-1">
                {article.key_insights.map((insight, i) => (
                  <li key={i} className="text-[11px] text-muted-foreground leading-relaxed flex gap-1.5">
                    <span style={{ color: c }}>•</span>
                    <span className="break-words">{insight}</span>
                  </li>
                ))}
              </ul>
            )}

            {/* Tags row */}
            <div className="mt-3 flex flex-wrap gap-2">
              {article.risk_category && (
                <span
                  className="px-2 py-0.5 text-[9px] font-mono font-medium uppercase tracking-wider border rounded-lg"
                  style={{ borderColor: `${c}30`, color: "#a1a1aa" }}
                >
                  {article.risk_category}
                </span>
              )}
              {/* Exact date */}
              <span
                className="px-2 py-0.5 text-[9px] font-mono font-medium border rounded-lg"
                style={{ borderColor: `${c}30`, color: "#a1a1aa" }}
              >
                {formatPubDate(article.published_time)}
              </span>
              {/* Relative time */}
              <span
                className="px-2 py-0.5 text-[9px] font-mono font-medium border rounded-lg"
                style={{ borderColor: `${c}30`, color: "#a1a1aa" }}
              >
                {relativeTime(article.published_time)}
              </span>
              <span
                className="px-2 py-0.5 text-[9px] font-mono font-medium uppercase tracking-wider border rounded-lg"
                style={{ borderColor: `${c}30`, color: c }}
              >
                TZ REL {article.tanzania_relevance}
              </span>
              {Boolean(article.used_fallback_classifier) && (
                <span
                  className="px-2 py-0.5 text-[9px] font-mono font-bold uppercase tracking-wider border rounded-lg bg-amber-500/10 border-amber-500/30 text-amber-500"
                  title="The real AI was unavailable when this was processed, so a crude keyword-based backup classified it instead. It will be automatically retried."
                >
                  Quick-classified — needs review
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border px-6 py-4 bg-muted/30 min-w-[120px]">
            <span
              className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold uppercase tracking-widest"
              style={{ background: `${c}20`, color: c }}
            >
              {article.severity_level}
            </span>
            {article.reviewed ? (
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[9px] font-mono font-bold uppercase tracking-wider bg-[#22c55e]/10 text-[#22c55e]">
                <Check className="size-3" /> Reviewed
              </div>
            ) : (
              <button
                onClick={onMarkReviewed}
                disabled={isMarkReviewedPending}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[9px] font-mono font-bold uppercase tracking-wider border border-border hover:bg-muted/50 disabled:opacity-50 transition-colors"
              >
                {isMarkReviewedPending
                  ? <Loader2 className="size-3 animate-spin" />
                  : <Check className="size-3" />}
                Mark Reviewed
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

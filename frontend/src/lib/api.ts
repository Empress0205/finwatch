import { authFetch, getAccessToken, applySession } from "./auth-store";

function getApiBase(): string {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl) return envUrl;
  // SSR (no window) or dev: default to port 8000 on the same host
  if (typeof window !== "undefined") {
    return `${window.location.protocol}//${window.location.hostname}/api`;
  }
  return "http://localhost:8000";
}

const API_BASE = getApiBase();

export interface ApiArticle {
  id: number;
  title: string;
  link: string;
  source: string;
  published_time: string;
  collected_time: string;
  // null = not yet processed by the AI pipeline; absent = compact list
  // response (fetch the article by id to get it)
  summary?: string | null;
  severity_level: "critical" | "high" | "medium" | "low" | "info";
  risk_category: string;
  confidence_score: number;
  tags: string[];
  tanzania_relevance: number;
  africa_relevance: number;
  transmission_channel: string;
  content?: string;
  reviewed?: boolean | number;
  sentiment?: "positive" | "neutral" | "negative";
  key_insights?: string[];
  economic_impact?: string;
  extraction_failed?: boolean | number;
  used_fallback_classifier?: boolean | number;
}

export type ReportScope      = "tanzania" | "east_africa" | "africa" | "global";
export type ReportPeriodType = "daily" | "weekly" | "monthly";

export interface ArticlesResponse {
  articles: ApiArticle[];
  total: number;
  limit: number;
  offset: number;
}

export interface AlertsResponse {
  alerts: ApiArticle[];
  total: number;
  limit: number;
  offset: number;
}

export interface RiskScore {
  name: string;
  article_count: number;
  avg_confidence: number;
  high_risk_count: number;
  score: number;
  delta: number | null;
  prev_score: number | null;
}

export interface RiskScoresResponse {
  risk_scores: RiskScore[];
}

export interface DashboardStats {
  total_articles: number;
  critical_count: number;
  high_risk_count: number;
  last_24h_count: number;
  summarized_count: number;
  top_risk_category: string;
  risk_trend: Array<{
    month: string;
    critical: number;
    high: number;
    medium: number;
    low: number;
    total: number;
  }>;
  sentiment_trend: Array<{
    month: string;
    positive: number;
    neutral: number;
    negative: number;
  }>;
  composite_score: number;
  composite_level: "NORMAL" | "ELEVATED" | "HIGH" | "CRITICAL";
  affected_categories: number;
}

export interface LiveNewsResponse {
  items: ApiArticle[];
}

export interface ReportSummary {
  id: number;
  title: string;
  report_type: ReportPeriodType;
  report_scope: ReportScope;
  date_covered: string;
  generated_at: string;
  article_count: number;
  pdf_path: string | null;
  docx_path: string | null;
}

export interface ReportDetail extends ReportSummary {
  executive_summary: string;
  recommendations: string;
  predictions: string;
  stats_json: {
    total: number;
    severity_counts: Record<string, number>;
    category_counts: Record<string, number>;
    top_categories: { name: string; count: number }[];
    avg_confidence: number;
    sources: string[];
    top_alerts?: Array<{
      title: string;
      severity_level: string;
      risk_category: string;
      source: string;
      summary: string;
      tanzania_relevance: number;
      transmission_channel: string;
    }>;
  } | null;
  pdf_path: string | null;
  docx_path: string | null;
}

export interface ReportsResponse {
  reports: ReportSummary[];
  total: number;
}

export interface AlertsCounts {
  pending: number;
  reviewed: number;
  all: number;
}

export interface FeedConfig {
  id: number;
  url: string;
  label: string;
  group: string;
  enabled: boolean;
  last_success_at: string | null;
  last_error: string | null;
  last_error_at: string | null;
  is_custom: boolean;
}

export interface FeedsResponse {
  feeds: FeedConfig[];
}

export interface SourceScore {
  source: string;
  articles: number;
  attempted: number;
  scrape_success_pct: number | null;
  high_critical: number;
  verdict: "subscription_candidate" | "headlines_only" | "pending" | "ok";
}

export interface SourceScorecard {
  days: number;
  sources: SourceScore[];
}

export interface ArticlesParams {
  severity?: string;
  category?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
  limit?: number;
  offset?: number;
  tanzania_relevance_min?: number;
  published_after?: string;
  // "compact" omits summary/key_insights/economic_impact from each article
  fields?: "compact";
  // "review_queue" = unreviewed first, newest first within each group
  sort?: "review_queue";
}

export interface ArticleStatsParams {
  tanzania_relevance_min?: number;
  date_from?: string;
  search?: string;
}

export interface RiskHistoryWeek {
  week_start: string;
  week_end: string;
  score: number;
  level: "NORMAL" | "ELEVATED" | "HIGH" | "CRITICAL";
  article_count: number;
  elevated_categories: number;
  top_category: string | null;
  partial: boolean;      // current, unfinished week
  low_coverage: boolean; // too few articles collected to trust the score
}

export interface RiskHistoryResponse {
  weeks: RiskHistoryWeek[];
  low_coverage_threshold: number;
}

export interface AffectedSectorArticle {
  id: number;
  title: string;
  severity_level: "critical" | "high";
  published_time: string;
  source: string;
  link: string;
}

export interface AffectedSector {
  category: string;
  critical_count: number;
  high_count: number;
  article_count: number;
  worst_severity: "critical" | "high";
  articles: AffectedSectorArticle[];
}

export interface AffectedSectorsResponse {
  days: number;
  sectors: AffectedSector[];
}

export interface ArticleStats {
  total: number;
  unique_sources: number;
  this_week: number;
  last_week: number;
  severity_counts: Record<string, number>;
  top_risk_category: string | null;
  channels: { channel: string; count: number; top_severity: string }[];
  daily_counts: { date: string; count: number }[];
}

/* ── Sentiment aggregates ──────────────────────────────────────
   The API returns RAW COUNTS only. Net balance, shares and the
   minimum-sample rule are applied on the client, so the methodology
   stays in one visible place (see routes/sentiment.tsx).
   ───────────────────────────────────────────────────────────── */

export interface SentimentTally {
  positive: number;
  neutral: number;
  negative: number;
  n: number;
}

export type SentimentWeek = SentimentTally & { week: string };

export interface SentimentSummary {
  window: { days: number; since: string; scope: string; exclude_fallback: boolean };
  headline: { current: SentimentTally; previous: SentimentTally };
  weekly: SentimentWeek[];
  sectors: Array<{ category: string; total: SentimentTally; weeks: SentimentWeek[] }>;
  sources: Array<SentimentTally & { source: string }>;
  geography: Array<SentimentTally & { bucket: string }>;
  quality: {
    in_scope: number;
    distinct_sources: number;
    headline_only: number;
    window_total: number;
    fallback_total: number;
  };
}

export interface SentimentDriver {
  id: number;
  title: string;
  link: string;
  source: string;
  published_time: string;
  risk_category: string;
  severity_level: string;
  tanzania_relevance: number;
}

export interface SentimentDrivers {
  days: number;
  scope: string;
  negative: SentimentDriver[];
  positive: SentimentDriver[];
}

export interface SentimentParams {
  days?: number;
  scope?: "tz" | "africa" | "all";
  // sent as "true"/"false" — FastAPI parses either into a bool
  exclude_fallback?: string;
  limit?: number;
}

async function get<T>(path: string, params?: Record<string, string | number>): Promise<T> {
  const url = new URL(`${API_BASE}${path}`);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") {
        url.searchParams.set(k, String(v));
      }
    });
  }
  const res = await authFetch(url.toString());
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${path}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => get<{ status: string }>("/health"),

  getArticles: (params?: ArticlesParams) =>
    get<ArticlesResponse>("/articles", params as Record<string, string | number>),

  getArticle: (id: number) =>
    get<ApiArticle>(`/articles/${id}`),

  getArticleStats: (params?: ArticleStatsParams) =>
    get<ArticleStats>("/articles/stats", params as Record<string, string | number>),

  getSentimentSummary: (params?: SentimentParams) =>
    get<SentimentSummary>("/sentiment/summary", params as Record<string, string | number>),

  getSentimentDrivers: (params?: SentimentParams) =>
    get<SentimentDrivers>("/sentiment/drivers", params as Record<string, string | number>),

  getAlerts: (limit = 20, offset = 0, search = "", reviewed?: number, severity?: string, dateFrom?: string) =>
    get<AlertsResponse>("/alerts", {
      limit,
      offset,
      ...(search ? { search } : {}),
      ...(reviewed !== undefined ? { reviewed } : {}),
      ...(severity ? { severity } : {}),
      ...(dateFrom ? { date_from: dateFrom } : {}),
    }),

  getAlertsCounts: () =>
    get<AlertsCounts>("/alerts/counts"),

  getRiskScores: () =>
    get<RiskScoresResponse>("/risk-scores"),

  getRiskHistory: (weeks = 12) =>
    get<RiskHistoryResponse>("/risk-history", { weeks }),

  getAffectedSectors: (days = 7) =>
    get<AffectedSectorsResponse>("/affected-sectors", { days }),

  getDashboardStats: () =>
    get<DashboardStats>("/dashboard/stats"),

  getLiveNews: (limit = 10) =>
    get<LiveNewsResponse>("/news/live", { limit }),

  getReports: (limit = 20, offset = 0, scope?: ReportScope, periodType?: ReportPeriodType) =>
    get<ReportsResponse>("/reports", {
      limit,
      offset,
      ...(scope      ? { scope }            : {}),
      ...(periodType ? { period_type: periodType } : {}),
    }),

  getReport: (id: number) =>
    get<ReportDetail>(`/reports/${id}`),

  markReviewed: (id: number) =>
    authFetch(`${API_BASE}/alerts/${id}/review`, { method: "PATCH" }).then((r) => {
      if (!r.ok) throw new Error(`PATCH /alerts/${id}/review failed`);
      return r.json();
    }),

  reviewBacklog: (hours = 48) =>
    authFetch(`${API_BASE}/alerts/review-backlog`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hours }),
    }).then((r) => {
      if (!r.ok) throw new Error("POST /alerts/review-backlog failed");
      return r.json() as Promise<{ marked_reviewed: number; kept_recent_hours: number }>;
    }),

  triggerReport: (scope: ReportScope = "east_africa", periodType: ReportPeriodType = "daily") =>
    authFetch(`${API_BASE}/reports/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope, period_type: periodType }),
    }).then((r) => r.json()),

  // File downloads open via plain browser navigation, so the token rides as a
  // query param (the backend accepts header or ?token= for these two routes).
  reportPdfUrl:  (id: number) => `${API_BASE}/reports/${id}/pdf?token=${getAccessToken() ?? ""}`,
  reportDocxUrl: (id: number) => `${API_BASE}/reports/${id}/docx?token=${getAccessToken() ?? ""}`,

  getFeeds: () => get<FeedsResponse>("/feeds"),

  getSourceScorecard: (days = 90) =>
    get<SourceScorecard>("/feeds/scorecard", { days }),

  toggleFeed: (id: number) =>
    authFetch(`${API_BASE}/feeds/${id}/toggle`, { method: "PATCH" }).then((r) => {
      if (!r.ok) throw new Error(`PATCH /feeds/${id}/toggle failed`);
      return r.json() as Promise<FeedConfig>;
    }),

  addFeed: (url: string, label: string, group: string) =>
    authFetch(`${API_BASE}/feeds`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, label, group }),
    }).then(async (r) => {
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        throw new Error(d.detail || "Could not add source");
      }
      return r.json() as Promise<FeedConfig>;
    }),

  deleteFeed: (id: number) =>
    authFetch(`${API_BASE}/feeds/${id}`, { method: "DELETE" }).then((r) => {
      if (!r.ok) throw new Error(`DELETE /feeds/${id} failed`);
      return r.json();
    }),

  changePassword: (current_password: string, new_password: string) =>
    authFetch(`${API_BASE}/auth/change-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ current_password, new_password }),
    }).then(async (r) => {
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        throw new Error(d.detail || "Password change failed");
      }
      const data = await r.json();
      applySession(data.access_token, data.refresh_token, data.user);
      return data;
    }),

  // ── Admin: user access management ──────────────────────────────────────────
  getUsers: () => get<{ users: AuthUserRow[] }>("/auth/users"),

  createUser: async (username: string, password: string, role: string) => {
    const r = await authFetch(`${API_BASE}/auth/users`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, role }),
    });
    if (!r.ok) {
      let detail = "Could not create the user.";
      try { const j = await r.json(); if (j?.detail) detail = j.detail; } catch { /* ignore */ }
      throw new Error(detail);
    }
    return r.json() as Promise<{ ok: boolean; user: AuthUserRow }>;
  },

  revokeUser: (id: number) =>
    authFetch(`${API_BASE}/auth/users/${id}/revoke`, { method: "POST" }).then((r) => {
      if (!r.ok) throw new Error(`revoke user ${id} failed`);
      return r.json();
    }),

  restoreUser: (id: number) =>
    authFetch(`${API_BASE}/auth/users/${id}/restore`, { method: "POST" }).then((r) => {
      if (!r.ok) throw new Error(`restore user ${id} failed`);
      return r.json();
    }),
};

export interface AuthUserRow {
  id: number;
  username: string;
  role: string;
  disabled: boolean;
  active_sessions: number;
}

/** Format a DB datetime string as a human-readable relative time. */
export function relativeTime(dateStr: string): string {
  if (!dateStr) return "";
  const normalized = dateStr.replace(" ", "T");
  const utc = /Z|[+-]\d{2}:\d{2}$/.test(normalized) ? normalized : normalized + "Z";
  const d = new Date(utc);
  if (isNaN(d.getTime())) return dateStr;
  const diffMs = Date.now() - d.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH}h ago`;
  const diffD = Math.floor(diffH / 24);
  return `${diffD}d ago`;
}

/** Format a DB datetime string as an exact human-readable date. */
export function formatPubDate(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr.replace(" ", "T"));
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** Map severity_level to the border color CSS variable name. */
export const SEVERITY_BORDER: Record<string, string> = {
  critical: "var(--color-risk-critical)",
  high: "var(--color-risk-high)",
  medium: "var(--color-risk-medium)",
  low: "var(--color-risk-low)",
  info: "var(--color-risk-info, #6b7280)",
};

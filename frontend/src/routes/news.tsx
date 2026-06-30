import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { AppLayout } from "@/components/finwatch/AppLayout";
import { FilterPills } from "@/components/finwatch/FilterPills";
import { NewsCard } from "@/components/finwatch/NewsCard";
import { useArticles } from "@/hooks/useNewsData";
import { useSearchContext } from "@/lib/search-context";
import { type ApiArticle, relativeTime } from "@/lib/api";
import { type NewsArticle } from "@/types/news";
import { colors } from "@/config/colors";
import { newsArticles, filterOptions } from "@/data/news";

export const Route = createFileRoute("/news")({
  component: NewsPage,
  head: () => ({ meta: [{ title: "News Intelligence - Bank of Tanzania" }] }),
});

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

function apiToNewsArticle(a: ApiArticle): NewsArticle {
  const level = a.severity_level ?? "info";
  return {
    level,
    border: colors.risk[level as keyof typeof colors.risk] ?? colors.risk.info,
    badge: a.risk_category ?? "Macro",
    badgeLevel: level,
    title: a.title,
    body: (() => {
      const s = a.summary;
      if (s && !/URL Source:|consent\.google|^Title:/i.test(s)) return s;
      return null;
    })(),
    src: a.source ?? "",
    sourceUrl: a.link,
    time: relativeTime(a.published_time || a.collected_time),
    summaryUrl: a.link,
  };
}

const PAGE_SIZE = 25;

function NewsPage() {
  const { debounced: searchQuery, setResultCount } = useSearchContext();
  const [active, setActive] = useState<string>("All");
  const [dateRange, setDateRange] = useState<(typeof DATE_RANGES)[number]["label"]>("All Time");
  const [page, setPage] = useState(0);

  const selectedRange = DATE_RANGES.find((r) => r.label === dateRange) ?? DATE_RANGES[3];
  const severityParam = active === "All" ? undefined : active.toLowerCase();

  // Reset to first page whenever filters or search query change
  useEffect(() => { setPage(0); }, [active, dateRange, searchQuery]);

  const { data, isLoading, isError } = useArticles({
    severity: severityParam,
    date_from: toDateFrom(selectedRange.hours),
    search: searchQuery || undefined,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  });

  const articles: NewsArticle[] = useMemo(() => {
    if (isError || !data) return newsArticles;
    return data.articles.map(apiToNewsArticle);
  }, [data, isError]);

  const totalCount = data?.total ?? newsArticles.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const usingMock = isError || !data;

  // Report result count to the shared banner in AppLayout
  useEffect(() => {
    if (searchQuery && data) setResultCount(data.total);
  }, [searchQuery, data]);

  return (
    <AppLayout
      title="News Intelligence Feed"
      subtitle="REAL-TIME WIRE MONITORING  ·  GLOBAL & REGIONAL SOURCES  ·  AUTO-CLASSIFIED"
      classified
    >
      {/* Date range selector */}
      <div className="mb-3 flex items-center gap-2">
        <Calendar size={13} className="text-muted-foreground" />
        <span className="text-[11px] text-muted-foreground uppercase tracking-widest">Range:</span>
        <div className="flex gap-1">
          {DATE_RANGES.map((r) => (
            <button
              key={r.label}
              onClick={() => setDateRange(r.label)}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                dateRange === r.label
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        {usingMock && (
          <span className="ml-auto text-[10px] text-amber-500 font-medium">
            API offline — showing sample data
          </span>
        )}
      </div>

      <FilterPills
        options={filterOptions}
        active={active}
        onChange={setActive}
        visibleCount={articles.length}
        totalCount={totalCount}
      />

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-lg bg-muted animate-pulse" />
          ))}
        </div>
      )}

      {!isLoading && articles.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <span className="text-[14px] font-medium">No articles match this filter.</span>
          <span className="text-[12px] mt-1">Try a wider date range or different severity level.</span>
        </div>
      )}

      {!isLoading && articles.length > 0 && (
        <div className="space-y-3">
          {articles.map((article) => (
            <NewsCard key={article.title + article.time} article={article} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {!usingMock && totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between">
          <button
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0 || isLoading}
            className="flex items-center gap-1 px-3 py-1.5 rounded text-[12px] font-medium bg-muted text-muted-foreground hover:bg-muted/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft size={14} />
            Prev
          </button>

          <span className="text-[12px] text-muted-foreground">
            Page{" "}
            <span className="text-foreground font-semibold">{page + 1}</span>
            {" "}of{" "}
            <span className="text-foreground font-semibold">{totalPages.toLocaleString()}</span>
            <span className="ml-2 text-[11px]">({totalCount.toLocaleString()} articles)</span>
          </span>

          <button
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            disabled={page >= totalPages - 1 || isLoading}
            className="flex items-center gap-1 px-3 py-1.5 rounded text-[12px] font-medium bg-muted text-muted-foreground hover:bg-muted/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Next
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </AppLayout>
  );
}

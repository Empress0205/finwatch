import { createFileRoute } from "@tanstack/react-router";
import { AppLayout, Card, CardHeader } from "@/components/finwatch/AppLayout";
import { useFeeds, useToggleFeed, useSourceScorecard } from "@/hooks/useNewsData";
import { type FeedConfig, type SourceScore, relativeTime } from "@/lib/api";
import { Rss, Wifi, WifiOff, Loader2 } from "lucide-react";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
  head: () => ({ meta: [{ title: "Settings - Bank of Tanzania" }] }),
});

const GROUP_ORDER = [
  "Tanzania Local",
  "Official Sources",
  "East Africa Regional",
  "Tanzania Monitor",
  "EAC Monitor",
  "EAC Central Banks",
  "Africa Aggregator",
  "Commodities",
  "Global Wire",
  "Multilateral",
  "Financial Media",
  "Other",
];

function FeedHealthDot({ feed }: { feed: FeedConfig }) {
  if (feed.last_error) {
    return (
      <span
        className="shrink-0 size-1.5 rounded-full bg-[#ef4444]"
        title={`Failing: ${feed.last_error} (${relativeTime(feed.last_error_at ?? "")})${
          feed.last_success_at ? ` · last worked ${relativeTime(feed.last_success_at)}` : " · never worked"
        }`}
      />
    );
  }
  if (feed.last_success_at) {
    return (
      <span
        className="shrink-0 size-1.5 rounded-full bg-[#22c55e]"
        title={`Healthy · last fetched ${relativeTime(feed.last_success_at)}`}
      />
    );
  }
  return (
    <span
      className="shrink-0 size-1.5 rounded-full bg-muted-foreground/30"
      title="No fetch recorded yet"
    />
  );
}

function FeedToggleRow({ feed }: { feed: FeedConfig }) {
  const { mutate, isPending } = useToggleFeed();

  return (
    <div className="flex items-center justify-between py-2.5 border-b border-border/40 last:border-0">
      <div className="flex items-center gap-2 min-w-0">
        {feed.enabled
          ? <Wifi size={11} className="shrink-0 text-[#22c55e]" />
          : <WifiOff size={11} className="shrink-0 text-muted-foreground/40" />
        }
        <FeedHealthDot feed={feed} />
        <span className="text-[11.5px] text-foreground truncate">{feed.label}</span>
      </div>

      <button
        onClick={() => mutate(feed.id)}
        disabled={isPending}
        role="switch"
        aria-checked={feed.enabled}
        className={`relative ml-4 w-8 h-4 shrink-0 transition-colors disabled:opacity-50 ${
          feed.enabled ? "bg-primary" : "bg-muted"
        }`}
      >
        {isPending
          ? <Loader2 size={10} className="absolute inset-0 m-auto animate-spin text-white" />
          : <span className={`absolute top-0.5 size-3 bg-white transition-transform ${feed.enabled ? "translate-x-4" : "translate-x-0.5"}`} />
        }
      </button>
    </div>
  );
}

function FeedGroup({ group, feeds }: { group: string; feeds: FeedConfig[] }) {
  const activeCount = feeds.filter((f) => f.enabled).length;
  const failingCount = feeds.filter((f) => f.enabled && f.last_error).length;
  return (
    <div className="mb-5 last:mb-0">
      <div className="flex items-center gap-2 mb-1.5">
        <span className="text-[9.5px] font-mono font-bold text-muted-foreground uppercase tracking-widest">
          {group}
        </span>
        <span className="text-[9px] font-mono text-muted-foreground/50">
          {activeCount}/{feeds.length} active
        </span>
        {failingCount > 0 && (
          <span className="text-[9px] font-mono font-bold text-[#ef4444]">
            {failingCount} failing
          </span>
        )}
      </div>
      <div>
        {feeds.map((f) => <FeedToggleRow key={f.id} feed={f} />)}
      </div>
    </div>
  );
}

const VERDICT_INFO: Record<SourceScore["verdict"], { label: string; color: string }> = {
  subscription_candidate: { label: "Consider subscription", color: "#f97316" },
  headlines_only:         { label: "Headlines only",        color: "#eab308" },
  ok:                     { label: "Full content OK",       color: "#22c55e" },
  pending:                { label: "Awaiting analysis",     color: "#6b7280" },
};

function SourceScorecardPanel() {
  const { data, isLoading } = useSourceScorecard(90);
  const sources = data?.sources ?? [];

  if (isLoading || sources.length === 0) return null;

  return (
    <Card>
      <CardHeader
        title="Source Scorecard"
        subtitle={`LAST ${data?.days ?? 90} DAYS · WHICH SOURCES DELIVER FULL CONTENT, AND WHICH ONLY HEADLINES`}
      />
      <div className="px-5 py-4 overflow-x-auto">
        <table className="w-full text-[11px]">
          <thead>
            <tr className="text-[9px] font-mono font-bold uppercase tracking-widest text-muted-foreground text-left">
              <th className="pb-2 pr-4">Source</th>
              <th className="pb-2 pr-4 text-right">Articles</th>
              <th className="pb-2 pr-4 text-right">Full content</th>
              <th className="pb-2 pr-4 text-right">High / Critical</th>
              <th className="pb-2">Verdict</th>
            </tr>
          </thead>
          <tbody>
            {sources.map((s) => {
              const v = VERDICT_INFO[s.verdict];
              return (
                <tr key={s.source} className="border-t border-border/40">
                  <td className="py-2 pr-4 text-foreground">{s.source}</td>
                  <td className="py-2 pr-4 text-right font-mono tabular-nums text-muted-foreground">
                    {s.articles.toLocaleString()}
                  </td>
                  <td className="py-2 pr-4 text-right font-mono tabular-nums text-muted-foreground">
                    {s.scrape_success_pct === null ? "—" : `${s.scrape_success_pct}%`}
                  </td>
                  <td className="py-2 pr-4 text-right font-mono tabular-nums text-muted-foreground">
                    {s.high_critical}
                  </td>
                  <td className="py-2">
                    <span
                      className="px-2 py-0.5 rounded-lg text-[9px] font-mono font-bold uppercase tracking-wider"
                      style={{ background: `${v.color}18`, color: v.color }}
                    >
                      {v.label}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="px-5 pb-4 text-[10px] text-muted-foreground leading-relaxed">
        “Consider subscription” = the platform collects many severe items from this source but rarely
        gets full text — evidence for budgeting licensed access. Percentages count only articles the
        AI pipeline has already attempted.
      </div>
    </Card>
  );
}

function SettingsPage() {
  const { data, isLoading, isError } = useFeeds();

  const feeds = data?.feeds ?? [];
  const activeCount = feeds.filter((f) => f.enabled).length;
  const failingCount = feeds.filter((f) => f.enabled && f.last_error).length;

  const grouped = GROUP_ORDER.reduce<Record<string, FeedConfig[]>>((acc, g) => {
    const group = feeds.filter((f) => f.group === g);
    if (group.length > 0) acc[g] = group;
    return acc;
  }, {});
  // Never silently hide feeds whose group isn't in GROUP_ORDER
  for (const f of feeds) {
    if (!GROUP_ORDER.includes(f.group)) {
      (grouped[f.group] ??= []).push(f);
    }
  }

  return (
    <AppLayout
      title="System Settings"
      subtitle="DATA SOURCES  ·  FEED CONFIGURATION"
    >
      <div className="space-y-4">
        <Card>
          <CardHeader
            title="News Data Sources"
            subtitle={
              isLoading
                ? "LOADING FEEDS..."
                : isError
                ? "COULD NOT LOAD FEEDS — IS BACKEND RUNNING?"
                : `${activeCount} OF ${feeds.length} FEEDS ACTIVE${failingCount > 0 ? `  ·  ${failingCount} FAILING` : ""}  ·  TOGGLES APPLY ON NEXT INGESTION CYCLE`
            }
          />

          {isLoading && (
            <div className="px-5 py-8 flex items-center gap-2 text-muted-foreground">
              <Loader2 size={14} className="animate-spin" />
              <span className="text-[12px]">Loading feed configuration…</span>
            </div>
          )}

          {isError && (
            <div className="px-5 py-6 flex items-center gap-2 text-amber-500">
              <Rss size={14} />
              <span className="text-[12px]">Backend offline — feed list unavailable</span>
            </div>
          )}

          {!isLoading && !isError && (
            <div className="px-5 py-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-10">
              {Object.entries(grouped).map(([group, groupFeeds]) => (
                <FeedGroup key={group} group={group} feeds={groupFeeds} />
              ))}
            </div>
          )}
        </Card>

        <SourceScorecardPanel />
      </div>
    </AppLayout>
  );
}

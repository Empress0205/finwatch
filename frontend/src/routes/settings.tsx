import { createFileRoute } from "@tanstack/react-router";
import { AppLayout, Card, CardHeader } from "@/components/finwatch/AppLayout";
import { useFeeds, useToggleFeed } from "@/hooks/useNewsData";
import { type FeedConfig } from "@/lib/api";
import { Rss, Wifi, WifiOff, Loader2 } from "lucide-react";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
  head: () => ({ meta: [{ title: "Settings - Bank of Tanzania" }] }),
});

const GROUP_ORDER = [
  "Tanzania Local",
  "East Africa Regional",
  "Tanzania Monitor",
  "EAC Monitor",
  "EAC Central Banks",
  "Global Wire",
  "Multilateral",
  "Financial Media",
  "Other",
];

function FeedToggleRow({ feed }: { feed: FeedConfig }) {
  const { mutate, isPending } = useToggleFeed();

  return (
    <div className="flex items-center justify-between py-2.5 border-b border-border/40 last:border-0">
      <div className="flex items-center gap-2 min-w-0">
        {feed.enabled
          ? <Wifi size={11} className="shrink-0 text-[#22c55e]" />
          : <WifiOff size={11} className="shrink-0 text-muted-foreground/40" />
        }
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
  return (
    <div className="mb-5 last:mb-0">
      <div className="flex items-center gap-2 mb-1.5">
        <span className="text-[9.5px] font-mono font-bold text-muted-foreground uppercase tracking-widest">
          {group}
        </span>
        <span className="text-[9px] font-mono text-muted-foreground/50">
          {activeCount}/{feeds.length} active
        </span>
      </div>
      <div>
        {feeds.map((f) => <FeedToggleRow key={f.id} feed={f} />)}
      </div>
    </div>
  );
}

function SettingsPage() {
  const { data, isLoading, isError } = useFeeds();

  const feeds = data?.feeds ?? [];
  const activeCount = feeds.filter((f) => f.enabled).length;

  const grouped = GROUP_ORDER.reduce<Record<string, FeedConfig[]>>((acc, g) => {
    const group = feeds.filter((f) => f.group === g);
    if (group.length > 0) acc[g] = group;
    return acc;
  }, {});

  return (
    <AppLayout
      title="System Settings"
      subtitle="DATA SOURCES  ·  FEED CONFIGURATION"
    >
      <Card>
        <CardHeader
          title="News Data Sources"
          subtitle={
            isLoading
              ? "LOADING FEEDS..."
              : isError
              ? "COULD NOT LOAD FEEDS — IS BACKEND RUNNING?"
              : `${activeCount} OF ${feeds.length} FEEDS ACTIVE  ·  TOGGLES APPLY ON NEXT INGESTION CYCLE`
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
    </AppLayout>
  );
}

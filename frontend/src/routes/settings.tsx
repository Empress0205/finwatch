import { createFileRoute } from "@tanstack/react-router";
import { AppLayout, Card, CardHeader } from "@/components/finwatch/AppLayout";
import { useState } from "react";
import {
  useFeeds, useToggleFeed, useSourceScorecard, useAddFeed, useDeleteFeed,
  useUsers, useRevokeUser, useRestoreUser, useChangePassword, useCreateUser,
} from "@/hooks/useNewsData";
import { type FeedConfig, type SourceScore, type AuthUserRow, relativeTime } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  Rss, Wifi, WifiOff, Loader2, ShieldCheck, ShieldX, Check, X, KeyRound,
  ChevronRight, Trash2, Plus, Eye, EyeOff, UserPlus,
} from "lucide-react";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
  head: () => ({ meta: [{ title: "Settings - Bank of Tanzania" }] }),
});

const GROUP_ORDER = [
  "Tanzania Local", "Official Sources", "East Africa Regional", "Tanzania Monitor",
  "EAC Monitor", "EAC Central Banks", "Africa Aggregator", "Commodities",
  "Global Wire", "Multilateral", "Financial Media", "Custom", "Other",
];

// ── Reusable confirmation dialog ─────────────────────────────────────────────
function ConfirmDialog({
  open, title, message, confirmLabel, danger, onConfirm, onCancel,
}: {
  open: boolean; title: string; message: string; confirmLabel: string;
  danger?: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-sm bg-card border border-border rounded-3xl shadow-2xl p-6">
        <h2 className="text-sm font-bold text-foreground mb-2">{title}</h2>
        <p className="text-[12px] text-muted-foreground leading-relaxed mb-5">{message}</p>
        <div className="flex gap-2">
          <button onClick={onCancel} className="flex-1 py-2 text-[11px] font-bold uppercase tracking-wider rounded-xl border border-border text-muted-foreground hover:bg-muted/50 transition-colors">
            Cancel
          </button>
          <button onClick={onConfirm} className={`flex-1 py-2 text-[11px] font-bold uppercase tracking-wider rounded-xl text-white transition-colors ${danger ? "bg-[#ef4444] hover:bg-[#ef4444]/90" : "bg-primary text-primary-foreground hover:bg-primary/90"}`}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Data Sources: feed rows, accordion, add form (admin) ─────────────────────
function FeedHealthDot({ feed }: { feed: FeedConfig }) {
  if (feed.last_error) {
    return <span className="shrink-0 size-1.5 rounded-full bg-[#ef4444]"
      title={`Failing: ${feed.last_error} (${relativeTime(feed.last_error_at ?? "")})${feed.last_success_at ? ` · last worked ${relativeTime(feed.last_success_at)}` : " · never worked"}`} />;
  }
  if (feed.last_success_at) {
    return <span className="shrink-0 size-1.5 rounded-full bg-[#22c55e]" title={`Healthy · last fetched ${relativeTime(feed.last_success_at)}`} />;
  }
  return <span className="shrink-0 size-1.5 rounded-full bg-muted-foreground/30" title="No fetch recorded yet" />;
}

function PillToggle({ on, pending, onClick }: { on: boolean; pending: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={pending}
      role="switch"
      aria-checked={on}
      className={`relative w-9 h-5 rounded-full shrink-0 transition-colors disabled:opacity-50 ${on ? "bg-primary" : "bg-muted-foreground/30"}`}
    >
      {pending
        ? <Loader2 size={11} className="absolute inset-0 m-auto animate-spin text-white" />
        : <span className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-sm transition-transform ${on ? "translate-x-4" : "translate-x-0"}`} />}
    </button>
  );
}

function FeedToggleRow({ feed }: { feed: FeedConfig }) {
  const toggle = useToggleFeed();
  const del = useDeleteFeed();
  const [confirmDisable, setConfirmDisable] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleToggle = () => {
    if (feed.enabled) setConfirmDisable(true);  // disabling a live source is sensitive
    else toggle.mutate(feed.id);
  };

  return (
    <div className="flex items-center justify-between py-2.5 border-b border-border/40 last:border-0">
      <div className="flex items-center gap-2 min-w-0">
        {feed.enabled
          ? <Wifi size={11} className="shrink-0 text-[#22c55e]" />
          : <WifiOff size={11} className="shrink-0 text-muted-foreground/40" />}
        <FeedHealthDot feed={feed} />
        <span className="text-[11.5px] text-foreground truncate">{feed.label}</span>
        {feed.is_custom && (
          <span className="shrink-0 text-[7.5px] font-mono font-bold uppercase tracking-wider px-1 py-0.5 rounded bg-primary/10 text-primary">
            Custom
          </span>
        )}
      </div>

      <div className="flex items-center gap-3 shrink-0 ml-4">
        {feed.is_custom && (
          <button
            onClick={() => setConfirmDelete(true)}
            title="Delete this source"
            className="text-muted-foreground/40 hover:text-[#ef4444] transition-colors"
          >
            <Trash2 className="size-3.5" />
          </button>
        )}
        <PillToggle on={feed.enabled} pending={toggle.isPending} onClick={handleToggle} />
      </div>

      <ConfirmDialog
        open={confirmDisable}
        title="Disable this source?"
        message={`"${feed.label}" will stop being collected on the next ingestion cycle. The early-warning system won't see news from it until you re-enable it.`}
        confirmLabel="Disable" danger
        onConfirm={() => { setConfirmDisable(false); toggle.mutate(feed.id); }}
        onCancel={() => setConfirmDisable(false)}
      />
      <ConfirmDialog
        open={confirmDelete}
        title={`Delete "${feed.label}"?`}
        message="This removes the custom source entirely. You can always add it again later."
        confirmLabel="Delete" danger
        onConfirm={() => { setConfirmDelete(false); del.mutate(feed.id); }}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}

function FeedAccordionGroup({ group, feeds }: { group: string; feeds: FeedConfig[] }) {
  const [open, setOpen] = useState(false);
  const activeCount = feeds.filter((f) => f.enabled).length;
  const failingCount = feeds.filter((f) => f.enabled && f.last_error).length;

  return (
    <div className="border border-border rounded-2xl overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-2.5 px-4 py-3 hover:bg-muted/30 transition-colors text-left"
      >
        <ChevronRight className={`size-3.5 text-muted-foreground shrink-0 transition-transform ${open ? "rotate-90" : ""}`} />
        <span className="text-[12px] font-bold text-foreground flex-1">{group}</span>
        {failingCount > 0 && (
          <span className="text-[9px] font-mono font-bold text-[#ef4444]">{failingCount} failing</span>
        )}
        <span className="text-[9px] font-mono text-muted-foreground/60">{activeCount}/{feeds.length} active</span>
      </button>
      {open && (
        <div className="px-4 pb-1 border-t border-border/50">
          {feeds.map((f) => <FeedToggleRow key={f.id} feed={f} />)}
        </div>
      )}
    </div>
  );
}

function AddSourceForm({ groupOptions }: { groupOptions: string[] }) {
  const add = useAddFeed();
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const [group, setGroup] = useState("Custom");
  const [done, setDone] = useState("");

  const canSubmit = url.trim().length > 0 && label.trim().length > 0 && !add.isPending;
  const inputCls = "px-3.5 py-2 bg-muted border border-border rounded-xl text-foreground text-sm outline-none focus:border-primary/70 transition-colors";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setDone("");
    add.mutate(
      { url: url.trim(), label: label.trim(), group },
      { onSuccess: (f) => { setDone(`Added "${f.label}" — it will be collected on the next ingestion cycle.`); setUrl(""); setLabel(""); } },
    );
  }

  return (
    <Card>
      <CardHeader title="Add a Source" subtitle="ADMIN · PASTE AN RSS/ATOM FEED URL — IT'S VALIDATED, THEN COLLECTED NEXT CYCLE" />
      <form onSubmit={submit} className="px-5 py-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px_140px] gap-2">
          <input className={inputCls} placeholder="https://example.com/rss.xml" value={url}
            onChange={(e) => { setUrl(e.target.value); setDone(""); }} />
          <input className={inputCls} placeholder="Source name" value={label}
            onChange={(e) => { setLabel(e.target.value); setDone(""); }} />
          <select className={inputCls} value={group} onChange={(e) => setGroup(e.target.value)}>
            {groupOptions.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
        {add.isError && (
          <div className="text-[11px] text-[#ef4444] font-medium">
            {add.error instanceof Error ? add.error.message : "Could not add source"}
          </div>
        )}
        {done && (
          <div className="flex items-center gap-1.5 text-[11px] text-[#22c55e] font-medium">
            <ShieldCheck className="size-3.5" /> {done}
          </div>
        )}
        <button type="submit" disabled={!canSubmit}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-[11px] font-bold uppercase tracking-wider rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
          {add.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
          Add Source
        </button>
      </form>
    </Card>
  );
}

function DataSourcesPanel() {
  const { data, isLoading, isError } = useFeeds();
  const feeds = data?.feeds ?? [];
  const activeCount = feeds.filter((f) => f.enabled).length;
  const failingCount = feeds.filter((f) => f.enabled && f.last_error).length;

  const grouped: Record<string, FeedConfig[]> = {};
  for (const g of GROUP_ORDER) {
    const inGroup = feeds.filter((f) => f.group === g);
    if (inGroup.length) grouped[g] = inGroup;
  }
  for (const f of feeds) {
    if (!GROUP_ORDER.includes(f.group)) (grouped[f.group] ??= []).push(f);
  }
  const groupOptions = Array.from(new Set([...Object.keys(grouped), "Custom"]));

  return (
    <div className="space-y-4">
      <AddSourceForm groupOptions={groupOptions} />

      <Card>
        <CardHeader
          title="News Data Sources"
          subtitle={
            isLoading ? "LOADING FEEDS..."
            : isError ? "COULD NOT LOAD FEEDS — IS BACKEND RUNNING?"
            : `${activeCount} OF ${feeds.length} ACTIVE${failingCount > 0 ? `  ·  ${failingCount} FAILING` : ""}  ·  CLICK A GROUP TO EXPAND`
          }
        />
        <div className="px-5 py-4 space-y-2.5">
          {isLoading && (
            <div className="flex items-center gap-2 text-muted-foreground py-4">
              <Loader2 size={14} className="animate-spin" />
              <span className="text-[12px]">Loading feed configuration…</span>
            </div>
          )}
          {isError && (
            <div className="flex items-center gap-2 text-amber-500 py-2">
              <Rss size={14} /><span className="text-[12px]">Backend offline — feed list unavailable</span>
            </div>
          )}
          {!isLoading && !isError && Object.entries(grouped).map(([group, groupFeeds]) => (
            <FeedAccordionGroup key={group} group={group} feeds={groupFeeds} />
          ))}
        </div>
      </Card>
    </div>
  );
}

// ── Source Scorecard tab (visible to everyone) ───────────────────────────────
const VERDICT_INFO: Record<SourceScore["verdict"], { label: string; color: string }> = {
  subscription_candidate: { label: "Consider subscription", color: "#f97316" },
  headlines_only:         { label: "Headlines only",        color: "#eab308" },
  ok:                     { label: "Full content OK",       color: "#22c55e" },
  pending:                { label: "Awaiting analysis",     color: "#6b7280" },
};

function SourceScorecardPanel() {
  const { data, isLoading, isError } = useSourceScorecard(90);
  const sources = data?.sources ?? [];

  return (
    <Card>
      <CardHeader
        title="Source Scorecard"
        subtitle={`LAST ${data?.days ?? 90} DAYS · WHICH SOURCES DELIVER FULL CONTENT, AND WHICH ONLY HEADLINES`}
      />
      {isLoading ? (
        <div className="px-5 py-6 flex items-center gap-2 text-muted-foreground">
          <Loader2 size={14} className="animate-spin" /><span className="text-[12px]">Loading scorecard…</span>
        </div>
      ) : isError ? (
        <div className="px-5 py-6 text-[12px] text-amber-500">Could not load the scorecard.</div>
      ) : sources.length === 0 ? (
        <div className="px-5 py-6 text-[12px] text-muted-foreground">No source data yet.</div>
      ) : (
        <>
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
                      <td className="py-2 pr-4 text-right font-mono tabular-nums text-muted-foreground">{s.articles.toLocaleString()}</td>
                      <td className="py-2 pr-4 text-right font-mono tabular-nums text-muted-foreground">{s.scrape_success_pct === null ? "—" : `${s.scrape_success_pct}%`}</td>
                      <td className="py-2 pr-4 text-right font-mono tabular-nums text-muted-foreground">{s.high_critical}</td>
                      <td className="py-2">
                        <span className="px-2 py-0.5 rounded-lg text-[9px] font-mono font-bold uppercase tracking-wider" style={{ background: `${v.color}18`, color: v.color }}>{v.label}</span>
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
        </>
      )}
    </Card>
  );
}

// ── Users & Access tab (admin) ───────────────────────────────────────────────
function UserRow({ u, selfUsername }: { u: AuthUserRow; selfUsername: string }) {
  const revoke = useRevokeUser();
  const restore = useRestoreUser();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const isSelf = u.username === selfUsername;
  const busy = revoke.isPending || restore.isPending;

  return (
    <tr className="border-t border-border/40">
      <td className="py-2 pr-4 text-foreground">
        {u.username}
        {isSelf && <span className="ml-1.5 text-[9px] font-mono text-muted-foreground">(you)</span>}
      </td>
      <td className="py-2 pr-4 text-muted-foreground">{u.role}</td>
      <td className="py-2 pr-4">
        {u.disabled
          ? <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-[#ef4444]"><ShieldX className="size-3" /> Revoked</span>
          : <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-[#22c55e]"><ShieldCheck className="size-3" /> Active</span>}
      </td>
      <td className="py-2 pr-4 text-right font-mono tabular-nums text-muted-foreground">{u.active_sessions}</td>
      <td className="py-2 text-right">
        {u.disabled ? (
          <button onClick={() => restore.mutate(u.id)} disabled={busy}
            className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border border-border hover:bg-muted/50 disabled:opacity-50 transition-colors">
            {restore.isPending ? <Loader2 className="size-3 animate-spin" /> : "Restore"}
          </button>
        ) : (
          <button onClick={() => setConfirmOpen(true)} disabled={busy || isSelf}
            title={isSelf ? "You cannot revoke your own account" : "Revoke access and end all sessions"}
            className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border border-[#ef4444]/40 text-[#ef4444] hover:bg-[#ef4444]/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
            {revoke.isPending ? <Loader2 className="size-3 animate-spin" /> : "Revoke"}
          </button>
        )}
      </td>
      <ConfirmDialog
        open={confirmOpen}
        title={`Revoke ${u.username}?`}
        message="This disables the account and signs out all their active sessions. They'll be locked out within minutes and cannot sign in until you restore them."
        confirmLabel="Revoke access" danger
        onConfirm={() => { setConfirmOpen(false); revoke.mutate(u.id); }}
        onCancel={() => setConfirmOpen(false)}
      />
    </tr>
  );
}

const NEW_USER_ROLES = ["Senior Analyst", "Risk Officer", "Administrator"] as const;

function AddUserForm() {
  const create = useCreateUser();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<string>("Senior Analyst");
  const [showPw, setShowPw] = useState(false);
  const [created, setCreated] = useState<string | null>(null);

  const checks = passwordChecks(password, username);
  const pwOk = checks.every((c) => c.ok);
  const canSubmit = username.trim().length > 0 && pwOk && !create.isPending;

  const inputCls =
    "w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-foreground text-sm outline-none focus:border-primary/70 transition-colors";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    create.mutate(
      { username: username.trim(), password, role },
      {
        onSuccess: (res) => {
          setCreated(res.user.username);
          setUsername(""); setPassword(""); setRole("Senior Analyst"); setShowPw(false);
        },
      },
    );
  }

  return (
    <Card>
      <CardHeader title="Add a User" subtitle="CREATE A NEW ACCOUNT — SET A USERNAME, PASSWORD AND ROLE" />
      <form onSubmit={submit} className="px-5 py-4 space-y-3">
        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1">Username</label>
            <input
              value={username}
              onChange={(e) => { setUsername(e.target.value); setCreated(null); }}
              placeholder="e.g. a.mwakili"
              autoComplete="off"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1">Password</label>
            <div className="relative">
              <input
                type={showPw ? "text" : "password"}
                value={password}
                onChange={(e) => { setPassword(e.target.value); setCreated(null); }}
                placeholder="Strong password"
                autoComplete="new-password"
                className={inputCls + " pr-9"}
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPw ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1">Role</label>
            <select value={role} onChange={(e) => setRole(e.target.value)} className={inputCls}>
              {NEW_USER_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        </div>

        {password.length > 0 && (
          <ul className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5">
            {checks.map((c) => (
              <li key={c.label} className="flex items-center gap-1.5 text-[11px]" style={{ color: c.ok ? "#22c55e" : "var(--color-muted-foreground)" }}>
                {c.ok ? <Check className="size-3" /> : <X className="size-3" />} {c.label}
              </li>
            ))}
          </ul>
        )}

        {role === "Administrator" && (
          <div className="flex items-center gap-1.5 text-[11px] text-amber-500">
            <ShieldCheck className="size-3.5" /> Administrators can manage users, feeds and all settings — grant with care.
          </div>
        )}

        {create.isError && (
          <div className="text-[11px] text-[#ef4444] font-medium">
            {create.error instanceof Error ? create.error.message : "Could not create the user"}
          </div>
        )}
        {created && (
          <div className="flex items-center gap-1.5 text-[11px] text-[#22c55e] font-medium">
            <Check className="size-3.5" /> Created “{created}”. Share the username and password securely — they can change it in Settings.
          </div>
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-[11px] font-bold uppercase tracking-wider rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {create.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <UserPlus className="size-3.5" />}
          Create User
        </button>
      </form>
    </Card>
  );
}

function UserManagementPanel({ selfUsername }: { selfUsername: string }) {
  const { data, isLoading, isError } = useUsers();
  const users = data?.users ?? [];
  return (
    <div className="space-y-4">
      <AddUserForm />
      <Card>
      <CardHeader title="User Access" subtitle="ADMINISTRATOR ONLY · GRANT OR REVOKE ANALYST ACCESS" />
      {isLoading && (
        <div className="px-5 py-6 flex items-center gap-2 text-muted-foreground">
          <Loader2 size={14} className="animate-spin" /><span className="text-[12px]">Loading users…</span>
        </div>
      )}
      {isError && <div className="px-5 py-6 text-[12px] text-amber-500">Could not load users.</div>}
      {!isLoading && !isError && (
        <div className="px-5 py-4 overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead>
              <tr className="text-[9px] font-mono font-bold uppercase tracking-widest text-muted-foreground text-left">
                <th className="pb-2 pr-4">User</th><th className="pb-2 pr-4">Role</th><th className="pb-2 pr-4">Status</th>
                <th className="pb-2 pr-4 text-right">Sessions</th><th className="pb-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>{users.map((u) => <UserRow key={u.id} u={u} selfUsername={selfUsername} />)}</tbody>
          </table>
          <p className="mt-3 text-[10px] text-muted-foreground leading-relaxed">
            Revoking disables the account and ends its active sessions (the user is locked out within
            minutes, when their short-lived access token expires).
          </p>
        </div>
      )}
      </Card>
    </div>
  );
}

// ── Account tab ──────────────────────────────────────────────────────────────
function passwordChecks(pw: string, username: string) {
  return [
    { ok: pw.length >= 10, label: "At least 10 characters" },
    { ok: /[a-z]/.test(pw), label: "A lowercase letter" },
    { ok: /[A-Z]/.test(pw), label: "An uppercase letter" },
    { ok: /[0-9]/.test(pw), label: "A number" },
    { ok: pw.length > 0 && !pw.toLowerCase().includes(username.toLowerCase()), label: "Doesn't contain your username" },
  ];
}

function ChangePasswordPanel({ username }: { username: string }) {
  const change = useChangePassword();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);

  const checks = passwordChecks(next, username);
  const allPass = checks.every((c) => c.ok);
  const matches = next.length > 0 && next === confirm;
  const canSubmit = current.length > 0 && allPass && matches && !change.isPending;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setDone(false);
    change.mutate({ current, next }, {
      onSuccess: () => { setDone(true); setCurrent(""); setNext(""); setConfirm(""); },
    });
  }

  const inputCls = "w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-foreground text-sm outline-none focus:border-primary/70 transition-colors";

  return (
    <Card>
      <CardHeader title="Change Password" subtitle="UPDATE YOUR OWN SIGN-IN PASSWORD" />
      <form onSubmit={submit} className="px-5 py-4 max-w-md space-y-3">
        <input type="password" autoComplete="current-password" placeholder="Current password" className={inputCls} value={current} onChange={(e) => { setCurrent(e.target.value); setDone(false); }} />
        <input type="password" autoComplete="new-password" placeholder="New password" className={inputCls} value={next} onChange={(e) => { setNext(e.target.value); setDone(false); }} />
        <input type="password" autoComplete="new-password" placeholder="Confirm new password" className={inputCls} value={confirm} onChange={(e) => { setConfirm(e.target.value); setDone(false); }} />
        {next.length > 0 && (
          <ul className="space-y-1 pt-1">
            {checks.map((c) => (
              <li key={c.label} className="flex items-center gap-1.5 text-[11px]" style={{ color: c.ok ? "#22c55e" : "var(--color-muted-foreground)" }}>
                {c.ok ? <Check className="size-3" /> : <X className="size-3" />} {c.label}
              </li>
            ))}
            <li className="flex items-center gap-1.5 text-[11px]" style={{ color: matches ? "#22c55e" : "var(--color-muted-foreground)" }}>
              {matches ? <Check className="size-3" /> : <X className="size-3" />} Passwords match
            </li>
          </ul>
        )}
        {change.isError && (
          <div className="text-[11px] text-[#ef4444] font-medium">
            {change.error instanceof Error ? change.error.message : "Password change failed"}
          </div>
        )}
        {done && (
          <div className="flex items-center gap-1.5 text-[11px] text-[#22c55e] font-medium">
            <ShieldCheck className="size-3.5" /> Password updated. Other sessions were signed out.
          </div>
        )}
        <button type="submit" disabled={!canSubmit}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-[11px] font-bold uppercase tracking-wider rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
          {change.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <KeyRound className="size-3.5" />}
          Update Password
        </button>
      </form>
    </Card>
  );
}

// ── Page shell with tabs ─────────────────────────────────────────────────────
type TabKey = "account" | "scorecard" | "sources" | "users";

function SettingsPage() {
  const { user, isAdmin } = useAuth();
  const [tab, setTab] = useState<TabKey>("account");

  const tabs: { key: TabKey; label: string }[] = [
    { key: "account", label: "Account" },
    { key: "scorecard", label: "Source Scorecard" },
    ...(isAdmin
      ? [{ key: "sources" as TabKey, label: "Data Sources" }, { key: "users" as TabKey, label: "Users & Access" }]
      : []),
  ];

  return (
    <AppLayout title="System Settings" subtitle="ACCOUNT  ·  SOURCES  ·  ACCESS">
      <div className="flex gap-1 border-b border-border mb-5 overflow-x-auto">
        {tabs.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap border-b-2 -mb-px transition-colors ${tab === t.key ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "account" && <ChangePasswordPanel username={user?.username ?? ""} />}
      {tab === "scorecard" && <SourceScorecardPanel />}
      {tab === "sources" && isAdmin && <DataSourcesPanel />}
      {tab === "users" && isAdmin && <UserManagementPanel selfUsername={user?.username ?? ""} />}
    </AppLayout>
  );
}

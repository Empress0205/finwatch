import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard, Newspaper, ShieldAlert, Bell, FileText,
  CheckSquare, TrendingUp, MapPin, Settings, Moon, Sun, Gauge,
  Search, LogOut, X, Menu, AlertTriangle,
} from "lucide-react";
import React from "react";
import type { ReactNode } from "react";
import { useState, useEffect, useRef, useMemo } from "react";
import { useTheme } from "../../lib/theme-context";
import { useFontScale } from "../../lib/font-scale-context";
import { useAuth } from "../../lib/auth-context";
import { IdleTimeout } from "./IdleTimeout";
import { useAlerts, useReports } from "../../hooks/useNewsData";
import { useSearchContext } from "@/lib/search-context";
import { relativeTime } from "@/lib/api";

const nav = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/news", label: "News Intelligence", icon: Newspaper },
  { to: "/tanzania", label: "Tanzania Insights", icon: MapPin },
  { to: "/risk", label: "Risk Analysis", icon: ShieldAlert },
  { to: "/sentiment", label: "Sentiment Analysis", icon: Gauge },
  { to: "/alerts", label: "Alerts", icon: Bell },
  { to: "/validation", label: "Validation Panel", icon: CheckSquare },
  { to: "/reports", label: "Reports", icon: FileText },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

function readLocalStorage(key: string): string | null {
  if (typeof localStorage === "undefined") return null;
  return localStorage.getItem(key);
}

function getDisplayName(username: string): { short: string; full: string } {
  if (username === "a.hassan") return { short: "Dr. Hassan", full: "Dr. Amina Hassan" };
  if (username === "j.mwangi") return { short: "J. Mwangi", full: "James Mwangi" };
  if (username === "admin") return { short: "Admin", full: "Administrator" };
  return { short: username, full: username };
}

function LiveClock() {
  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = days[time.getDay()];
  const month = months[time.getMonth()];
  const date = time.getDate();
  const year = time.getFullYear();
  const h = String(time.getHours()).padStart(2, "0");
  const m = String(time.getMinutes()).padStart(2, "0");
  const s = String(time.getSeconds()).padStart(2, "0");

  // 24-hour clock (EAT) — no AM/PM, which would contradict a 24-hour reading.
  return (
    <span className="font-mono tabular-nums text-[10.5px] text-muted-foreground">
      {day}, {month} {date}, {year} · {h}:{m}:{s}
    </span>
  );
}

export function AppLayout({
  title,
  subtitle,
  children,
  classified = false,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  classified?: boolean;
}) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { theme, toggleTheme } = useTheme();
  const { percent, increase, decrease, reset, canIncrease, canDecrease } = useFontScale();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const currentNav = nav.find((n) => n.to === path);
  const displayName = user ? getDisplayName(user.username) : { short: "", full: "" };


  const { query: searchQuery, debounced: debouncedQ, resultCount, setQuery } = useSearchContext();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Close sidebar and clear search on navigation
  useEffect(() => {
    setQuery("");
    setSidebarOpen(false);
  }, [path]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setQuery("");
      searchInputRef.current?.blur();
    }
  };

  // Start empty on both server and first client render (avoids a hydration
  // mismatch), then read the real persisted value once mounted.
  const [alertsLastSeenAt, setAlertsLastSeenAt]   = useState("");
  const [reportsLastSeenAt, setReportsLastSeenAt] = useState("");
  useEffect(() => {
    setAlertsLastSeenAt(readLocalStorage("alertsLastSeenAt") ?? "");
    setReportsLastSeenAt(readLocalStorage("reportsLastSeenAt") ?? "");
  }, []);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef    = useRef<HTMLDivElement>(null);
  const wasOpenRef  = useRef(false);

  // Close notification panel on click-outside
  useEffect(() => {
    if (!notifOpen) return;
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [notifOpen]);

  // Mark as seen when panel CLOSES (not when it opens — so items are visible while open)
  useEffect(() => {
    if (notifOpen) {
      wasOpenRef.current = true;
      return;
    }
    if (!wasOpenRef.current) return; // skip initial render
    const now = _eatNowStr();
    localStorage.setItem("alertsLastSeenAt", now);
    localStorage.setItem("reportsLastSeenAt", now);
    window.dispatchEvent(new Event("alertsSeen"));
    setAlertsLastSeenAt(now);
    setReportsLastSeenAt(now);
  }, [notifOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync alertsLastSeenAt when another tab marks alerts seen
  useEffect(() => {
    const handler = () =>
      setAlertsLastSeenAt(readLocalStorage("alertsLastSeenAt") ?? "");
    window.addEventListener("alertsSeen", handler);
    return () => window.removeEventListener("alertsSeen", handler);
  }, []);

  // Fetch data for notification panel (always fetched so badge stays live)
  const { data: notifAlertsData }  = useAlerts(5, 0, "", 0);
  const { data: notifReportsData } = useReports(5, 0);

  // EAT = UTC+3; timestamps must match the format stored in the DB ("YYYY-MM-DD HH:MM")
  const _eatNowStr = () => {
    const eat = new Date(Date.now() + 3 * 3600 * 1000);
    return eat.toISOString().slice(0, 16).replace("T", " ");
  };

  // Filter to only items newer than last-seen timestamp
  const newAlerts = useMemo(() =>
    (notifAlertsData?.alerts ?? []).filter(
      (a) => !alertsLastSeenAt || a.collected_time > alertsLastSeenAt
    ),
    [notifAlertsData, alertsLastSeenAt]
  );

  const newReports = useMemo(() =>
    (notifReportsData?.reports ?? []).filter(
      (r) => !reportsLastSeenAt || r.generated_at > reportsLastSeenAt
    ),
    [notifReportsData, reportsLastSeenAt]
  );

  const alertBadgeCount = newAlerts.length;
  const totalBadgeCount = alertBadgeCount + newReports.length;

  const handleBellClick = () => setNotifOpen((v) => !v);

  useEffect(() => {
    if (!user) navigate({ to: "/login" });
  }, [user, navigate]);

  if (!user) return null;

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <IdleTimeout />
      <div className="flex flex-1">

        {/* ── Mobile overlay backdrop ── */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* ── Sidebar ── */}
        <aside
          className={`
            w-[256px] shrink-0 bg-sidebar text-sidebar-foreground flex flex-col
            fixed top-0 bottom-0 left-0 border-r border-sidebar-border/40 z-50
            transition-transform duration-200 ease-in-out
            ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
            lg:translate-x-0
          `}
        >
          {/* Logo + close button (mobile) */}
          <div className="px-3 py-3 border-b border-sidebar-border/30 flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <div className="size-8 border border-[#c9a227]/30 bg-[#c9a227]/10 rounded-lg flex items-center justify-center shrink-0">
                <img src="/BankOfTanzania_logo.svg" alt="" className="size-4.5" />
              </div>
              <div className="leading-none min-w-0">
                <div className="text-[10px] font-extrabold tracking-wide text-sidebar-accent-foreground uppercase leading-tight whitespace-nowrap">
                  Bank of Tanzania
                </div>
                <div className="text-[7.5px] tracking-[0.12em] text-sidebar-foreground/60 uppercase mt-1 font-medium whitespace-nowrap">
                  Financial Stability Intelligence
                </div>
              </div>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1 text-sidebar-foreground/50 hover:text-sidebar-accent-foreground transition-colors"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Nav section label */}
          <div className="px-4 pt-5 pb-2">
            <span className="text-[8.5px] font-bold tracking-[0.20em] uppercase text-sidebar-foreground/35">
              Navigation
            </span>
          </div>

          {/* Nav */}
          <nav className="flex-1 py-1 overflow-y-auto">
            {nav.map((item) => {
              const active = path === item.to;
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`group flex items-center gap-2.5 px-4 py-[8px] text-[12px] transition-all duration-150 border-l-2 ${
                    active
                      ? "bg-[#c9a227]/10 text-sidebar-accent-foreground font-bold border-[#c9a227]"
                      : "text-sidebar-foreground hover:text-sidebar-accent-foreground hover:bg-sidebar-accent border-transparent font-medium"
                  }`}
                >
                  <Icon className={`size-[15px] shrink-0 ${active ? "text-[#c9a227]" : "text-sidebar-foreground/70 group-hover:text-sidebar-accent-foreground"}`} />
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.to === "/alerts" && alertBadgeCount > 0 ? (
                    <span className="h-[18px] min-w-[18px] px-1 bg-[#ef4444] text-white text-[9px] font-bold flex items-center justify-center font-mono rounded-full">
                      {alertBadgeCount > 99 ? "99+" : alertBadgeCount}
                    </span>
                  ) : null}
                  {"newBadge" in item && item.newBadge ? (
                    <span className="h-4 px-1.5 bg-[#c9a227]/15 text-[#c9a227] text-[7.5px] font-bold flex items-center justify-center font-mono rounded tracking-wider border border-[#c9a227]/25">
                      NEW
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          {/* User info + sign out */}
          <div className="border-t border-sidebar-border/25 px-4 py-3">
            <div className="flex items-center gap-2.5 mb-2.5">
              <div className="size-8 bg-[#c9a227]/15 border border-[#c9a227]/30 text-[#c9a227] text-[10px] font-extrabold flex items-center justify-center font-mono rounded-lg shrink-0">
                {user.username.split(".").map((w) => w[0]?.toUpperCase()).join("")}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[11px] font-bold text-sidebar-accent-foreground leading-none truncate">
                  {displayName.full}
                </div>
                <div className="text-[9px] text-sidebar-foreground/70 mt-1 truncate capitalize">
                  {user.role}
                </div>
              </div>
            </div>
            <button
              onClick={() => { logout(); navigate({ to: "/login" }); }}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg border border-sidebar-border/40 text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground transition-colors"
            >
              <LogOut className="size-3" /> Sign out
            </button>
          </div>
        </aside>

        {/* ── Main Content ── */}
        <div className="flex-1 flex flex-col min-h-screen ml-0 lg:ml-[256px] min-w-0 overflow-x-hidden">

          {/* Top Bar */}
          <header className="bg-card/80 backdrop-blur-sm border-b border-border sticky top-0 z-40">
            <div className="px-3 sm:px-5 py-2.5 flex items-center gap-2 sm:gap-4">

              {/* Hamburger (mobile only) */}
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent/50 rounded transition-colors shrink-0"
                aria-label="Open menu"
              >
                <Menu className="size-4" />
              </button>

              {/* Page title */}
              <div className="flex items-center gap-1.5 shrink-0 min-w-0">
                <span className="text-[13px] font-bold text-foreground tracking-tight truncate max-w-[120px] sm:max-w-none">
                  {title}
                </span>
              </div>

              {/* Search bar — hidden on small screens */}
              <div className="hidden md:block flex-1 max-w-[360px]">
                <div className={`flex items-center gap-2 px-3 py-1.5 bg-muted/40 border rounded-2xl transition-colors ${debouncedQ ? "border-primary/30 bg-muted/60" : "border-border/60"}`}>
                  <Search className="size-3 text-muted-foreground/50 shrink-0" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Search this page…"
                    value={searchQuery}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleSearchKeyDown}
                    className="bg-transparent text-[11px] text-foreground placeholder:text-muted-foreground/40 outline-none w-full font-mono"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => { setQuery(""); searchInputRef.current?.focus(); }}
                      className="shrink-0 text-muted-foreground/40 hover:text-muted-foreground transition-colors"
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* Right side */}
              <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 ml-auto">
                {/* Clock — desktop only */}
                <div className="hidden xl:block">
                  <LiveClock />
                </div>

                {/* Text size (accessibility) */}
                <div
                  className="flex items-center rounded border border-border/60"
                  role="group"
                  aria-label="Text size"
                >
                  <button
                    onClick={decrease}
                    disabled={!canDecrease}
                    aria-label="Decrease text size"
                    className="px-1.5 py-1 leading-none text-muted-foreground hover:text-foreground hover:bg-accent/50 disabled:opacity-30 disabled:hover:bg-transparent transition-colors rounded-l"
                  >
                    <span className="text-[11px] font-bold">A−</span>
                  </button>
                  <button
                    onClick={reset}
                    disabled={percent === 100}
                    title="Reset text size to 100%"
                    aria-label={`Text size ${percent} percent — click to reset`}
                    className="px-1 min-w-[32px] text-[10px] font-mono tabular-nums text-muted-foreground hover:text-foreground disabled:hover:text-muted-foreground transition-colors"
                  >
                    {percent}%
                  </button>
                  <button
                    onClick={increase}
                    disabled={!canIncrease}
                    aria-label="Increase text size"
                    className="px-1.5 py-1 leading-none text-muted-foreground hover:text-foreground hover:bg-accent/50 disabled:opacity-30 disabled:hover:bg-transparent transition-colors rounded-r"
                  >
                    <span className="text-[15px] font-bold">A+</span>
                  </button>
                </div>

                <button
                  onClick={toggleTheme}
                  className="p-1.5 hover:bg-accent/50 transition-colors text-muted-foreground hover:text-foreground rounded"
                  aria-label="Toggle theme"
                >
                  {theme === "light" ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}
                </button>

                {/* ── Notification bell ── */}
                <div ref={notifRef} className="relative">
                  <button
                    onClick={handleBellClick}
                    className={`relative p-1.5 hover:bg-accent/50 transition-colors rounded ${notifOpen ? "bg-accent/50 text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                    aria-label="Notifications"
                  >
                    <Bell className="size-3.5" />
                    {totalBadgeCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-0.5 bg-[#ef4444] text-white text-[8px] font-bold flex items-center justify-center rounded-full leading-none">
                        {totalBadgeCount > 99 ? "99+" : totalBadgeCount}
                      </span>
                    )}
                  </button>

                  {/* Dropdown panel */}
                  {notifOpen && (
                    <div className="absolute right-0 top-full mt-2 w-[340px] bg-card border border-border rounded-2xl shadow-xl z-50 overflow-hidden">
                      {/* Header */}
                      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border">
                        <span className="text-[12px] font-semibold text-foreground">Notifications</span>
                        <button
                          onClick={() => setNotifOpen(false)}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <X size={13} />
                        </button>
                      </div>

                      <div className="max-h-[420px] overflow-y-auto">

                        {/* ── All caught up state ── */}
                        {newAlerts.length === 0 && newReports.length === 0 && (
                          <div className="flex flex-col items-center justify-center py-8 px-4 text-center">
                            <div className="size-9 rounded-full bg-green-500/10 flex items-center justify-center mb-2">
                              <Bell size={15} className="text-green-500" />
                            </div>
                            <p className="text-[12px] font-medium text-foreground">All caught up</p>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              No new alerts or reports since your last visit.
                            </p>
                          </div>
                        )}

                        {/* ── Section: New Alerts ── */}
                        {newAlerts.length > 0 && (
                          <div className="px-4 pt-3 pb-1">
                            <div className="flex items-center gap-1.5 mb-2">
                              <AlertTriangle size={10} className="text-[#ef4444]" />
                              <span className="text-[9.5px] font-bold uppercase tracking-widest text-muted-foreground">
                                New Alerts
                              </span>
                              <span className="ml-auto text-[9px] font-bold text-[#ef4444]">
                                {newAlerts.length}
                              </span>
                            </div>
                            <div className="space-y-1.5">
                              {newAlerts.map((a) => (
                                <div key={a.id} className="rounded-lg border border-border p-2.5 hover:bg-accent/30 transition-colors">
                                  <div className="flex items-start gap-2">
                                    <span
                                      className="text-[8.5px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 mt-0.5"
                                      style={{
                                        color:            a.severity_level === "critical" ? "#DC2626" : "#EA580C",
                                        backgroundColor: (a.severity_level === "critical" ? "#DC2626" : "#EA580C") + "18",
                                      }}
                                    >
                                      {a.severity_level}
                                    </span>
                                    <span className="text-[11px] font-medium text-foreground leading-snug line-clamp-2">
                                      {a.title}
                                    </span>
                                  </div>
                                  <div className="mt-1 text-[10px] text-muted-foreground font-mono">
                                    {a.risk_category}
                                    {a.source ? ` · ${a.source}` : ""}
                                    {a.collected_time ? ` · ${relativeTime(a.collected_time)}` : ""}
                                  </div>
                                </div>
                              ))}
                            </div>
                            <Link
                              to="/alerts"
                              onClick={() => setNotifOpen(false)}
                              className="block text-right text-[10.5px] text-primary hover:underline mt-2 mb-1"
                            >
                              View all alerts →
                            </Link>
                          </div>
                        )}

                        {newAlerts.length > 0 && newReports.length > 0 && (
                          <div className="border-t border-border" />
                        )}

                        {/* ── Section: New Reports ── */}
                        {newReports.length > 0 && (
                          <div className="px-4 pt-3 pb-3">
                            <div className="flex items-center gap-1.5 mb-2">
                              <FileText size={10} className="text-primary" />
                              <span className="text-[9.5px] font-bold uppercase tracking-widest text-muted-foreground">
                                New Reports
                              </span>
                              <span className="ml-auto text-[9px] font-bold text-primary">
                                {newReports.length}
                              </span>
                            </div>
                            <div className="space-y-1.5">
                              {newReports.map((r) => (
                                <div key={r.id} className="rounded-lg border border-border p-2.5 hover:bg-accent/30 transition-colors">
                                  <span className="text-[11px] font-medium text-foreground leading-snug line-clamp-2 block">
                                    {r.title}
                                  </span>
                                  <div className="mt-1 text-[10px] text-muted-foreground font-mono">
                                    {r.article_count} articles · {relativeTime(r.generated_at)}
                                  </div>
                                </div>
                              ))}
                            </div>
                            <Link
                              to="/reports"
                              onClick={() => setNotifOpen(false)}
                              className="block text-right text-[10.5px] text-primary hover:underline mt-2"
                            >
                              View all reports →
                            </Link>
                          </div>
                        )}

                      </div>
                    </div>
                  )}
                </div>

              </div>
            </div>

            {/* Mobile search row */}
            <div className="md:hidden px-3 pb-2.5">
              <div className={`flex items-center gap-2 px-3 py-1.5 bg-muted/40 border rounded-2xl transition-colors ${debouncedQ ? "border-primary/30 bg-muted/60" : "border-border/60"}`}>
                <Search className="size-3 text-muted-foreground/50 shrink-0" />
                <input
                  type="text"
                  placeholder="Search this page…"
                  value={searchQuery}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  className="bg-transparent text-[11px] text-foreground placeholder:text-muted-foreground/40 outline-none w-full font-mono"
                />
                {searchQuery && (
                  <button
                    onClick={() => setQuery("")}
                    className="shrink-0 text-muted-foreground/40 hover:text-muted-foreground transition-colors"
                  >
                    <X className="size-3" />
                  </button>
                )}
              </div>
            </div>
          </header>

          <main className="flex-1 px-3 sm:px-5 py-4 bg-background">
            {debouncedQ && (
              <div className="mb-4 flex items-center gap-2 px-3 py-2 bg-primary/5 border border-primary/20 rounded-lg">
                <Search className="size-3 text-primary shrink-0" />
                <span className="text-[11px] text-foreground font-medium">
                  Results for <span className="text-primary font-bold">"{debouncedQ}"</span>
                </span>
                {resultCount !== null && (
                  <span className="text-[11px] text-muted-foreground">
                    — {resultCount.toLocaleString()} match{resultCount !== 1 ? "es" : ""}
                  </span>
                )}
                {resultCount === null && (
                  <span className="text-[11px] text-muted-foreground animate-pulse">— searching…</span>
                )}
                <button
                  onClick={() => setQuery("")}
                  className="ml-auto text-[10px] text-muted-foreground hover:text-foreground transition-colors font-mono"
                >
                  clear ×
                </button>
              </div>
            )}
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-card border border-border rounded-3xl overflow-hidden ${className}`}>
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <div className="px-5 py-3.5 border-b border-border flex items-center justify-between gap-4">
      <div>
        <h3 className="text-[13px] font-bold text-foreground tracking-tight">
          {title}
        </h3>
        {subtitle && (
          <p className="text-[10px] text-muted-foreground mt-0.5 font-mono tracking-wide">
            {subtitle}
          </p>
        )}
      </div>
      {right}
    </div>
  );
}

export function SeverityBadge({
  level,
  children,
}: {
  level: "critical" | "high" | "medium" | "low" | "info";
  children: ReactNode;
}) {
  const map: Record<string, string> = {
    critical: "bg-[#ef4444]/10 text-[#ef4444] border-[#ef4444]/30",
    high:     "bg-[#f97316]/10 text-[#f97316] border-[#f97316]/30",
    medium:   "bg-[#eab308]/10 text-[#eab308] border-[#eab308]/30",
    low:      "bg-[#22c55e]/10 text-[#22c55e] border-[#22c55e]/30",
    info:     "bg-[#94a3b8]/10 text-[#94a3b8] border-[#94a3b8]/30",
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[8.5px] font-bold uppercase tracking-[0.18em] border ${map[level]}`}
    >
      {children}
    </span>
  );
}

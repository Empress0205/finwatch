// Framework-agnostic auth token store, shared by the React auth context and
// the api.ts request layer. Holds the access + refresh tokens, persists them to
// localStorage, and provides authFetch() which attaches the bearer token and
// transparently refreshes a single time on a 401.

export interface AuthUser {
  username: string;
  role: string;
}

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
}

const STORAGE_KEY = "bot_auth";

function apiBase(): string {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl) return envUrl;
  if (typeof window !== "undefined") {
    return `${window.location.protocol}//${window.location.hostname}/api`;
  }
  return "http://localhost:8000";
}

function load(): AuthState {
  if (typeof localStorage === "undefined") {
    return { accessToken: null, refreshToken: null, user: null };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as AuthState;
  } catch {
    /* ignore */
  }
  return { accessToken: null, refreshToken: null, user: null };
}

let state: AuthState = load();
const listeners = new Set<() => void>();

function persist() {
  if (typeof localStorage !== "undefined") {
    if (state.user) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    else localStorage.removeItem(STORAGE_KEY);
  }
  listeners.forEach((l) => l());
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSnapshot(): AuthState {
  return state;
}

export function getUser(): AuthUser | null {
  return state.user;
}

export function getAccessToken(): string | null {
  return state.accessToken;
}

function setSession(accessToken: string, refreshToken: string, user: AuthUser) {
  state = { accessToken, refreshToken, user };
  persist();
}

export function clearSession() {
  state = { accessToken: null, refreshToken: null, user: null };
  persist();
}

// Replace the stored tokens after a server operation that rotates them
// (e.g. changing password issues a fresh session).
export function applySession(accessToken: string, refreshToken: string, user: AuthUser) {
  setSession(accessToken, refreshToken, user);
}

// ── Auth API calls ───────────────────────────────────────────────────────────
export async function login(username: string, password: string): Promise<void> {
  const res = await fetch(`${apiBase()}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) {
    if (res.status === 401) throw new Error("Invalid username or password.");
    throw new Error(`Sign in failed (${res.status}).`);
  }
  const data = await res.json();
  setSession(data.access_token, data.refresh_token, data.user);
}

export async function logout(): Promise<void> {
  const refresh = state.refreshToken;
  clearSession();
  if (refresh) {
    // Best-effort revoke; the session is already cleared locally regardless.
    try {
      await fetch(`${apiBase()}/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refresh }),
      });
    } catch {
      /* ignore */
    }
  }
}

let refreshInFlight: Promise<boolean> | null = null;

async function refreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  const refresh = state.refreshToken;
  if (!refresh) return false;

  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${apiBase()}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refresh }),
      });
      if (!res.ok) {
        clearSession();
        return false;
      }
      const data = await res.json();
      state = { ...state, accessToken: data.access_token, user: data.user };
      persist();
      return true;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

// fetch wrapper that adds the bearer token and refreshes once on a 401.
export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const withAuth = (token: string | null): RequestInit => ({
    ...init,
    headers: {
      ...(init.headers as Record<string, string> | undefined),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  let res = await fetch(input, withAuth(state.accessToken));
  if (res.status !== 401) return res;

  const refreshed = await refreshAccessToken();
  if (!refreshed) {
    redirectToLogin();
    return res;
  }
  res = await fetch(input, withAuth(state.accessToken));
  if (res.status === 401) {
    clearSession();
    redirectToLogin();
  }
  return res;
}

function redirectToLogin() {
  if (typeof window !== "undefined" && window.location.pathname !== "/login") {
    window.location.assign("/login");
  }
}

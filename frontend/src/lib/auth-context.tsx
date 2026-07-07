import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import {
  subscribe,
  getSnapshot,
  login as storeLogin,
  logout as storeLogout,
  type AuthUser,
} from "./auth-store";

interface AuthContextValue {
  user: AuthUser | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const serverSnapshot = { accessToken: null, refreshToken: null, user: null };

export function AuthProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => serverSnapshot, // SSR: always unauthenticated
  );

  const value: AuthContextValue = {
    user: state.user,
    login: storeLogin,
    logout: storeLogout,
    isAdmin: state.user?.role === "Administrator",
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

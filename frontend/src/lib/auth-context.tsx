import { createContext, useContext, useState, type ReactNode } from "react";

interface AuthUser {
  username: string;
  role: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  login: (username: string, password: string) => boolean;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Hardcoded credentials (no registration)
const CREDENTIALS: Array<{ username: string; password: string; role: string }> = [
  { username: "a.hassan",  password: "BoT@2026!", role: "Senior Analyst"    },
  { username: "j.mwangi",  password: "BoT@2026!", role: "Risk Officer"      },
  { username: "admin",     password: "admin1234",  role: "Administrator"     },
];

const STORAGE_KEY = "bot_auth_user";

function loadUser(): AuthUser | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(loadUser);

  function login(username: string, password: string): boolean {
    const match = CREDENTIALS.find(
      (c) => c.username === username.trim() && c.password === password
    );
    if (!match) return false;
    const authUser: AuthUser = { username: match.username, role: match.role };
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(authUser));
    }
    setUser(authUser);
    return true;
  }

  function logout() {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(STORAGE_KEY);
    }
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/lib/auth-context";
import { Eye, EyeOff, ShieldAlert } from "lucide-react";

export const Route = createFileRoute("/login")({
  component: LoginPage,
  head: () => ({
    meta: [{ title: "Sign In — Bank of Tanzania" }],
  }),
});

function LoginPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const usernameRef = useRef<HTMLInputElement>(null);

  // Already logged in → go to dashboard
  useEffect(() => {
    if (user) navigate({ to: "/" });
  }, [user, navigate]);

  useEffect(() => {
    usernameRef.current?.focus();
    if (typeof sessionStorage !== "undefined" && sessionStorage.getItem("idle_logout")) {
      sessionStorage.removeItem("idle_logout");
      setNotice("You were signed out after 15 minutes of inactivity. Please sign in again.");
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(username, password);
      navigate({ to: "/" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      {/* Main card container */}
      <div className="w-full max-w-[400px] bg-card border border-border rounded-3xl shadow-2xl overflow-hidden">

        <div className="p-8">
          {/* Logo & Header */}
          <div className="flex flex-col items-center mb-6">
            <div className="w-16 h-16 bg-muted border border-border rounded-2xl flex items-center justify-center mb-4">
              <img src="/BankOfTanzania_logo.svg" alt="Bank of Tanzania Logo" className="w-10 h-10 object-contain" />
            </div>
            <h1 className="text-sm font-bold tracking-[0.2em] text-primary uppercase text-center">
              Bank of Tanzania
            </h1>
            <p className="text-xs text-muted-foreground mt-1 text-center font-medium">
              Financial Stability Intelligence
            </p>
          </div>

          <div className="h-px bg-border w-full mb-6" />

          {/* Inactivity notice */}
          {notice && (
            <div className="flex items-center gap-2 px-3 py-2.5 mb-4 bg-[#f97316]/10 border border-[#f97316]/20 rounded-xl">
              <ShieldAlert className="w-4 h-4 text-[#f97316] shrink-0" />
              <span className="text-xs text-[#f97316] font-medium">{notice}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Username */}
            <div>
              <label
                htmlFor="username"
                className="block text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase mb-1.5"
              >
                Username
              </label>
              <input
                ref={usernameRef}
                id="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError("");
                }}
                placeholder="e.g. a.hassan"
                className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-foreground text-sm placeholder:text-muted-foreground/40 outline-none focus:border-primary/70 transition-colors"
                required
              />
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="password"
                  className="block text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase"
                >
                  Password
                </label>
                <a
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    alert("Please contact the administrator (admin@bot.go.tz) to reset your password.");
                  }}
                  className="text-[10px] font-medium text-primary hover:underline tracking-wide"
                >
                  Forgot Password?
                </a>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPass ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError("");
                  }}
                  placeholder="••••••••••"
                  className="w-full pl-3.5 pr-10 py-2 bg-muted border border-border rounded-xl text-foreground text-sm placeholder:text-muted-foreground/40 outline-none focus:border-primary/70 transition-colors"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/40 hover:text-muted-foreground/75 transition-colors"
                  tabIndex={-1}
                  aria-label={showPass ? "Hide password" : "Show password"}
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="flex items-center gap-2 px-3 py-2.5 bg-destructive/10 border border-destructive/20 rounded-xl">
                <ShieldAlert className="w-4 h-4 text-destructive shrink-0" />
                <span className="text-xs text-destructive font-medium">{error}</span>
              </div>
            )}

            {/* Submit Button */}
            <button
              id="login-submit"
              type="submit"
              disabled={loading || !username || !password}
              className="w-full py-2.5 bg-primary hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed text-primary-foreground text-xs font-bold tracking-wider uppercase rounded-xl transition-colors"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                  Authenticating...
                </span>
              ) : (
                "Sign In"
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

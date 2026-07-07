import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-context";
import { ShieldAlert } from "lucide-react";

// Auto sign-out after 15 minutes of no interaction, with a 60-second warning.
const IDLE_LIMIT_MS = 15 * 60 * 1000;
const WARN_BEFORE_MS = 60 * 1000;
const ACTIVITY_EVENTS = ["mousedown", "mousemove", "keydown", "scroll", "touchstart", "click"];

export function IdleTimeout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const lastActivity = useRef(Date.now());
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null); // null = no warning

  const signOut = useCallback(async () => {
    if (typeof sessionStorage !== "undefined") sessionStorage.setItem("idle_logout", "1");
    await logout();
    navigate({ to: "/login" });
  }, [logout, navigate]);

  const bump = useCallback(() => {
    lastActivity.current = Date.now();
  }, []);

  useEffect(() => {
    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, bump, { passive: true }));

    const tick = setInterval(() => {
      const idle = Date.now() - lastActivity.current;
      if (idle >= IDLE_LIMIT_MS) {
        void signOut();
      } else if (idle >= IDLE_LIMIT_MS - WARN_BEFORE_MS) {
        setSecondsLeft(Math.ceil((IDLE_LIMIT_MS - idle) / 1000));
      } else {
        setSecondsLeft((prev) => (prev === null ? prev : null));
      }
    }, 1000);

    return () => {
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, bump));
      clearInterval(tick);
    };
  }, [bump, signOut]);

  const staySignedIn = () => {
    lastActivity.current = Date.now();
    setSecondsLeft(null);
  };

  if (secondsLeft === null) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-sm bg-card border border-border rounded-3xl shadow-2xl p-6 text-center">
        <div className="mx-auto mb-4 w-12 h-12 rounded-2xl bg-[#f97316]/10 border border-[#f97316]/30 flex items-center justify-center">
          <ShieldAlert className="size-5 text-[#f97316]" />
        </div>
        <h2 className="text-sm font-bold text-foreground mb-1.5">Still there?</h2>
        <p className="text-[12px] text-muted-foreground leading-relaxed mb-1">
          You've been inactive. For security you'll be signed out in
        </p>
        <div className="text-[32px] font-bold font-mono tabular-nums text-[#f97316] leading-none my-3">
          {secondsLeft}s
        </div>
        <div className="flex gap-2 mt-4">
          <button
            onClick={() => void signOut()}
            className="flex-1 py-2 text-[11px] font-bold uppercase tracking-wider rounded-xl border border-border text-muted-foreground hover:bg-muted/50 transition-colors"
          >
            Sign out now
          </button>
          <button
            onClick={staySignedIn}
            className="flex-1 py-2 text-[11px] font-bold uppercase tracking-wider rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Stay signed in
          </button>
        </div>
      </div>
    </div>
  );
}

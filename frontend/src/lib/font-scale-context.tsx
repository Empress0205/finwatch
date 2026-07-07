import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

// Discrete zoom steps. CSS `zoom` scales the whole UI — text, spacing and
// icons alike — which is the only thing that reliably enlarges the many
// fixed-pixel sizes used across the app (a base font-size change wouldn't).
const STEPS = [1, 1.1, 1.25, 1.5] as const;
const STORAGE_KEY = "fontScale";

interface FontScaleContextType {
  scale: number;
  percent: number;
  increase: () => void;
  decrease: () => void;
  reset: () => void;
  canIncrease: boolean;
  canDecrease: boolean;
}

const FontScaleContext = createContext<FontScaleContextType | undefined>(undefined);

function apply(scale: number) {
  // `zoom` isn't a typed CSSStyleDeclaration property everywhere; set it safely.
  (document.documentElement.style as unknown as Record<string, string>).zoom = String(scale);
}

function nearestIndex(scale: number): number {
  let idx = 0;
  let best = Infinity;
  STEPS.forEach((s, i) => {
    const d = Math.abs(s - scale);
    if (d < best) { best = d; idx = i; }
  });
  return idx;
}

export function FontScaleProvider({ children }: { children: ReactNode }) {
  const [scale, setScale] = useState<number>(1);

  useEffect(() => {
    const saved = parseFloat(localStorage.getItem(STORAGE_KEY) || "");
    const initial = (STEPS as readonly number[]).includes(saved) ? saved : 1;
    setScale(initial);
    apply(initial);
  }, []);

  function set(next: number) {
    setScale(next);
    apply(next);
    localStorage.setItem(STORAGE_KEY, String(next));
  }

  const idx = nearestIndex(scale);
  const increase = () => { if (idx < STEPS.length - 1) set(STEPS[idx + 1]); };
  const decrease = () => { if (idx > 0) set(STEPS[idx - 1]); };
  const reset = () => set(1);

  return (
    <FontScaleContext.Provider
      value={{
        scale,
        percent: Math.round(scale * 100),
        increase,
        decrease,
        reset,
        canIncrease: idx < STEPS.length - 1,
        canDecrease: idx > 0,
      }}
    >
      {children}
    </FontScaleContext.Provider>
  );
}

export function useFontScale() {
  const ctx = useContext(FontScaleContext);
  if (!ctx) throw new Error("useFontScale must be used within FontScaleProvider");
  return ctx;
}

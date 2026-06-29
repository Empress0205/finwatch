/**
 * Centralized color palette with semantic naming.
 * Brand gold (#c9a227) is strictly for BoT identity — never used as a risk indicator.
 * Risk levels use a distinct red → orange → yellow → green scale.
 */

export const colors = {
  brand: "#c9a227",  // BoT metallic gold — identity only

  risk: {
    critical: "#ef4444",  // red    — immediate systemic danger
    high:     "#f97316",  // orange — serious concern
    medium:   "#eab308",  // yellow — moderate
    low:      "#22c55e",  // green  — minor / positive
    info:     "#94a3b8",  // slate  — informational, no risk implication
  },

  sentiment: {
    negative: "#ef4444",  // red
    neutral:  "#94a3b8",  // slate
    positive: "#22c55e",  // green
  },

  chart: {
    gridStroke:    "#2b303b",
    axisText:      "#8a919e",
    line:          "#c9a227",  // brand gold for trend lines
    tooltipBorder: "1px solid #2b303b",
  },

  pulse:      "#22c55e",
  foreground: "text-foreground",
  background: "bg-card",
  border:     "border-border",
} as const;

export const getRiskColor = (level: "critical" | "high" | "medium" | "low" | "info"): string =>
  colors.risk[level];

export const getSentimentColor = (sentiment: "negative" | "neutral" | "positive"): string =>
  colors.sentiment[sentiment];

/**
 * Maps a 0-100 composite score to a risk color.
 * Thresholds match the composite risk level calculation.
 */
export const getScoreColor = (score: number): string => {
  if (score >= 65) return colors.risk.critical;  // CRITICAL
  if (score >= 40) return colors.risk.high;       // HIGH
  if (score >= 15) return colors.risk.medium;     // ELEVATED
  return colors.risk.low;                         // NORMAL
};

/**
 * Mock dashboard data
 */

import { RiskTrendData, SentimentData, RiskCategory } from "@/types/dashboard";
import { colors } from "@/config/colors";

export const riskTrend: RiskTrendData[] = [
  { m: "Jan", v: 28 },
  { m: "Feb", v: 32 },
  { m: "Mar", v: 45 },
  { m: "Apr", v: 38 },
  { m: "May", v: 30 },
  { m: "Jun", v: 27 },
  { m: "Jul", v: 22 },
  { m: "Aug", v: 25 },
  { m: "Sep", v: 30 },
  { m: "Oct", v: 35 },
  { m: "Nov", v: 40 },
  { m: "Dec", v: 48 },
];

export const sentimentData: SentimentData[] = [
  { m: "Aug", Negative: 15, Neutral: 25, Positive: 18 },
  { m: "Sep", Negative: 22, Neutral: 30, Positive: 20 },
  { m: "Oct", Negative: 35, Neutral: 45, Positive: 25 },
  { m: "Nov", Negative: 18, Neutral: 20, Positive: 15 },
  { m: "Dec", Negative: 28, Neutral: 35, Positive: 22 },
];

export const riskCategories: RiskCategory[] = [
  { name: "Banking System", score: 74, delta: 5 },
  { name: "Foreign Exchange", score: 72, delta: 8 },
  { name: "Inflation / CPI", score: 58, delta: 3 },
  { name: "Liquidity", score: 61, delta: -2 },
  { name: "External Sector", score: 55, delta: -1 },
];

export interface LiveNewsItem {
  src: string;
  time: string;
  badge: string;
  level: "critical" | "high" | "medium" | "low" | "info";
  title: string;
  description: string;
  tags: string[];
}

export const liveNews: LiveNewsItem[] = [
  {
    src: "Reuters",
    time: "14 min ago",
    badge: "HIGH",
    level: "critical",
    title: "IMF raises concerns over sub-Saharan African currency pressures",
    description:
      "IMF report flags TZS vulnerability amid dollar strengthening cycle and hiking import costs.",
    tags: ["FX Risk"],
  },
  {
    src: "Bloomberg",
    time: "1h ago",
    badge: "MEDIUM",
    level: "medium",
    title:
      "Bank of Tanzania holds benchmark rate at 5.5% amid inflation concerns",
    description:
      "BoT monetary policy committee maintains rate citing controlled but elevated inflation outlook.",
    tags: ["monetary policy"],
  },
  {
    src: "World Bank",
    time: "3h ago",
    badge: "LOW",
    level: "low",
    title: "Tanzania's GDP growth projected at 5.2% for 2025 — World Bank",
    description:
      "Positive growth outlook supported by infrastructure spending and tourism recovery.",
    tags: ["Macro"],
  },
];

/**
 * News and article-related type definitions
 */

export type RiskLevel = "critical" | "high" | "medium" | "low" | "info";

export interface NewsArticle {
  level: RiskLevel;
  border: string;
  badge: string;
  badgeLevel: RiskLevel;
  title: string;
  body: string | null;
  src: string;
  sourceUrl: string;
  time: string;
  summaryUrl?: string;
}

export interface NewsItem {
  src: string;
  time: string;
  badge: string;
  level: RiskLevel;
  title: string;
}

export interface FilterOption {
  label: string;
  value: string;
}

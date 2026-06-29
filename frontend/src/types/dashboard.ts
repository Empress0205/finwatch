/**
 * Dashboard-related type definitions
 */

import { RiskLevel } from "./news";

export interface StatCard {
  label: string;
  value: React.ReactNode;
  sub: string;
  accent?: string;
}

export interface RiskTrendData {
  m: string;
  v: number;
  [key: string]: string | number;
}

export interface SentimentData {
  m: string;
  Negative: number;
  Neutral: number;
  Positive: number;
  [key: string]: string | number;
}

export interface RiskCategory {
  name: string;
  score: number;
  delta: number;
}

export interface DashboardMetric {
  label: string;
  value: string | number;
  subtitle: string;
  color?: string;
}

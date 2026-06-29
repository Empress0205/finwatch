/**
 * Mock news articles data
 */

import { NewsArticle } from "@/types/news";
import { colors } from "@/config/colors";

export const newsArticles: NewsArticle[] = [
  {
    level: "critical",
    border: colors.risk.critical,
    badge: "FX Risk",
    badgeLevel: "critical",
    title: "IMF raises concerns over sub-Saharan African currency pressures",
    body: "The International Monetary Fund warned that continued dollar strength and capital outflows are placing acute pressure on several sub-Saharan currencies, with implications for import-dependent economies including Tanzania.",
    src: "Reuters",
    sourceUrl: "https://www.reuters.com/",
    time: "14 min ago",
    summaryUrl: "#summary/imf-fxrisk",
  },
  {
    level: "high",
    border: colors.risk.high,
    badge: "Monetary Policy",
    badgeLevel: "info",
    title: "Bank of Tanzania holds benchmark rate at 5.5% amid inflation concerns",
    body: "The Monetary Policy Committee maintained the central bank rate at 5.5%, citing balanced risks between inflation pressures from imported goods and the need to sustain credit growth.",
    src: "Bloomberg",
    sourceUrl: "https://www.bloomberg.com/",
    time: "1h ago",
    summaryUrl: "#summary/bot-rate",

  },
  {
    level: "low",
    border: colors.risk.low,
    badge: "Macro",
    badgeLevel: "low",
    title: "Tanzania's GDP growth projected at 5.2% for 2025 - World Bank",
    body: "The World Bank's latest Africa Pulse report forecasts Tanzania's economy to expand 5.2% in 2025, driven by infrastructure investment, tourism recovery, and improved agricultural output.",
    src: "World Bank",
    sourceUrl: "https://www.worldbank.org/",
    time: "3h ago",
    summaryUrl: "#summary/wb-gdp",

  },
  {
    level: "medium",
    border: colors.risk.medium,
    badge: "Energy",
    badgeLevel: "medium",
    title: "Oil prices surge 8% on OPEC+ supply cut extension",
    body: "Brent crude jumped past $92/barrel after OPEC+ confirmed an extension of voluntary output cuts through Q2, raising concerns over imported inflation for net energy importers.",
    src: "Financial Times",
    sourceUrl: "https://www.ft.com/",
    time: "5h ago",
    summaryUrl: "#summary/opec-oil",

  },
  {
    level: "high",
    border: colors.risk.high,
    badge: "Banking Risk",
    badgeLevel: "high",
    title: "Kenya banking stress signals East African contagion risk",
    body: "Rising non-performing loans and tighter liquidity conditions in Kenya's banking sector are raising flags for cross-border exposure across the East African Community, including Tanzanian subsidiaries.",
    src: "African Business",
    sourceUrl: "https://www.african-business.com/",
    time: "7h ago",
    summaryUrl: "#summary/ke-banking",

  },
];

export const filterOptions = ["All", "Critical", "High", "Medium", "Low"] as const;

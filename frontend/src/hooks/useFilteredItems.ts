/**
 * Reusable hook for filtering items by risk level
 */

import { useMemo } from "react";
import { RiskLevel } from "@/types/news";

interface Filterable {
  level: RiskLevel;
}

/**
 * Filter items by risk level
 * @param items - Items to filter
 * @param activeFilter - Active filter level (or 'All' for no filter)
 * @returns Filtered items
 */
export const useFilteredItems = <T extends Filterable>(
  items: T[],
  activeFilter: string | "All",
): T[] => {
  return useMemo(() => {
    if (activeFilter === "All") return items;
    return items.filter((item) => item.level.toLowerCase() === activeFilter.toLowerCase());
  }, [items, activeFilter]);
};

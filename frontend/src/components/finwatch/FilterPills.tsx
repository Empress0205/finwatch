/**
 * Reusable filter pill component
 */

import { ReactNode } from "react";

interface FilterPillsProps {
  /** Array of filter options */
  options: readonly string[];
  /** Currently selected filter */
  active: string;
  /** Callback when filter changes */
  onChange: (filter: string) => void;
  /** Optional right-side content (count, etc.) */
  rightContent?: ReactNode;
  /** Optional count of visible items */
  visibleCount?: number;
  /** Optional total count */
  totalCount?: number;
}

/**
 * Component that renders filterable pills with visual feedback
 */
export const FilterPills = ({
  options,
  active,
  onChange,
  rightContent,
  visibleCount,
  totalCount,
}: FilterPillsProps) => {
  return (
    <div className="flex items-center gap-0 mb-4 border border-border flex-wrap rounded-2xl overflow-hidden w-full">
      {options.map((option) => (
        <button
          key={option}
          onClick={() => onChange(option)}
          className={`px-3.5 py-1.5 text-[10.5px] font-mono font-bold uppercase tracking-[0.12em] border-r border-border last:border-r-0 transition-colors ${
            active === option
              ? "bg-primary text-primary-foreground"
              : "bg-card text-muted-foreground hover:text-foreground hover:bg-muted/40"
          }`}
        >
          {option}
        </button>
      ))}

      {(rightContent || (visibleCount !== undefined && totalCount !== undefined)) && (
        <div className="ml-auto pl-4 pr-3 py-1.5 text-[10px] font-mono text-muted-foreground border-l border-border">
          {rightContent || `${visibleCount} / ${totalCount}`}
        </div>
      )}
    </div>
  );
};

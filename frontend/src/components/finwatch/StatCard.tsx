import { ReactNode } from "react";
import { Card } from "./AppLayout";

interface StatCardProps {
  label: string;
  value: ReactNode;
  subtitle: string;
  icon?: ReactNode;
  iconBg?: string;
  iconBorderColor?: string;
  accentColor?: string;
  trend?: "up" | "down" | "neutral";
  trendValue?: string;
  code?: string;
  critical?: boolean;
}

export const StatCard = ({
  label,
  value,
  subtitle,
  icon,
  iconBg = "rgba(255,255,255,0.06)",
  iconBorderColor = "rgba(255,255,255,0.10)",
  critical,
}: StatCardProps) => {
  return (
    <Card className="relative overflow-hidden transition-colors">
      <div className="p-4 flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          {/* Label */}
          <div className="text-[9px] font-bold tracking-[0.18em] uppercase text-muted-foreground mb-2">
            {label}
          </div>

          {/* Value */}
          <div className="text-[28px] leading-none font-bold tracking-tight font-mono tabular-nums text-foreground">
            {value}
          </div>

          {/* Subtitle */}
          <div className="mt-2 text-[11px] text-muted-foreground font-mono">
            {subtitle}
          </div>
        </div>

        {/* Icon */}
        {icon && (
          <div
            className="size-10 rounded-xl flex items-center justify-center shrink-0 mt-1 border"
            style={{ background: iconBg, borderColor: iconBorderColor }}
          >
            {icon}
          </div>
        )}
      </div>
    </Card>
  );
};

/**
 * Theme configuration for charts and UI components
 */

export const chartDefaults = {
  // Common margins for all charts
  margin: { top: 8, right: 12, bottom: 4, left: -10 },

  // Axis styling
  axisTick: {
    fontSize: 11,
    fill: "oklch(0.5 0.02 257)",
  },

  // Tooltip styling
  tooltipStyle: {
    fontSize: 12,
    borderRadius: 6,
    border: "1px solid oklch(0.92 0.008 250)",
  },

  // Grid styling
  gridStroke: "oklch(0.92 0.008 250)",
  gridStrokeDasharray: "3 3",
  gridVertical: false,

  // Line chart
  lineStroke: "oklch(0.62 0.13 75)",
  lineStrokeWidth: 2.25,
  lineDotRadius: 3,
  lineActiveDotRadius: 5,

  // Responsive container
  chartHeight: 280,
} as const;

export const componentDefaults = {
  // Card styling
  cardBorderRadius: "rounded-md",
  cardShadow: "shadow-sm",
  cardBorder: "border border-border",

  // Button styling
  buttonPadding: "px-3 py-1.5",
  buttonBorderWidth: "border-2",
  buttonRadius: "rounded-md",
  buttonFontSize: "text-sm",

  // Text sizing
  labelSmall: "text-[10.5px]",
  labelMedium: "text-[13px]",
  labelLarge: "text-base",
} as const;

export const spacing = {
  xs: "0.5",
  sm: "1",
  md: "3",
  lg: "4",
  xl: "6",
} as const;

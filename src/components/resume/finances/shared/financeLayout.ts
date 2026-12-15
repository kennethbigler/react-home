/** Shared surface for entry cards nested inside ExpandableCard paper. */
export const financeEntryCardSx = { bgcolor: "action.hover" } as const;

/** Toolbar row: actions left, optional controls right. */
export const financeToolbarSx = {
  my: 1.25,
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
} as const;

/** Right-side control cluster in a finance toolbar. */
export const financeToolbarControlsSx = {
  ml: "auto",
  alignItems: "center",
  flexWrap: "wrap",
} as const;

/** Nested toggle/input group inside a finance toolbar. */
export const financeToolbarGroupSx = {
  alignItems: "center",
  flexWrap: "wrap",
} as const;

/** Main chart column in Comp / Net Worth Graphs layouts. */
export const financeMainChartSize = {
  xs: 12,
  md: 6,
  lg: 8,
  xl: 9,
} as const;

/** Side/pie chart column in Comp / Net Worth Graphs layouts. */
export const financeSideChartSize = {
  xs: 12,
  md: 6,
  lg: 4,
  xl: 3,
} as const;

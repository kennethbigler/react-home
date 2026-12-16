import {
  amber,
  blue,
  cyan,
  deepOrange,
  indigo,
  lightGreen,
  orange,
  pink,
  purple,
  teal,
} from "@mui/material/colors";
import type { Theme } from "@mui/material/styles";
import type { ExpenseEntryColor } from "@/apis/budget";

/**
 * Category palette shared by the net worth charts.
 */
export const categoryChartColors: string[] = [
  lightGreen[500],
  orange[500],
  blue[500],
  purple[500],
  teal[500],
  pink[500],
  indigo[500],
  amber[700],
  cyan[500],
  deepOrange[500],
];

export const getCategoryColor = (index: number): string =>
  categoryChartColors[index % categoryChartColors.length];

/** Own-property lookup so names like "constructor" never hit Object.prototype. */
export const getOwnColor = (
  colors: Partial<Record<string, ExpenseEntryColor>>,
  key: string,
): ExpenseEntryColor | undefined =>
  Object.hasOwn(colors, key) ? colors[key] : undefined;

/** Named MUI palette color when set; otherwise the indexed chart palette. */
export const resolveCategoryChartColor = (
  theme: Theme,
  category: string,
  index: number,
  colors: Partial<Record<string, ExpenseEntryColor>> = {},
): string => {
  const named = getOwnColor(colors, category);
  return named ? theme.palette[named].main : getCategoryColor(index);
};

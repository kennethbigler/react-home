import { getCategoryColor } from "@/components/resume/finances/shared/chartPalette";

export const buildNetWorthBreakdownPieData = (
  categories: string[],
  amounts: Record<string, number>,
  hiddenCategories: ReadonlySet<string> = new Set(),
  resolveColor: (name: string, index: number) => string = (_name, index) =>
    getCategoryColor(index),
) =>
  categories
    .map((name, i) => ({
      name,
      y: Math.max(0, amounts[name] ?? 0),
      // Color by full sorted-category index / named color so it matches the
      // area chart even when zero-value slices are included in the pie.
      color: resolveColor(name, i),
    }))
    .filter(({ name }) => !hiddenCategories.has(name));

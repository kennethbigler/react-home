import type { ExpenseEntryColor } from "@/apis/budget";
import persistentAtom from "./storage";

export interface StockState {
  [key: string]: number;
}

/** Optional palette color per stock ticker. */
export type StockColors = Partial<Record<string, ExpenseEntryColor>>;

const stockAtom = persistentAtom<StockState>("stockAtom", {});

export const stockColorsAtom = persistentAtom<StockColors>(
  "stockColorsAtom",
  {},
);

export default stockAtom;

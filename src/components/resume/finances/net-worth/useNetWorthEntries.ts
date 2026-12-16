import { useMemo } from "react";
import { useAtom } from "jotai";
import {
  type NetWorthCalcEntry,
  type NetWorthCategoryColors,
  type NetWorthEntry,
  mergeNetWorthCategoryAmounts,
  netWorthAtom,
  netWorthCategoriesAtom,
  netWorthCategoryColorsAtom,
  netWorthRead,
  syncNetWorthEntryAmounts,
} from "@/jotai/net-worth-atom";
import useFinanceEntries, {
  type FinanceEntriesState,
} from "../shared/useFinanceEntries";
import type { CategoryMerge } from "./resolveCategoryMerges";
import { sortCategoriesByFinalEntry } from "./sortCategories";

interface NetWorthEntriesState extends FinanceEntriesState<
  NetWorthEntry,
  NetWorthCalcEntry
> {
  /** Categories sorted by the latest entry's amounts (largest first). */
  categories: string[];
  categoryColors: NetWorthCategoryColors;
  /**
   * Color-only recovery after a partial save. Never touches entries or the
   * category list; ignores colors for categories that no longer exist.
   */
  saveCategoryColors: (nextColors: NetWorthCategoryColors) => void;
  /** Persists renamed/merged categories and re-syncs entry amounts. */
  saveCategories: (
    nextCategories: string[],
    mappings: { name: string; previousName?: string }[],
    merges: CategoryMerge[],
    nextColors: NetWorthCategoryColors,
  ) => void;
}

/** Entries/categories were saved, but writing the colors failed. */
export class CategoryColorSaveError extends Error {
  constructor(options?: ErrorOptions) {
    super("Categories saved, but colors could not be saved.", options);
    this.name = "CategoryColorSaveError";
  }
}

/** Net worth entries, categories, and CRUD actions. */
const useNetWorthEntries = (): NetWorthEntriesState => {
  const financeEntries = useFinanceEntries(netWorthAtom, netWorthRead);
  const { entries, persistEntries } = financeEntries;
  const [rawCategories, setCategories] = useAtom(netWorthCategoriesAtom);
  const [categoryColors, setCategoryColors] = useAtom(
    netWorthCategoryColorsAtom,
  );

  const categories = useMemo(
    () => sortCategoriesByFinalEntry(rawCategories, entries),
    [rawCategories, entries],
  );

  const saveCategories = (
    nextCategories: string[],
    mappings: { name: string; previousName?: string }[],
    merges: CategoryMerge[],
    nextColors: NetWorthCategoryColors,
  ) => {
    const merged = mergeNetWorthCategoryAmounts(entries, merges);
    setCategories(nextCategories);
    // Entries must follow the renames before colors are written, so a color
    // write failure never leaves entries keyed by stale category names.
    persistEntries(syncNetWorthEntryAmounts(merged, mappings));
    try {
      setCategoryColors(nextColors);
    } catch (cause) {
      throw new CategoryColorSaveError({ cause });
    }
  };

  const saveCategoryColors = (nextColors: NetWorthCategoryColors) => {
    setCategoryColors(
      Object.fromEntries(
        Object.entries(nextColors).filter(([name]) =>
          rawCategories.includes(name),
        ),
      ),
    );
  };

  return {
    ...financeEntries,
    saveCategoryColors,
    categories,
    categoryColors,
    saveCategories,
  };
};

export default useNetWorthEntries;

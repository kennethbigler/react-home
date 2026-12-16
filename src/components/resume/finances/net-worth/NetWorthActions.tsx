import { useState } from "react";
import { Button, Grid, Stack } from "@mui/material";
import type {
  NetWorthCategoryColors,
  NetWorthEntry,
} from "@/jotai/net-worth-atom";
import type { EntryDialogState } from "../shared/useEntryDialog";
import { financeToolbarSx } from "../shared/financeLayout";
import NetWorthEntryDialog from "./NetWorthEntryDialog";
import CategoriesDialog, { type CategoryMerge } from "./CategoriesDialog";

interface NetWorthActionsProps {
  entries: NetWorthEntry[];
  categories: string[];
  categoryColors: NetWorthCategoryColors;
  entryDialog: EntryDialogState;
  saveEntry: (entry: NetWorthEntry) => void;
  removeEntry: () => void;
  saveCategories: (
    nextCategories: string[],
    mappings: { name: string; previousName?: string }[],
    merges: CategoryMerge[],
    nextColors: NetWorthCategoryColors,
  ) => void;
  saveCategoryColors: (nextColors: NetWorthCategoryColors) => void;
}

const NetWorthActions = ({
  entries,
  categories,
  categoryColors,
  entryDialog,
  saveEntry,
  removeEntry,
  saveCategories,
  saveCategoryColors,
}: NetWorthActionsProps) => {
  const [openCategories, setOpenCategories] = useState(false);
  const closeCategoriesModal = () => setOpenCategories(false);
  const openCategoriesModal = () => setOpenCategories(true);

  const handleSaveCategories = (
    nextCategories: string[],
    mappings: { name: string; previousName?: string }[],
    merges: CategoryMerge[],
    nextColors: NetWorthCategoryColors,
  ) => {
    saveCategories(nextCategories, mappings, merges, nextColors);
    closeCategoriesModal();
  };

  const handleSaveColors = (nextColors: NetWorthCategoryColors) => {
    saveCategoryColors(nextColors);
    closeCategoriesModal();
  };

  const isEditingEntry = entryDialog.editIdx !== -1;

  return (
    <>
      <Grid size={12}>
        <Stack direction="row" spacing={1} sx={financeToolbarSx}>
          <Button
            onClick={entryDialog.openNew}
            disabled={categories.length === 0}
          >
            + Entry
          </Button>
          <Button onClick={openCategoriesModal}>Set Categories</Button>
        </Stack>
      </Grid>
      {openCategories ? (
        <CategoriesDialog
          open={openCategories}
          categories={categories}
          categoryColors={categoryColors}
          hasEntries={entries.length > 0}
          onClose={closeCategoriesModal}
          onSave={handleSaveCategories}
          onSaveColors={handleSaveColors}
        />
      ) : null}
      {entryDialog.open ? (
        <NetWorthEntryDialog
          key={entryDialog.editIdx === -1 ? "new" : entryDialog.editIdx}
          open={entryDialog.open}
          entry={isEditingEntry ? entries[entryDialog.editIdx] : undefined}
          entries={entries}
          categories={categories}
          onClose={entryDialog.close}
          addEntry={saveEntry}
          onDelete={isEditingEntry ? removeEntry : undefined}
        />
      ) : null}
    </>
  );
};

export default NetWorthActions;

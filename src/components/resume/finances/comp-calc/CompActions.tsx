import { Button, Grid, Stack } from "@mui/material";
import type { CompEntry } from "@/jotai/comp-calc-atom";
import type { EntryDialogState } from "../shared/useEntryDialog";
import { financeToolbarSx } from "../shared/financeLayout";
import CompEntryDialog from "./CompEntryDialog";
import StockDialog from "./StockDialog";
import StockDisplay from "./StockDisplay";
import useStockEntries from "./useStockEntries";

interface CompActionsProps {
  compEntries: CompEntry[];
  entryDialog: EntryDialogState;
  saveCompEntry: (entry: CompEntry) => void;
  removeCompEntry: () => void;
}

const CompActions = ({
  compEntries,
  entryDialog,
  saveCompEntry,
  removeCompEntry,
}: CompActionsProps) => {
  const {
    stockEntries,
    stockColors,
    openStock,
    editStockTick,
    openNewStock,
    openEditStock,
    closeStockModal,
    addStockEntry,
    removeStockEntry,
  } = useStockEntries();

  const isEditingEntry = entryDialog.editIdx !== -1;

  return (
    <>
      <Grid size={12}>
        <Stack direction="row" spacing={2} useFlexGap sx={financeToolbarSx}>
          <Stack direction="row" spacing={1}>
            <Button onClick={entryDialog.openNew}>+ Entry</Button>
            <Button onClick={openNewStock}>+ Stock</Button>
          </Stack>
          <StockDisplay
            stockEntries={stockEntries}
            stockColors={stockColors}
            openStockModal={openEditStock}
          />
        </Stack>
      </Grid>
      {openStock ? (
        <StockDialog
          key={editStockTick || "new"}
          open={openStock}
          price={editStockTick ? stockEntries[editStockTick] : undefined}
          stock={editStockTick}
          color={editStockTick ? stockColors[editStockTick] : undefined}
          onClose={closeStockModal}
          addStockEntry={addStockEntry}
          removeStockEntry={removeStockEntry}
        />
      ) : null}
      {entryDialog.open ? (
        <CompEntryDialog
          key={entryDialog.editIdx === -1 ? "new" : entryDialog.editIdx}
          open={entryDialog.open}
          compEntry={
            isEditingEntry ? compEntries[entryDialog.editIdx] : undefined
          }
          onClose={entryDialog.close}
          addCompEntry={saveCompEntry}
          onDelete={isEditingEntry ? removeCompEntry : undefined}
        />
      ) : null}
    </>
  );
};

export default CompActions;

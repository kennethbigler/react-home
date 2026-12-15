import { useState, type ChangeEvent } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
import type { NetWorthEntry } from "@/jotai/net-worth-atom";
import ConfirmDeleteDialog from "../shared/ConfirmDeleteDialog";
import MonthYearSelect from "../shared/MonthYearSelect";
import dialogFieldA11y from "../shared/dialogFieldA11y";
import dialogTextFieldProps from "../shared/dialogTextFieldProps";
import {
  parseNumericInput,
  toNumber,
  type NumericValue,
} from "../shared/numericInput";
import useConfirmDelete from "../shared/useConfirmDelete";
import useMonthYear from "../shared/useMonthYear";

const VALIDATION_ERROR_ID = "net-worth-entry-validation-error";

interface NetWorthEntryDialogProps {
  open: boolean;
  entry?: NetWorthEntry;
  entries?: NetWorthEntry[];
  categories: string[];
  onClose: () => void;
  addEntry: (n: NetWorthEntry) => void;
  onDelete?: () => void;
}

const NetWorthEntryDialog = ({
  open,
  entry,
  entries = [],
  categories,
  onClose,
  addEntry,
  onDelete,
}: NetWorthEntryDialogProps) => {
  const [error, setError] = useState("");
  const [invalidCategories, setInvalidCategories] = useState<string[]>([]);
  const confirmDelete = useConfirmDelete(() => onDelete?.());

  const clearValidation = () => {
    setError("");
    setInvalidCategories([]);
  };

  const monthYear = useMonthYear(entry?.entryDate, clearValidation);
  const [amounts, setAmounts] = useState<Record<string, NumericValue>>(() => {
    const initial: Record<string, NumericValue> = {};
    categories.forEach((category) => {
      initial[category] = entry?.amounts[category] ?? 0;
    });
    return initial;
  });

  const handleAmountChange =
    (category: string) => (e: ChangeEvent<HTMLInputElement>) => {
      const next = parseNumericInput(e.target.value);
      setAmounts((prev) => ({
        ...prev,
        [category]: next,
      }));
      clearValidation();
    };

  const handleSubmit = () => {
    const { entryDate } = monthYear;
    if (
      entries.some(
        (existingEntry) =>
          existingEntry !== entry && existingEntry.entryDate === entryDate,
      )
    ) {
      setError("A net worth entry already exists for this month.");
      return;
    }

    const negativeCategories = categories.filter((category) => {
      const value = amounts[category];
      return typeof value === "number" && value < 0;
    });
    if (negativeCategories.length > 0) {
      setInvalidCategories(negativeCategories);
      setError("Amounts must be zero or greater.");
      return;
    }

    const nextAmounts: Record<string, number> = {};
    categories.forEach((category) => {
      nextAmounts[category] = toNumber(amounts[category]);
    });

    addEntry({
      entryDate,
      amounts: nextAmounts,
    });
  };

  return (
    <>
      <Dialog open={open} onClose={onClose}>
        <DialogTitle>{entry ? "Edit" : "New"} Net Worth Entry</DialogTitle>
        <DialogContent>
          <MonthYearSelect
            idPrefix="net-worth"
            month={monthYear.month}
            year={monthYear.year}
            onMonthChange={monthYear.handleMonthChange}
            onYearChange={monthYear.handleYearChange}
          />
          {categories.map((category) => {
            const isInvalid = invalidCategories.includes(category);

            return (
              <TextField
                key={category}
                label={category}
                value={amounts[category]}
                type="number"
                onChange={handleAmountChange(category)}
                {...dialogTextFieldProps}
                {...dialogFieldA11y(isInvalid, VALIDATION_ERROR_ID, {
                  input: { startAdornment: "$" },
                })}
              />
            );
          })}
          {error ? (
            <Alert
              id={VALIDATION_ERROR_ID}
              severity="error"
              sx={{ marginTop: 1 }}
            >
              {error}
            </Alert>
          ) : null}
        </DialogContent>
        <DialogActions>
          {entry && onDelete ? (
            <Button onClick={confirmDelete.request} color="error">
              Delete
            </Button>
          ) : null}
          <Button onClick={onClose}>Cancel</Button>
          <Button type="button" onClick={handleSubmit}>
            {entry ? "Update" : "Add"}
          </Button>
        </DialogActions>
      </Dialog>
      <ConfirmDeleteDialog
        open={confirmDelete.open}
        title="Delete net worth entry?"
        description="This net worth entry will be permanently deleted."
        confirmLabel="Delete entry"
        onCancel={confirmDelete.cancel}
        onConfirm={confirmDelete.confirm}
      />
    </>
  );
};

export default NetWorthEntryDialog;

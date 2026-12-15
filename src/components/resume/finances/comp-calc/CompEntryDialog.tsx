import { useState, type ChangeEvent } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  TextField,
} from "@mui/material";
import type { CompEntry } from "@/jotai/comp-calc-atom";
import ConfirmDeleteDialog from "../shared/ConfirmDeleteDialog";
import MonthYearSelect from "../shared/MonthYearSelect";
import dialogFieldA11y from "../shared/dialogFieldA11y";
import dialogTextFieldProps from "../shared/dialogTextFieldProps";
import useConfirmDelete from "../shared/useConfirmDelete";
import useMonthYear from "../shared/useMonthYear";
import {
  parseNumericInput,
  toNumber,
  type NumericValue,
} from "../shared/numericInput";

const VALIDATION_ERROR_ID = "comp-entry-validation-error";

type CompError = "value" | "duration" | "ticker";

const ERROR_MESSAGES: Record<CompError, string> = {
  value: "Compensation values must be zero or greater.",
  duration: "Grant duration must be greater than zero.",
  ticker: "Enter a stock ticker when grant quantity is greater than zero.",
};

interface CompEntryDialogProps {
  open: boolean;
  compEntry?: CompEntry;
  onClose: () => void;
  addCompEntry: (n: CompEntry) => void;
  onDelete?: () => void;
}

const CompEntryDialog = ({
  open,
  compEntry,
  onClose,
  addCompEntry,
  onDelete,
}: CompEntryDialogProps) => {
  const monthYear = useMonthYear(compEntry?.entryDate);
  const [salary, setSalary] = useState<NumericValue>(compEntry?.salary ?? 0);
  const [bonus, setBonus] = useState<NumericValue>(compEntry?.bonus ?? 0);
  const [stockTick, setStockTick] = useState(compEntry?.stockTick ?? "");
  const [priceThen, setPriceThen] = useState<NumericValue>(
    compEntry?.priceThen ?? 0,
  );
  const [grantDuration, setGrantDuration] = useState<NumericValue>(
    compEntry?.grantDuration ?? 4,
  );
  const [grantQty, setGrantQty] = useState<NumericValue>(
    compEntry?.grantQty ?? 0,
  );
  const [error, setError] = useState<CompError | null>(null);
  const confirmDelete = useConfirmDelete(() => onDelete?.());

  const handleChange =
    (setValue: (n: NumericValue) => void) =>
    (e: ChangeEvent<HTMLInputElement>) => {
      setValue(parseNumericInput(e.target.value));
      setError(null);
    };
  const handleStockTick = (e: ChangeEvent<HTMLInputElement>) => {
    setStockTick(e.target.value);
    setError(null);
  };

  const handleSubmit = () => {
    if (
      [salary, bonus, priceThen, grantQty].some(
        (value) => typeof value === "number" && value < 0,
      )
    ) {
      setError("value");
      return;
    }
    if (toNumber(grantDuration) <= 0) {
      setError("duration");
      return;
    }
    if (toNumber(grantQty) > 0 && !stockTick.trim()) {
      setError("ticker");
      return;
    }

    addCompEntry({
      entryDate: monthYear.entryDate,
      salary: toNumber(salary),
      bonus: toNumber(bonus),
      stockTick: stockTick.trim().toUpperCase(),
      priceThen: toNumber(priceThen),
      grantDuration: toNumber(grantDuration),
      grantQty: toNumber(grantQty),
    });
  };

  const isCompValueError = error === "value";
  const isGrantDurationError = error === "duration";
  const isStockTickError = error === "ticker";

  const moneySlotProps = { input: { startAdornment: "$" } };

  return (
    <>
      <Dialog open={open} onClose={onClose}>
        <DialogTitle>{compEntry ? "Edit" : "New"} Comp Entry</DialogTitle>
        <DialogContent>
          <MonthYearSelect
            idPrefix="comp-entry"
            month={monthYear.month}
            year={monthYear.year}
            onMonthChange={monthYear.handleMonthChange}
            onYearChange={monthYear.handleYearChange}
          />
          <TextField
            label="Salary"
            value={salary}
            type="number"
            onChange={handleChange(setSalary)}
            {...dialogTextFieldProps}
            {...dialogFieldA11y(
              isCompValueError,
              VALIDATION_ERROR_ID,
              moneySlotProps,
            )}
          />
          <TextField
            label="Bonus"
            value={bonus}
            type="number"
            onChange={handleChange(setBonus)}
            {...dialogTextFieldProps}
            {...dialogFieldA11y(
              isCompValueError,
              VALIDATION_ERROR_ID,
              moneySlotProps,
            )}
          />
          <DialogContentText variant="h6" component="h4" sx={{ marginTop: 7 }}>
            Stock
          </DialogContentText>
          <TextField
            label="Stock Ticker"
            value={stockTick}
            onChange={handleStockTick}
            {...dialogTextFieldProps}
            {...dialogFieldA11y(isStockTickError, VALIDATION_ERROR_ID)}
          />
          <TextField
            label="Grant Quantity"
            value={grantQty}
            type="number"
            onChange={handleChange(setGrantQty)}
            {...dialogTextFieldProps}
            {...dialogFieldA11y(isCompValueError, VALIDATION_ERROR_ID)}
          />
          <TextField
            label="Grant Duration"
            value={grantDuration}
            type="number"
            onChange={handleChange(setGrantDuration)}
            {...dialogTextFieldProps}
            {...dialogFieldA11y(isGrantDurationError, VALIDATION_ERROR_ID)}
          />
          <TextField
            label="Stock Price Then"
            value={priceThen}
            type="number"
            onChange={handleChange(setPriceThen)}
            {...dialogTextFieldProps}
            {...dialogFieldA11y(
              isCompValueError,
              VALIDATION_ERROR_ID,
              moneySlotProps,
            )}
          />
          {error ? (
            <Alert
              id={VALIDATION_ERROR_ID}
              severity="error"
              sx={{ marginTop: 1 }}
            >
              {ERROR_MESSAGES[error]}
            </Alert>
          ) : null}
        </DialogContent>
        <DialogActions>
          {compEntry && onDelete ? (
            <Button onClick={confirmDelete.request} color="error">
              Delete
            </Button>
          ) : null}
          <Button onClick={onClose}>Cancel</Button>
          <Button type="button" onClick={handleSubmit}>
            {compEntry ? "Update" : "Add"}
          </Button>
        </DialogActions>
      </Dialog>
      <ConfirmDeleteDialog
        open={confirmDelete.open}
        title="Delete compensation entry?"
        description="This compensation entry will be permanently deleted."
        confirmLabel="Delete entry"
        onCancel={confirmDelete.cancel}
        onConfirm={confirmDelete.confirm}
      />
    </>
  );
};

export default CompEntryDialog;

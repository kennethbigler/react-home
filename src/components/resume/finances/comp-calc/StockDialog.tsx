import { useState, type ChangeEvent } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
import type { ExpenseEntryColor } from "@/apis/budget";
import ColorSelect from "../shared/ColorSelect";
import ConfirmDeleteDialog from "../shared/ConfirmDeleteDialog";
import dialogFieldA11y from "../shared/dialogFieldA11y";
import dialogTextFieldProps from "../shared/dialogTextFieldProps";
import { parseNumericInput, toNumber } from "../shared/numericInput";
import useConfirmDelete from "../shared/useConfirmDelete";

const VALIDATION_ERROR_ID = "stock-dialog-validation-error";
const STOCK_ERROR = "Enter a stock ticker.";
const PRICE_ERROR = "Stock price must be zero or greater.";

type FieldError = "stock" | "price";

interface StockDialogProps {
  open: boolean;
  price?: number;
  stock?: string;
  color?: ExpenseEntryColor;
  onClose: () => void;
  addStockEntry: (s: string, n: number, color?: ExpenseEntryColor) => void;
  removeStockEntry: (s: string) => () => void;
}

const StockDialog = ({
  open,
  price: exPrice,
  stock: exStock,
  color: exColor,
  onClose,
  addStockEntry,
  removeStockEntry,
}: StockDialogProps) => {
  const [price, setPrice] = useState(exPrice || 0);
  const [stock, setStock] = useState(exStock || "");
  const [color, setColor] = useState<ExpenseEntryColor | undefined>(exColor);
  const [fieldError, setFieldError] = useState<FieldError | null>(null);
  const confirmDelete = useConfirmDelete(() => {
    if (exStock) {
      removeStockEntry(exStock)();
    }
  });

  const errorMessage =
    fieldError === "stock"
      ? STOCK_ERROR
      : fieldError === "price"
        ? PRICE_ERROR
        : "";

  const handleStockChange = (e: ChangeEvent<HTMLInputElement>) => {
    setStock(e.target.value);
    if (fieldError === "stock") setFieldError(null);
  };

  const handlePriceChange = (e: ChangeEvent<HTMLInputElement>) => {
    setPrice(toNumber(parseNumericInput(e.target.value)));
    if (fieldError === "price") setFieldError(null);
  };

  const handleSubmit = () => {
    const normalizedStock = stock.trim().toUpperCase();
    if (!normalizedStock) {
      setFieldError("stock");
      return;
    }
    if (price < 0) {
      setFieldError("price");
      return;
    }

    addStockEntry(normalizedStock, price, color);
  };

  return (
    <>
      <Dialog open={open} onClose={onClose}>
        <DialogTitle>{exStock ? "Edit" : "New"} Stock Entry</DialogTitle>
        <DialogContent>
          <Box sx={{ mt: "5px" }}>
            <TextField
              label="Stock"
              value={stock}
              onChange={handleStockChange}
              {...dialogTextFieldProps}
              {...dialogFieldA11y(fieldError === "stock", VALIDATION_ERROR_ID)}
            />
            <TextField
              label="Price Now"
              value={price}
              type="number"
              onChange={handlePriceChange}
              {...dialogTextFieldProps}
              {...dialogFieldA11y(fieldError === "price", VALIDATION_ERROR_ID, {
                input: { startAdornment: "$" },
              })}
            />
            <ColorSelect value={color} onChange={setColor} />
            {errorMessage ? (
              <Alert id={VALIDATION_ERROR_ID} severity="error">
                {errorMessage}
              </Alert>
            ) : null}
          </Box>
        </DialogContent>
        <DialogActions>
          {exStock ? (
            <Button onClick={confirmDelete.request} color="error">
              Delete stock entry
            </Button>
          ) : null}
          <Button onClick={onClose}>Cancel</Button>
          <Button type="button" onClick={handleSubmit}>
            {exStock ? "Update" : "Add"}
          </Button>
        </DialogActions>
      </Dialog>
      <ConfirmDeleteDialog
        open={confirmDelete.open}
        title="Delete stock entry?"
        description="This stock entry will be permanently deleted."
        confirmLabel="Delete entry"
        onCancel={confirmDelete.cancel}
        onConfirm={confirmDelete.confirm}
      />
    </>
  );
};

export default StockDialog;

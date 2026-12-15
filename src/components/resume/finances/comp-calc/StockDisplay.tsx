import { Chip, Stack } from "@mui/material";
import usDollar from "@/apis/usDollar";
import type { StockColors, StockState } from "@/jotai/stock-atom";

interface StockEntryProps {
  stockEntries: StockState;
  stockColors: StockColors;
  openStockModal: (s: string) => () => void;
}

const StockDisplay = ({
  stockEntries,
  stockColors,
  openStockModal,
}: StockEntryProps) => (
  <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: "wrap" }}>
    {Object.keys(stockEntries).map((stockKey) => {
      const label = `${stockKey}: ${usDollar.format(stockEntries[stockKey])}`;
      return (
        <Chip
          key={stockKey}
          color={stockColors[stockKey] ?? "default"}
          label={label}
          aria-label={`Edit ${label}`}
          onClick={openStockModal(stockKey)}
          sx={{ fontWeight: "bold" }}
        />
      );
    })}
  </Stack>
);

export default StockDisplay;

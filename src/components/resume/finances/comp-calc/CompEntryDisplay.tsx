import { useAtomValue } from "jotai";
import { Grid, Typography } from "@mui/material";
import { stockColorsAtom } from "@/jotai/stock-atom";
import type { CompCalcEntry, CompEntry } from "@/jotai/comp-calc-atom";
import CompEntryCard from "./CompEntryCard";

interface CompEntryDisplayProps {
  compEntries: CompEntry[];
  compCalcEntries: CompCalcEntry[];
  onClick: (i: number) => () => void;
}

const CompEntryDisplay = ({
  compEntries,
  compCalcEntries,
  onClick,
}: CompEntryDisplayProps) => {
  const stockColors = useAtomValue(stockColorsAtom);
  return (
    <Grid container spacing={1} size={12}>
      <Grid size={12}>
        <Typography id="adjusted-stock-note">
          * values use the latest stock price shown above.
        </Typography>
      </Grid>
      {compEntries
        .map((compEntry, i) => (
          <CompEntryCard
            compEntry={compEntry}
            compCalcEntry={compCalcEntries[i]}
            compEntryCount={compEntries.length}
            stockColor={
              compEntry.stockTick ? stockColors[compEntry.stockTick] : undefined
            }
            adjustedValueDescriptionId="adjusted-stock-note"
            onClick={onClick(i)}
            key={`${compEntry.entryDate}-${i}`}
          />
        ))
        .toReversed()}
    </Grid>
  );
};

export default CompEntryDisplay;

import { Grid } from "@mui/material";
import type {
  NetWorthCalcEntry,
  NetWorthCategoryColors,
  NetWorthEntry,
} from "@/jotai/net-worth-atom";
import NetWorthEntryCard from "./NetWorthEntryCard";

interface NetWorthEntryDisplayProps {
  entries: NetWorthEntry[];
  calcEntries: NetWorthCalcEntry[];
  categories: string[];
  categoryColors?: NetWorthCategoryColors;
  onClick: (i: number) => () => void;
}

const NetWorthEntryDisplay = ({
  entries,
  calcEntries,
  categories,
  categoryColors,
  onClick,
}: NetWorthEntryDisplayProps) => (
  <Grid container spacing={1} size={12}>
    {entries
      .map((entry, i) => (
        <NetWorthEntryCard
          entry={entry}
          calcEntry={calcEntries[i]}
          categories={categories}
          categoryColors={categoryColors}
          onClick={onClick(i)}
          // Entry dates are unique (enforced by the entry dialog).
          key={entry.entryDate}
        />
      ))
      .toReversed()}
  </Grid>
);

export default NetWorthEntryDisplay;

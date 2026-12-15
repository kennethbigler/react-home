import { Grid } from "@mui/material";
import type {
  NetWorthCalcEntry,
  NetWorthCategoryColors,
  NetWorthEntry,
} from "@/jotai/net-worth-atom";
import { guardChart } from "@/components/common/highcharts/guardChart";
import {
  financeMainChartSize,
  financeSideChartSize,
} from "@/components/resume/finances/shared/financeLayout";
import usePointSelection from "@/components/resume/finances/shared/usePointSelection";

const NetWorthChart = guardChart(() => import("./NetWorthGraph"));
const BreakdownChart = guardChart(() => import("./BreakdownGraph"));

interface GraphsProps {
  entries: NetWorthEntry[];
  calcEntries: NetWorthCalcEntry[];
  /** Already sorted by final-entry amounts (largest first). */
  categories: string[];
  categoryColors?: NetWorthCategoryColors;
}

const EMPTY_AMOUNTS: Record<string, number> = {};

const Graphs = ({
  entries,
  calcEntries,
  categories,
  categoryColors = {},
}: GraphsProps) => {
  const { safeStartIdx, pieIdx, handlePointSelect } = usePointSelection(
    entries.length - 1,
  );

  return (
    <Grid container>
      <Grid size={financeMainChartSize}>
        <NetWorthChart
          startIdx={safeStartIdx}
          entries={entries}
          calcEntries={calcEntries}
          categories={categories}
          categoryColors={categoryColors}
          onPointSelect={handlePointSelect}
        />
      </Grid>
      <Grid size={financeSideChartSize}>
        <BreakdownChart
          categories={categories}
          amounts={entries[pieIdx]?.amounts ?? EMPTY_AMOUNTS}
          categoryColors={categoryColors}
        />
      </Grid>
    </Grid>
  );
};

export default Graphs;

import { Grid } from "@mui/material";
import type { CompCalcEntry, CompEntry } from "@/jotai/comp-calc-atom";
import { guardChart } from "@/components/common/highcharts/guardChart";
import {
  financeMainChartSize,
  financeSideChartSize,
} from "@/components/resume/finances/shared/financeLayout";
import usePointSelection from "@/components/resume/finances/shared/usePointSelection";

const CompChart = guardChart(() => import("./CompGraph"));
const BreakdownChart = guardChart(() => import("./BreakdownGraph"));

interface GraphsProps {
  compCalcEntries: CompCalcEntry[];
  compEntries: CompEntry[];
}

const Graphs = ({ compEntries, compCalcEntries }: GraphsProps) => {
  const { safeStartIdx, pieIdx, handlePointSelect } = usePointSelection(
    compEntries.length - 1,
  );

  if (compEntries.length === 0 || compCalcEntries.length === 0) {
    return null;
  }

  const { stock, stockAdj } = compCalcEntries[pieIdx];
  const { bonus, salary } = compEntries[pieIdx];

  return (
    <Grid container>
      <Grid size={financeMainChartSize}>
        <CompChart
          startIdx={safeStartIdx}
          compCalcEntries={compCalcEntries}
          compEntries={compEntries}
          onPointSelect={handlePointSelect}
        />
      </Grid>
      <Grid size={financeSideChartSize}>
        <BreakdownChart
          stock={stockAdj || stock}
          bonus={bonus}
          salary={salary}
        />
      </Grid>
    </Grid>
  );
};

export default Graphs;

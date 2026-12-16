import { memo } from "react";
import { useTheme } from "@mui/material/styles";
import type { ExpenseEntryColor } from "@/apis/budget";
import BreakdownPie from "@/components/resume/finances/shared/BreakdownPie";
import { BONUS, SALARY, STOCK, getCompSeriesColors } from "./compGraphHelpers";

interface BreakdownChartProps {
  bonus: number;
  salary: number;
  stock: number;
  /** Named MUI color for the selected entry's stock ticker, if set. */
  stockColor?: ExpenseEntryColor;
}

const BreakdownChart = memo(
  ({ bonus, salary, stock, stockColor }: BreakdownChartProps) => {
    const theme = useTheme();
    const stockHex = stockColor ? theme.palette[stockColor].main : undefined;
    const colors = getCompSeriesColors(theme, stockHex);

    const data = [
      {
        name: "Stock",
        y: Math.max(0, stock),
        color: colors[STOCK],
      },
      {
        name: "Bonus",
        y: Math.max(0, bonus),
        color: colors[BONUS],
      },
      {
        name: "Salary",
        y: Math.max(0, salary),
        color: colors[SALARY],
      },
    ];

    return <BreakdownPie title="Comp Breakdown" data={data} colors={colors} />;
  },
);

BreakdownChart.displayName = "BreakdownChart";

export default BreakdownChart;

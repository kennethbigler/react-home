import { useMemo } from "react";
import type { Highcharts } from "@highcharts/react";
import { AreaSeries } from "@highcharts/react/series/Area";
import { SplineSeries } from "@highcharts/react/series/Spline";
import { useAtomValue } from "jotai";
import { useTheme } from "@mui/material/styles";
import type { CompCalcEntry, CompEntry } from "@/jotai/comp-calc-atom";
import { stockColorsAtom } from "@/jotai/stock-atom";
import useChartRemountKey from "@/components/common/highcharts/useChartRemountKey";
import { useChartTextColor } from "@/components/common/highcharts/useChartTextColor";
import FinanceAreaChart from "@/components/resume/finances/shared/FinanceAreaChart";
import {
  BONUS,
  INFL,
  SALARY,
  STOCK,
  TOTAL,
  buildCompChartData,
  getCompSeriesColors,
  formatCompTooltip,
} from "./compGraphHelpers";

interface CompChartProps {
  startIdx: number;
  compCalcEntries: CompCalcEntry[];
  compEntries: CompEntry[];
  onPointSelect: (index: number) => void;
}

const CompChart = ({
  startIdx,
  compCalcEntries,
  compEntries,
  onPointSelect,
}: CompChartProps) => {
  const theme = useTheme();
  const textColor = useChartTextColor();
  const stockColors = useAtomValue(stockColorsAtom);
  const latestTick = compEntries.at(-1)?.stockTick;
  const stockNamed = latestTick ? stockColors[latestTick] : undefined;
  const stockHex = stockNamed ? theme.palette[stockNamed].main : undefined;
  const colors = getCompSeriesColors(theme, stockHex);

  const remountKey = useChartRemountKey(
    compEntries,
    compCalcEntries,
    stockNamed,
  );

  const compChartData = useMemo(
    () => buildCompChartData(startIdx, compCalcEntries, compEntries),
    [compEntries, compCalcEntries, startIdx],
  );

  const tooltipFormatter =
    useMemo((): Highcharts.TooltipFormatterCallbackFunction => {
      const finalInflationValue = compChartData[INFL].at(-1)?.[1];

      return function (this: Highcharts.Point) {
        const hoveredPointIndex = this.points?.[0]?.index ?? this.index;

        return formatCompTooltip(this.points ?? [this], {
          finalInflationValue,
          hoveredPointIndex,
          selectedPointIndex: startIdx,
        });
      };
    }, [compChartData, startIdx]);

  return (
    <FinanceAreaChart
      title="Total Comp"
      colors={colors}
      remountKey={remountKey}
      tooltipFormatter={tooltipFormatter}
      onPointSelect={onPointSelect}
    >
      <AreaSeries
        options={{ name: "Stock", color: colors[STOCK] }}
        data={compChartData[STOCK]}
      />
      <AreaSeries
        options={{ name: "Bonus", color: colors[BONUS] }}
        data={compChartData[BONUS]}
      />
      <AreaSeries
        options={{ name: "Salary", color: colors[SALARY] }}
        data={compChartData[SALARY]}
      />
      <SplineSeries
        options={{ name: "Total", color: colors[TOTAL] }}
        data={compChartData[TOTAL]}
      />
      <SplineSeries
        options={{ name: "Inflation", color: textColor }}
        data={compChartData[INFL]}
      />
    </FinanceAreaChart>
  );
};

export default CompChart;

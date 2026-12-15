import { useMemo } from "react";
import type { Highcharts } from "@highcharts/react";
import { AreaSeries } from "@highcharts/react/series/Area";
import { SplineSeries } from "@highcharts/react/series/Spline";
import type { CompCalcEntry, CompEntry } from "@/jotai/comp-calc-atom";
import useChartRemountKey from "@/components/common/highcharts/useChartRemountKey";
import FinanceAreaChart from "@/components/resume/finances/shared/FinanceAreaChart";
import {
  BONUS,
  INFL,
  SALARY,
  STOCK,
  TOTAL,
  buildCompChartData,
  compSeriesColors,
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
  const remountKey = useChartRemountKey(compEntries, compCalcEntries);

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
      colors={compSeriesColors}
      remountKey={remountKey}
      tooltipFormatter={tooltipFormatter}
      onPointSelect={onPointSelect}
    >
      <AreaSeries options={{ name: "Stock" }} data={compChartData[STOCK]} />
      <AreaSeries options={{ name: "Bonus" }} data={compChartData[BONUS]} />
      <AreaSeries options={{ name: "Salary" }} data={compChartData[SALARY]} />
      <SplineSeries options={{ name: "Total" }} data={compChartData[TOTAL]} />
      <SplineSeries
        options={{ name: "Inflation" }}
        data={compChartData[INFL]}
      />
    </FinanceAreaChart>
  );
};

export default CompChart;

import { useMemo } from "react";
import type { Highcharts } from "@highcharts/react";
import { AreaSeries } from "@highcharts/react/series/Area";
import { SplineSeries } from "@highcharts/react/series/Spline";
import { useTheme } from "@mui/material/styles";
import type {
  NetWorthCalcEntry,
  NetWorthCategoryColors,
  NetWorthEntry,
} from "@/jotai/net-worth-atom";
import useChartRemountKey from "@/components/common/highcharts/useChartRemountKey";
import { useChartTextColor } from "@/components/common/highcharts/useChartTextColor";
import FinanceAreaChart from "@/components/resume/finances/shared/FinanceAreaChart";
import {
  categoryChartColors,
  resolveCategoryChartColor,
} from "@/components/resume/finances/shared/chartPalette";
import {
  buildNetWorthChartData,
  formatNetWorthTooltip,
} from "./netWorthGraphHelpers";

interface NetWorthChartProps {
  startIdx: number;
  entries: NetWorthEntry[];
  calcEntries: NetWorthCalcEntry[];
  categories: string[];
  categoryColors?: NetWorthCategoryColors;
  onPointSelect: (index: number) => void;
}

const NetWorthChart = ({
  startIdx,
  entries,
  calcEntries,
  categories,
  categoryColors = {},
  onPointSelect,
}: NetWorthChartProps) => {
  const theme = useTheme();
  const color = useChartTextColor();
  const remountKey = useChartRemountKey(
    entries,
    calcEntries,
    categories,
    categoryColors,
  );

  const chartData = useMemo(
    () => buildNetWorthChartData(startIdx, entries, calcEntries, categories),
    [entries, calcEntries, categories, startIdx],
  );

  const tooltipFormatter =
    useMemo((): Highcharts.TooltipFormatterCallbackFunction => {
      const finalInflationValue = chartData.inflation.at(-1)?.[1];

      return function (this: Highcharts.Point) {
        const hoveredPointIndex = this.points?.[0]?.index ?? this.index;

        return formatNetWorthTooltip(this.points ?? [this], {
          categoryNames: categories,
          finalInflationValue,
          hoveredPointIndex,
          selectedPointIndex: startIdx,
        });
      };
    }, [chartData, startIdx, categories]);

  return (
    <FinanceAreaChart
      title="Total Net Worth"
      colors={categoryChartColors}
      showLegend
      // Keep series order aligned with the pie (largest first) while
      // placing the first series at the bottom of the stack.
      reversedStacks={false}
      remountKey={remountKey}
      tooltipFormatter={tooltipFormatter}
      onPointSelect={onPointSelect}
    >
      {categories.map((category, i) => (
        <AreaSeries
          key={category}
          options={{
            name: category,
            color: resolveCategoryChartColor(
              theme,
              category,
              i,
              categoryColors,
            ),
          }}
          data={chartData.categorySeries[i]}
        />
      ))}
      <SplineSeries
        options={{ name: "Inflation", color }}
        data={chartData.inflation}
      />
    </FinanceAreaChart>
  );
};

export default NetWorthChart;

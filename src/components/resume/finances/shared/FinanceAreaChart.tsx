import { Children, useMemo, type ReactNode } from "react";
import {
  Chart,
  Legend,
  PlotOptions,
  Title,
  Tooltip,
  XAxis,
  YAxis,
  type ChartOptions,
  type Highcharts,
} from "@highcharts/react";
import { Accessibility } from "@highcharts/react/modules/Accessibility";
import "@/components/common/highcharts/coreHighcharts";
import { ChartShell } from "@/components/common/highcharts/ChartShell";
import { useChartTextColor } from "@/components/common/highcharts/useChartTextColor";
import { formatCompactAxisCurrency } from "./chartHelpers";

const staticOptions: ChartOptions = {
  chart: { type: "area" },
};

interface FinanceAreaChartProps {
  title: string;
  /** Series palette; the chart text color is appended for the line series. */
  colors: string[];
  showLegend?: boolean;
  /** Highcharts defaults to reversed stacks; pass `false` to keep series order. */
  reversedStacks?: boolean;
  /** Changing this remounts the chart so markers stay visible after data edits. */
  remountKey: number;
  tooltipFormatter: Highcharts.TooltipFormatterCallbackFunction;
  onPointSelect: (index: number) => void;
  /** Area / spline series. */
  children: ReactNode;
}

/** Stacked area chart shared by the net worth and comp graphs. */
const FinanceAreaChart = ({
  title,
  colors,
  showLegend = false,
  reversedStacks,
  remountKey,
  tooltipFormatter,
  onPointSelect,
  children,
}: FinanceAreaChartProps) => {
  const color = useChartTextColor();

  const options = useMemo(
    (): ChartOptions => ({
      ...staticOptions,
      colors: [...colors, color],
      ...(showLegend
        ? { legend: { itemStyle: { color }, itemHoverStyle: { color } } }
        : {}),
      plotOptions: {
        area: {
          stacking: "normal",
          lineColor: color,
          lineWidth: 1,
          marker: { lineWidth: 1, lineColor: color },
          // Expand hit target to the filled area so taps register on touch devices.
          trackByArea: true,
        },
      },
    }),
    [colors, color, showLegend],
  );

  const handlePointClick: Highcharts.PointClickCallbackFunction = function () {
    const { index } = this;
    if (index !== undefined) {
      onPointSelect(index);
    }
  };

  return (
    <ChartShell>
      {/* Remount when entry data/theme changes so markers stay visible.
          Callers leave the selected point out of the key so clicking a point
          only updates the inflation series. */}
      <Chart key={`${remountKey}-${color}`} options={options}>
        <Accessibility />
        <Legend enabled={showLegend} />
        <Title style={{ color }}>{title}</Title>
        <XAxis type="datetime" visible={false} />
        <YAxis
          title={{ text: undefined }}
          labels={{
            style: { color },
            formatter: function () {
              return formatCompactAxisCurrency(Number(this.value));
            },
          }}
          {...(reversedStacks === undefined ? {} : { reversedStacks })}
        />
        <Tooltip
          shared={true}
          useHTML={true}
          followTouchMove={false}
          formatter={tooltipFormatter}
        />
        <PlotOptions
          series={{
            cursor: "pointer",
            point: { events: { click: handlePointClick } },
          }}
        />
        {/* Highcharts only flattens children one level, so unwrap nested
            arrays (e.g. mapped series) before handing them to Chart. */}
        {Children.toArray(children)}
      </Chart>
    </ChartShell>
  );
};

export default FinanceAreaChart;

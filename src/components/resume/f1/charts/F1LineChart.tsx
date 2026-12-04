import { memo, type ReactNode } from "react";
import {
  Chart,
  Legend,
  PlotOptions,
  Title,
  Tooltip,
  XAxis,
  type ChartOptions,
  type Highcharts,
} from "@highcharts/react";
import { Accessibility } from "@highcharts/react/modules/Accessibility";
import { LineSeries } from "@highcharts/react/series/Line";
import { ChartShell } from "@/components/common/highcharts/ChartShell";
import "@/components/common/highcharts/coreHighcharts";
import { xAxisLabelFormatter } from "./helpers";

interface F1LineSeries {
  name: string;
  color: string;
  data: (number | null)[];
}

interface F1LineChartProps {
  color: string;
  title: string;
  series: F1LineSeries[];
  tooltipFormatter: Highcharts.TooltipFormatterCallbackFunction;
  sharedTooltip?: boolean;
  yAxis: ReactNode;
  plotOptions: Highcharts.PlotSeriesOptions;
}

const chartOptions: ChartOptions = {
  chart: { type: "line" },
};

/** Shared shell for F1 driver/constructor points and standings line charts. */
const F1LineChart = memo(
  ({
    color,
    title,
    series,
    tooltipFormatter,
    sharedTooltip = false,
    yAxis,
    plotOptions,
  }: F1LineChartProps) => (
    <ChartShell>
      <Chart options={chartOptions}>
        <Accessibility />
        <Legend enabled={false} />
        <Tooltip
          shared={sharedTooltip}
          useHTML={true}
          formatter={tooltipFormatter}
        />
        <Title style={{ color }}>{title}</Title>
        <XAxis
          labels={{
            style: { color },
            formatter: xAxisLabelFormatter,
          }}
        />
        {yAxis}
        <PlotOptions series={plotOptions} />
        {series.map((s) => (
          <LineSeries
            key={s.name}
            options={{ name: s.name, color: s.color }}
            data={s.data}
          />
        ))}
      </Chart>
    </ChartShell>
  ),
);

F1LineChart.displayName = "F1LineChart";

export default F1LineChart;

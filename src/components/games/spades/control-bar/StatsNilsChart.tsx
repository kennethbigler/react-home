import {
  Chart,
  Credits,
  Legend,
  Title,
  XAxis,
  YAxis,
  type ChartOptions,
} from "@highcharts/react";
import { Accessibility } from "@highcharts/react/modules/Accessibility";
import { ColumnSeries } from "@highcharts/react/series/Column";
import "@/components/common/highcharts/coreHighcharts";
import type { NilMetrics } from "@/jotai/spades-atom";
interface StatsNilChartProps {
  color: string;
  initials: string;
  nils: NilMetrics;
}

const options: ChartOptions = {
  chart: {
    type: "column",
    height: 340,
    backgroundColor: "transparent",
  },
  plotOptions: { column: { stacking: "normal", pointPadding: 0 } },
};

const StatsNilChart = ({ color, initials, nils }: StatsNilChartProps) => (
  <figure style={{ margin: 0, width: "100%" }}>
    <Chart options={options}>
      <Accessibility enabled={true} />
      <Credits enabled={false} />
      <Title style={{ color }}>Nils</Title>
      <Legend itemStyle={{ color }} padding={0} />
      <XAxis
        categories={initials.split("")}
        lineColor={color}
        labels={{ style: { color } }}
      />
      <YAxis
        floor={0}
        gridLineDashStyle="Dot"
        allowDecimals={false}
        title={{ text: undefined }}
        lineColor={color}
        labels={{ style: { color } }}
      />
      <ColumnSeries
        options={{ name: "🚫", stack: "Nils" }}
        data={nils.map((n) => n[0] - n[1])}
      />
      <ColumnSeries
        options={{ name: "🦮", stack: "Nils" }}
        data={nils.map((n) => n[1])}
      />
      <ColumnSeries
        options={{ name: "🏅", stack: "Wins" }}
        data={nils.map((n) => n[2])}
      />
    </Chart>
  </figure>
);

export default StatsNilChart;

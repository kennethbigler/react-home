import {
  Chart,
  Credits,
  Legend,
  PlotOptions,
  Title,
  Tooltip,
  XAxis,
  YAxis,
  type ChartOptions,
} from "@highcharts/react";
import { Accessibility } from "@highcharts/react/modules/Accessibility";
import { ColumnSeries } from "@highcharts/react/series/Column";
import { SplineSeries } from "@highcharts/react/series/Spline";
import "@/components/common/highcharts/coreHighcharts";

interface StatsBagsChartProps {
  initials: string;
  lifeBags: [number, number, number, number, number];
  missedBids: [number, number, number, number];
  color: string;
}

const options: ChartOptions = {
  chart: {
    zooming: { type: "xy" },
    height: 340,
    backgroundColor: "transparent",
  },
  plotOptions: { column: { pointPadding: 0 } },
};

const StatsBagsChart = ({
  initials,
  lifeBags,
  missedBids,
  color,
}: StatsBagsChartProps) => {
  const expBid = Math.round(lifeBags[lifeBags.length - 1]);

  return (
    <figure style={{ margin: 0, width: "100%" }}>
      <Chart options={options}>
        <Accessibility enabled={true} />
        <Credits enabled={false} />
        <Legend enabled={false} />
        <Title style={{ color }}>Bags</Title>
        <Tooltip shared={true} />
        <PlotOptions series={{ marker: { enabled: false }, lineWidth: 2 }} />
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
        <ColumnSeries options={{ name: "💰" }} data={lifeBags.slice(0, -1)} />
        <ColumnSeries options={{ name: "🎰" }} data={missedBids} />
        <SplineSeries
          options={{ name: "✅", color, lineWidth: 5 }}
          data={[expBid, expBid, expBid, expBid]}
        />
      </Chart>
    </figure>
  );
};

export default StatsBagsChart;

import { memo } from "react";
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
import { LineSeries } from "@highcharts/react/series/Line";
import "@/components/common/highcharts/sankeyHighcharts";
import { driverPointsData } from "@/constants/f1";
import {
  driverPointsTTFormatter as ttFormatter,
  xAxisLabelFormatter,
} from "./helpers";

interface DriverPointsLineProps {
  color: string;
}

const options: ChartOptions = {
  chart: { type: "line", backgroundColor: "transparent" },
};

const DriverPointsLine = memo(({ color }: DriverPointsLineProps) => (
  <figure style={{ margin: 0, width: "100%" }}>
    <Chart options={options}>
      <Accessibility enabled={true} />
      <Credits enabled={false} />
      <Legend enabled={false} />
      <Tooltip shared={true} useHTML={true} formatter={ttFormatter} />
      <Title style={{ color }}>F1 Drivers Points</Title>
      <XAxis
        labels={{
          style: { color },
          formatter: xAxisLabelFormatter,
        }}
      />
      <YAxis
        labels={{ style: { color } }}
        max={600}
        title={{ text: undefined }}
        gridLineDashStyle="Dot"
      />
      <PlotOptions series={{ lineWidth: 3, marker: { symbol: "circle" } }} />
      {driverPointsData.map((s) => (
        <LineSeries
          key={s.name}
          options={{ name: s.name, color: s.color }}
          data={s.data}
        />
      ))}
    </Chart>
  </figure>
));

DriverPointsLine.displayName = "Driver Points";

export default DriverPointsLine;

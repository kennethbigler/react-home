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
import { driverStandingsData } from "@/constants/f1";
import { standingsTTFormatter, xAxisLabelFormatter } from "./helpers";

interface DriverStandingsLineProps {
  color: string;
}

const options: ChartOptions = {
  chart: { type: "line", backgroundColor: "transparent" },
};

const DriverStandingsLine = memo(({ color }: DriverStandingsLineProps) => (
  <figure style={{ margin: 0, width: "100%" }}>
    <Chart options={options}>
      <Accessibility enabled={true} />
      <Credits enabled={false} />
      <Legend enabled={false} />
      <Tooltip useHTML={true} formatter={standingsTTFormatter} />
      <Title style={{ color }}>F1 Drivers Standings</Title>
      <XAxis
        labels={{
          style: { color },
          formatter: xAxisLabelFormatter,
        }}
      />
      <YAxis
        labels={{ style: { color } }}
        tickPositions={[1, 5, 10, 15, 20, 25]}
        reversed={true}
        title={{ text: undefined }}
        gridLineDashStyle="Dot"
      />
      <PlotOptions
        series={{ lineWidth: 4, marker: { radius: 5, symbol: "circle" } }}
      />
      {driverStandingsData.map((s) => (
        <LineSeries
          key={s.name}
          options={{ name: s.name, color: s.color }}
          data={s.data}
        />
      ))}
    </Chart>
  </figure>
));

DriverStandingsLine.displayName = "Driver Standings";

export default DriverStandingsLine;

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
import { constructorPointsData } from "@/constants/f1";
import {
  constructorPointsTTFormatter as ttFormatter,
  xAxisLabelFormatter,
} from "./helpers";

interface ConstructorPointsLineProps {
  color: string;
}

const options: ChartOptions = {
  chart: { type: "line", backgroundColor: "transparent" },
};

const ConstructorPointsLine = memo(({ color }: ConstructorPointsLineProps) => (
  <figure style={{ margin: 0, width: "100%" }}>
    <Chart options={options}>
      <Accessibility enabled={true} />
      <Credits enabled={false} />
      <Legend enabled={false} />
      <Tooltip shared={true} useHTML={true} formatter={ttFormatter} />
      <Title style={{ color }}>F1 Constructors Points</Title>
      <XAxis
        labels={{
          style: { color },
          formatter: xAxisLabelFormatter,
        }}
      />
      <YAxis
        labels={{ style: { color } }}
        tickPositions={[0, 150, 300, 450, 600, 750, 860]}
        title={{ text: undefined }}
        gridLineDashStyle="Dot"
      />
      <PlotOptions
        series={{ lineWidth: 4, marker: { radius: 5, symbol: "circle" } }}
      />
      {constructorPointsData.map((s) => (
        <LineSeries
          key={s.name}
          options={{ name: s.name, color: s.color }}
          data={s.data}
        />
      ))}
    </Chart>
  </figure>
));

ConstructorPointsLine.displayName = "Constructor Points";

export default ConstructorPointsLine;

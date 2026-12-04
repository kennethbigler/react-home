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
import { constructorStandingsData } from "@/constants/f1";
import { standingsTTFormatter, xAxisLabelFormatter } from "./helpers";

interface ConstructorStandingsLineProps {
  color: string;
}

const options: ChartOptions = {
  chart: { type: "line", backgroundColor: "transparent" },
};

const ConstructorStandingsLine = memo(
  ({ color }: ConstructorStandingsLineProps) => (
    <figure style={{ margin: 0, width: "100%" }}>
      <Chart options={options}>
        <Accessibility enabled={true} />
        <Credits enabled={false} />
        <Legend enabled={false} />
        <Tooltip useHTML={true} formatter={standingsTTFormatter} />
        <Title style={{ color }}>F1 Constructors Standings</Title>
        <XAxis
          labels={{
            style: { color },
            formatter: xAxisLabelFormatter,
          }}
        />
        <YAxis
          labels={{ style: { color } }}
          tickPositions={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]}
          endOnTick={false}
          startOnTick={false}
          reversed={true}
          title={{ text: undefined }}
          gridLineDashStyle="Dot"
        />
        <PlotOptions
          series={{
            lineWidth: 5,
            marker: { radius: 10, symbol: "circle" },
            dataLabels: {
              enabled: true,
              format: "{y}",
              align: "center",
              verticalAlign: "middle",
            },
          }}
        />
        {constructorStandingsData.map((s) => (
          <LineSeries
            key={s.name}
            options={{ name: s.name, color: s.color }}
            data={s.data}
          />
        ))}
      </Chart>
    </figure>
  ),
);

ConstructorStandingsLine.displayName = "Constructor Standings";

export default ConstructorStandingsLine;

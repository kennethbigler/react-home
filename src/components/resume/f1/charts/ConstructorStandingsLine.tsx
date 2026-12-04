import { memo } from "react";
import { YAxis } from "@highcharts/react";
import { constructorStandingsData } from "@/constants/f1";
import { standingsTTFormatter } from "./helpers";
import F1LineChart from "./F1LineChart";

interface ConstructorStandingsLineProps {
  color: string;
}

const ConstructorStandingsLine = memo(
  ({ color }: ConstructorStandingsLineProps) => (
    <F1LineChart
      color={color}
      title="F1 Constructors Standings"
      series={constructorStandingsData}
      tooltipFormatter={standingsTTFormatter}
      yAxis={
        <YAxis
          labels={{ style: { color } }}
          tickPositions={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]}
          endOnTick={false}
          startOnTick={false}
          reversed={true}
          title={{ text: undefined }}
          gridLineDashStyle="Dot"
        />
      }
      plotOptions={{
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
  ),
);

ConstructorStandingsLine.displayName = "Constructor Standings";

export default ConstructorStandingsLine;

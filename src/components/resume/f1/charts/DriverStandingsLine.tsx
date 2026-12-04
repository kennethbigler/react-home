import { memo } from "react";
import { YAxis } from "@highcharts/react";
import { driverStandingsData } from "@/constants/f1";
import { standingsTTFormatter } from "./helpers";
import F1LineChart from "./F1LineChart";

interface DriverStandingsLineProps {
  color: string;
}

const DriverStandingsLine = memo(({ color }: DriverStandingsLineProps) => (
  <F1LineChart
    color={color}
    title="F1 Drivers Standings"
    series={driverStandingsData}
    tooltipFormatter={standingsTTFormatter}
    yAxis={
      <YAxis
        labels={{ style: { color } }}
        tickPositions={[1, 5, 10, 15, 20, 25]}
        reversed={true}
        title={{ text: undefined }}
        gridLineDashStyle="Dot"
      />
    }
    plotOptions={{ lineWidth: 4, marker: { radius: 5, symbol: "circle" } }}
  />
));

DriverStandingsLine.displayName = "Driver Standings";

export default DriverStandingsLine;

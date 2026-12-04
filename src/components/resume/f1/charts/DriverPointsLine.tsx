import { memo } from "react";
import { YAxis } from "@highcharts/react";
import { driverPointsData } from "@/constants/f1";
import { driverPointsTTFormatter } from "./helpers";
import F1LineChart from "./F1LineChart";

interface DriverPointsLineProps {
  color: string;
}

const DriverPointsLine = memo(({ color }: DriverPointsLineProps) => (
  <F1LineChart
    color={color}
    title="F1 Drivers Points"
    series={driverPointsData}
    tooltipFormatter={driverPointsTTFormatter}
    sharedTooltip
    yAxis={
      <YAxis
        labels={{ style: { color } }}
        max={600}
        title={{ text: undefined }}
        gridLineDashStyle="Dot"
      />
    }
    plotOptions={{ lineWidth: 3, marker: { symbol: "circle" } }}
  />
));

DriverPointsLine.displayName = "Driver Points";

export default DriverPointsLine;

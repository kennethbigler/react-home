import { memo } from "react";
import { YAxis } from "@highcharts/react";
import { constructorPointsData } from "@/constants/f1";
import { constructorPointsTTFormatter } from "./helpers";
import F1LineChart from "./F1LineChart";

interface ConstructorPointsLineProps {
  color: string;
}

const ConstructorPointsLine = memo(({ color }: ConstructorPointsLineProps) => (
  <F1LineChart
    color={color}
    title="F1 Constructors Points"
    series={constructorPointsData}
    tooltipFormatter={constructorPointsTTFormatter}
    sharedTooltip
    yAxis={
      <YAxis
        labels={{ style: { color } }}
        tickPositions={[0, 150, 300, 450, 600, 750, 860]}
        title={{ text: undefined }}
        gridLineDashStyle="Dot"
      />
    }
    plotOptions={{ lineWidth: 4, marker: { radius: 5, symbol: "circle" } }}
  />
));

ConstructorPointsLine.displayName = "Constructor Points";

export default ConstructorPointsLine;

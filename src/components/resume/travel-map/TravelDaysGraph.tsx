import { memo } from "react";
import {
  Chart,
  Legend,
  PlotOptions,
  Title,
  Tooltip,
  XAxis,
  YAxis,
  type ChartOptions,
} from "@highcharts/react";
import { Accessibility } from "@highcharts/react/modules/Accessibility";
import { ChartShell } from "@/components/common/highcharts/ChartShell";
import { useChartTextColor } from "@/components/common/highcharts/useChartTextColor";
import { AreaSplineSeries } from "@highcharts/react/series/AreaSpline";
import "@/components/common/highcharts/coreHighcharts";
import { vacationDays, workDays } from "@/constants/travel";

const options: ChartOptions = {
  chart: { type: "areaspline" },
  plotOptions: { areaspline: { stacking: "normal" } },
};

const TravelDaysGraph = memo(() => {
  const color = useChartTextColor();

  return (
    <ChartShell>
      <Chart options={options}>
        <Accessibility />
        <Legend enabled={false} />
        <Tooltip shared={true} headerFormat="<b>{point.key}</b><br>" />
        <Title style={{ color }}>Travel Days</Title>
        <PlotOptions series={{ pointStart: 2016 }} />
        <XAxis labels={{ style: { color } }} />
        <YAxis labels={{ style: { color } }} title={{ style: { color } }}>
          Days
        </YAxis>
        <AreaSplineSeries options={{ name: "Vacation" }} data={vacationDays} />
        <AreaSplineSeries options={{ name: "Work" }} data={workDays} />
      </Chart>
    </ChartShell>
  );
});

TravelDaysGraph.displayName = "TravelDaysGraph";

export default TravelDaysGraph;

import { memo } from "react";
import { useAtomValue } from "jotai";
import {
  Chart,
  Credits,
  Legend,
  Title,
  Tooltip,
  XAxis,
  YAxis,
  type ChartOptions,
} from "@highcharts/react";
import { Accessibility } from "@highcharts/react/modules/Accessibility";
import { ColumnSeries } from "@highcharts/react/series/Column";
import "@/components/common/highcharts/sankeyHighcharts";
import themeAtom from "@/jotai/theme-atom";
import {
  loyaltySeries,
  loyaltyColors,
  loyaltyNames,
} from "@/constants/cruises";

const options: ChartOptions = {
  colors: loyaltyColors,
  pane: { size: "100%", innerSize: "20%", endAngle: 330 },
  chart: {
    type: "column",
    inverted: true,
    polar: true,
    backgroundColor: "transparent",
    style: { marginLeft: "auto", marginRight: "auto" },
  },
  plotOptions: {
    column: {
      stacking: "normal",
      borderWidth: 0,
      pointPadding: 0,
      groupPadding: 0.15,
      borderRadius: "50%",
    },
  },
};

const LoyaltyCharts = memo(() => {
  const theme = useAtomValue(themeAtom);
  const color = theme.mode === "light" ? "black" : "white";

  return (
    <figure style={{ margin: 0, width: "100%" }}>
      <Chart options={options}>
        <Accessibility enabled={true} />
        <Credits enabled={false} />
        <Legend itemStyle={{ color }} />
        <Tooltip valueSuffix="%" />
        <Title style={{ color }}>Cruise Loyalty</Title>
        <XAxis
          labels={{
            align: "right",
            step: 1,
            y: 3,
            style: { color },
          }}
          gridLineWidth={0}
          categories={loyaltyNames}
        />
        <YAxis
          lineWidth={0}
          reversedStacks={false}
          gridLineWidth={0}
          labels={{ enabled: false }}
        />
        {loyaltySeries.map((s) => (
          <ColumnSeries key={s.name} name={s.name} data={s.data} />
        ))}
      </Chart>
    </figure>
  );
});

LoyaltyCharts.displayName = "LoyaltyCharts";

export default LoyaltyCharts;

import { useMemo } from "react";
import {
  Chart,
  Legend,
  PlotOptions,
  Title,
  Tooltip,
  type ChartOptions,
} from "@highcharts/react";
import { Accessibility } from "@highcharts/react/modules/Accessibility";
import { PieSeries } from "@highcharts/react/series/Pie";
import "@/components/common/highcharts/coreHighcharts";
import usDollar from "@/apis/usDollar";
import { ChartShell } from "@/components/common/highcharts/ChartShell";
import useChartRemountKey from "@/components/common/highcharts/useChartRemountKey";
import { useChartTextColor } from "@/components/common/highcharts/useChartTextColor";
import type { PiePoint } from "./types";

interface CategoryBreakdownPieProps {
  data: PiePoint[];
  title: string;
}

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const CategoryBreakdownPie = ({ data, title }: CategoryBreakdownPieProps) => {
  const color = useChartTextColor();
  const allowAnimation = !prefersReducedMotion();

  const seriesData = useMemo(
    () =>
      data.map((point) => ({
        ...point,
        yFormatted: usDollar.format(point.y),
      })),
    [data],
  );
  const chartKey = useChartRemountKey(title, seriesData);

  const options = useMemo(
    (): ChartOptions => ({
      chart: {
        type: "pie",
        animation: allowAnimation,
      },
      plotOptions: {
        pie: { animation: allowAnimation },
      },
    }),
    [allowAnimation],
  );

  return (
    <ChartShell>
      {/* Remount when selection / hide-taxes changes so the pie re-animates. */}
      <Chart key={chartKey} options={options}>
        <Accessibility />
        <Legend enabled={false} />
        <Title style={{ color }}>{title}</Title>
        <Tooltip pointFormat="<b>{point.yFormatted}</b>" />
        <PlotOptions
          series={{
            allowPointSelect: true,
            cursor: "pointer",
            dataLabels: [
              { format: "{point.name}", color },
              {
                distance: -30,
                format: "{point.percentage:.0f}%",
                style: { fontSize: "1em", color },
              },
            ],
          }}
        />
        <PieSeries data={seriesData} />
      </Chart>
    </ChartShell>
  );
};

export default CategoryBreakdownPie;

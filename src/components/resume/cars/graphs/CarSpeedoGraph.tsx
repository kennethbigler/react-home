import { memo } from "react";
import {
  Chart,
  Title,
  Tooltip,
  YAxis,
  type ChartOptions,
} from "@highcharts/react";
import { Accessibility } from "@highcharts/react/modules/Accessibility";
import { ChartShell } from "@/components/common/highcharts/ChartShell";
import { GaugeSeries } from "@highcharts/react/series/Gauge";
import "@/components/common/highcharts/moreHighcharts";
import { green, grey, red } from "@mui/material/colors";
import { Grid } from "@mui/material";
import { useTheme } from "@mui/material/styles";

interface CarSpeedoGraphProps {
  val: number;
  name: string;
  maxVal: number;
  label: string;
  title: string;
  color: string;
  endGreenVal: number;
  startRedVal: number;
}

const options: ChartOptions = {
  chart: { type: "gauge" },
  pane: { startAngle: -150, endAngle: 150, background: undefined },
};

const CarSpeedoGraph = memo(
  ({
    color,
    maxVal,
    endGreenVal,
    startRedVal,
    val,
    label,
    title,
    name,
  }: CarSpeedoGraphProps) => {
    const { palette } = useTheme();
    const min = 0;
    const greenEnd = Math.max(min, endGreenVal);
    const midBand = palette.mode === "dark" ? grey[800] : grey[200];

    return (
      <Grid size={{ xs: 12, sm: 4, lg: 2, xxxl: 1 }}>
        <ChartShell>
          <Chart options={options}>
            <Accessibility />
            <Tooltip valueSuffix={` ${label}`} />
            <Title style={{ color }}>
              {name} {title}
            </Title>
            <YAxis
              min={min}
              max={maxVal}
              endOnTick={false}
              startOnTick={false}
              labels={{ distance: -38, style: { color } }}
              plotBands={[
                { from: min, to: greenEnd, color: green[400] },
                { from: startRedVal, to: maxVal, color: red[500] },
                {
                  from: greenEnd,
                  to: startRedVal,
                  color: midBand,
                },
              ]}
            />
            <GaugeSeries
              options={{
                name,
                tooltip: { valueSuffix: ` ${label}` },
                dataLabels: { format: label, borderWidth: 0, color },
                dial: { backgroundColor: color },
                pivot: { backgroundColor: color },
              }}
              data={[val]}
            />
          </Chart>
        </ChartShell>
      </Grid>
    );
  },
);

CarSpeedoGraph.displayName = "CarSpeedoGraph";

export default CarSpeedoGraph;

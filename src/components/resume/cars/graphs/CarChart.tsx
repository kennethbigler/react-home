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
import { SplineSeries } from "@highcharts/react/series/Spline";
import "@/components/common/highcharts/sankeyHighcharts";
import { processData, type CarEntry } from "@/constants/cars";

interface CarChartProps {
  data: CarEntry[];
  color: string;
}

const options: ChartOptions = {
  chart: { type: "spline", backgroundColor: "transparent", height: 600 },
};

const CarChart = ({ data, color }: CarChartProps) => {
  const { horsepower, weight, powerToWeight, zTo60, xAxis } = processData(data);

  return (
    <figure style={{ margin: 0, width: "100%" }}>
      <Chart options={options}>
        <Accessibility enabled={true} />
        <Credits enabled={false} />
        <Legend enabled={false} />
        <Tooltip valueSuffix="%" />
        <Title style={{ color }}>Car Data</Title>
        <XAxis categories={xAxis} labels={{ style: { color } }} />
        <YAxis
          title={{ text: undefined }}
          floor={0}
          ceiling={100}
          gridLineDashStyle="Dot"
          labels={{ enabled: false }}
        />
        <PlotOptions series={{ marker: { enabled: false }, lineWidth: 2 }} />
        <SplineSeries options={{ name: "0-60" }} data={zTo60} />
        <SplineSeries options={{ name: "Horsepower" }} data={horsepower} />
        <SplineSeries options={{ name: "Weight" }} data={weight} />
        <SplineSeries
          options={{ name: "Power-to-Weight" }}
          data={powerToWeight}
        />
      </Chart>
    </figure>
  );
};

export default CarChart;

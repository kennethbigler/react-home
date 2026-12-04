import { useState, useEffect, useMemo, memo } from "react";
import { useAtomValue } from "jotai";
import {
  MapsChart,
  type ChartOptions,
  type Highcharts,
} from "@highcharts/react/Maps";
import { Credits, Title } from "@highcharts/react";
import { Accessibility } from "@highcharts/react/modules/Accessibility";
import { MapSeries } from "@highcharts/react/series/Map";
import { Typography } from "@mui/material";
import { colorToCss } from "@/components/common/highcharts/colorToCss";
import "@/components/common/highcharts/mapsHighcharts";
import themeAtom from "@/jotai/theme-atom";
import countries, { numCountries } from "@/constants/travel";
import { blue } from "@mui/material/colors";
import LoadingSpinner from "@/components/common/loading-spinner";

type MapTooltipPoint = Highcharts.Point & {
  isNull?: boolean;
  flag?: string;
};

const formatTravelTooltip: Highcharts.TooltipFormatterCallbackFunction =
  function () {
    const point = this as MapTooltipPoint;
    const status = point.isNull ? "Not Visited" : point.series.name;
    const detail = point.isNull
      ? point.name
      : `${point.name}: ${point.flag ?? ""}`;
    return `<span style="color:${colorToCss(point.color)}">\u25CF</span> <span style="font-size: 0.8em"> ${status}</span><br/>${detail}`;
  };

const staticOptions: ChartOptions = {
  chart: { backgroundColor: "transparent", height: "60%" },
  tooltip: { formatter: formatTravelTooltip },
};

const mapSeriesOptions = {
  name: "Visited",
  states: { hover: { color: blue[100] } },
  joinBy: ["name", "name"] as [string, string],
  showInLegend: false,
  nullColor: blue[900],
  nullInteraction: true,
};

const WorldMap = memo(() => {
  const [topology, setTopology] = useState<Highcharts.GeoJSON>();
  const [error, setError] = useState(false);
  const theme = useAtomValue(themeAtom);
  const color = theme.mode === "light" ? "black" : "white";

  useEffect(() => {
    const controller = new AbortController();
    // other map: https://code.highcharts.com/mapdata/custom/world.topo.json
    fetch("https://unpkg.com/world-atlas@2.0.2/countries-110m.json", {
      signal: controller.signal,
    })
      .then((response) => response.json())
      .then((data) => setTopology(data as Highcharts.GeoJSON))
      .catch((err: unknown) => {
        if (err instanceof Error && err.name !== "AbortError") {
          setError(true);
        }
      });
    return () => controller.abort();
  }, []);

  const options = useMemo<ChartOptions>(
    () => ({
      ...staticOptions,
      chart: { ...staticOptions.chart, map: topology },
    }),
    [topology],
  );

  if (error) {
    return (
      <Typography variant="h3">
        Map failed to load. {numCountries} Countries Visited.
      </Typography>
    );
  }
  if (!topology) {
    return <LoadingSpinner />;
  }

  return (
    <figure style={{ margin: 0, width: "100%" }}>
      <MapsChart options={options}>
        <Accessibility enabled={true} />
        <Credits enabled={false} />
        <Title style={{ color }}>
          Travel Map: {numCountries} Countries Visited
        </Title>
        <MapSeries options={mapSeriesOptions} data={countries} />
      </MapsChart>
    </figure>
  );
});

WorldMap.displayName = "WorldMap";

export default WorldMap;

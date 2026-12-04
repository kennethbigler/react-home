import HighchartsRuntime from "highcharts/esm/highcharts.src.js";
import { setHighcharts } from "@highcharts/react";

type HighchartsInstance = NonNullable<Parameters<typeof setHighcharts>[0]>;

// Runtime stays on the Vite-friendly esm/*.src graph; cast to the instance
// type @highcharts/react 5.5 expects (canonical highcharts.js typings).
const Highcharts = HighchartsRuntime as unknown as HighchartsInstance;

// Only the chart container is a landmark; series are groups. The default
// ("all") makes every series a region, so same-named series across charts
// (e.g. "Ferrari") create duplicate landmarks (axe landmark-unique).
// Accessibility module loads via <Accessibility /> on each chart.
Highcharts.setOptions({ accessibility: { landmarkVerbosity: "one" } });

setHighcharts(Highcharts);

export default Highcharts;

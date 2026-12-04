import { setHighcharts } from "@highcharts/react/Maps";
import HighchartsRuntime from "highcharts/esm/highmaps.src.js";

type HighchartsInstance = NonNullable<Parameters<typeof setHighcharts>[0]>;

// Runtime esm/*.src + types aligned with @highcharts/react/Maps (separate
// global from the core Chart package).
const Highcharts = HighchartsRuntime as unknown as HighchartsInstance;

// See coreHighcharts: avoid duplicate series landmarks (axe landmark-unique).
// Accessibility module loads via <Accessibility /> on WorldMap.
Highcharts.setOptions({ accessibility: { landmarkVerbosity: "one" } });

setHighcharts(Highcharts);

export default Highcharts;

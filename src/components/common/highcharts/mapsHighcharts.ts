import { getHighcharts } from "@highcharts/react/Maps";

// Same Maps singleton @highcharts/react/Maps already loaded (separate from core).
const Highcharts = getHighcharts();

// Mirror coreHighcharts defaults on the Maps instance.
Highcharts.setOptions({
  credits: { enabled: false },
  chart: { backgroundColor: "transparent" },
  accessibility: { landmarkVerbosity: "one" },
});

export default Highcharts;

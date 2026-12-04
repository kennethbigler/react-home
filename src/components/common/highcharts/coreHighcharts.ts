import { getHighcharts } from "@highcharts/react";

// Use the same masters singleton @highcharts/react already loaded — no
// setHighcharts bridge / dual-module cast.
const Highcharts = getHighcharts();

// Site-wide chart defaults. Accessibility module still loads via
// <Accessibility /> on each chart; landmarkVerbosity keeps only the chart
// container as a landmark (axe landmark-unique).
Highcharts.setOptions({
  credits: { enabled: false },
  chart: { backgroundColor: "transparent" },
  accessibility: { landmarkVerbosity: "one" },
});

export default Highcharts;

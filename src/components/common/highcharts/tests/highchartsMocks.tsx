import { act, type CSSProperties, type ReactNode } from "react";
import type { ChartOptions, Highcharts } from "@highcharts/react";

type CapturedSeries = {
  type?: string;
  name?: string;
  data?: unknown;
  nodes?: unknown;
  options?: Record<string, unknown>;
};

type ChartTestState = {
  chartOptions: ChartOptions;
  series: CapturedSeries[];
  tooltipFollowTouchMove: boolean | undefined;
  tooltipFormatter: Highcharts.TooltipFormatterCallbackFunction | null;
  pointClickHandler: Highcharts.PointClickCallbackFunction | null;
  sankeyPointClickHandler: Highcharts.PointClickCallbackFunction | null;
  yAxes: Array<Record<string, unknown>>;
};

type SeriesMockProps = {
  data?: unknown;
  name?: string;
  options?: { name?: string; nodes?: unknown } & Record<string, unknown>;
};

const { chartTestState, captureSeries } = vi.hoisted(() => {
  const state: ChartTestState = {
    chartOptions: {},
    series: [],
    tooltipFollowTouchMove: undefined,
    tooltipFormatter: null,
    pointClickHandler: null,
    sankeyPointClickHandler: null,
    yAxes: [],
  };

  const capture = (type: string) => {
    const SeriesMock = ({ data, options, name }: SeriesMockProps) => {
      const seriesName = options?.name ?? name;
      state.series.push({
        type,
        data,
        name: seriesName,
        nodes: options?.nodes,
        options,
      });
      return (
        <div
          data-testid="highcharts-series"
          data-name={seriesName}
          data-type={type}
          data-length={Array.isArray(data) ? data.length : 0}
        />
      );
    };
    SeriesMock.displayName = `Mock${type}Series`;
    return SeriesMock;
  };

  return { chartTestState: state, captureSeries: capture };
});

export const resetCapturedChartConfig = () => {
  chartTestState.chartOptions = {};
  chartTestState.series = [];
  chartTestState.tooltipFollowTouchMove = undefined;
  chartTestState.tooltipFormatter = null;
  chartTestState.pointClickHandler = null;
  chartTestState.sankeyPointClickHandler = null;
  chartTestState.yAxes = [];
};

export const getChartOptions = () => chartTestState.chartOptions;

export const getTooltipFollowTouchMove = () =>
  chartTestState.tooltipFollowTouchMove;

export const getTooltipFormatter = () => chartTestState.tooltipFormatter;

export const formatTooltip = (context: Highcharts.Point) =>
  chartTestState.tooltipFormatter?.call(context, {} as Highcharts.Tooltip);

export const getYAxes = () => chartTestState.yAxes;

export const getSeriesByName = (name: string) =>
  chartTestState.series.filter((series) => series.name === name).at(-1);

export const getAreaSeriesNamesInOrder = () =>
  chartTestState.series
    .filter((series) => series.type === "area")
    .map((series) => series.name)
    .filter((name): name is string => Boolean(name));

export const getBreakdownSeriesData = () => {
  const pieSeries = chartTestState.series
    .filter((series) => series.type === "pie" && Array.isArray(series.data))
    .at(-1);

  return pieSeries?.data as Array<{ name: string; y: number }> | undefined;
};

export const getPieSeriesData = () => getBreakdownSeriesData() ?? [];

export const selectChartPoint = (index: number | undefined) => {
  act(() => {
    chartTestState.pointClickHandler?.call(
      { index } as Highcharts.Point,
      {} as Highcharts.PointClickEventObject,
    );
  });
};

export const clickSankeyNode = (node: { id: string; isNode?: boolean }) => {
  act(() => {
    chartTestState.sankeyPointClickHandler?.call(
      { isNode: true, ...node } as unknown as Highcharts.Point,
      {} as Highcharts.PointClickEventObject,
    );
  });
};

vi.mock("../coreHighcharts", () => ({
  default: {},
}));

vi.mock("../sankeyHighcharts", () => ({
  default: {},
}));

vi.mock("../mapsHighcharts", () => ({
  default: {},
}));

vi.mock("highcharts/esm/highcharts.src.js", () => ({
  default: {},
}));

vi.mock("highcharts/esm/highmaps.src.js", () => ({
  default: {},
}));

vi.mock("highcharts/esm/modules/accessibility.src.js", () => ({
  default: vi.fn(),
}));

vi.mock("highcharts/highcharts.js", () => ({
  default: {},
}));

vi.mock("highcharts/modules/accessibility", () => ({ default: vi.fn() }));

vi.mock("@highcharts/react", () => ({
  Chart: ({
    children,
    options,
  }: {
    children: ReactNode;
    options?: ChartOptions;
  }) => {
    chartTestState.chartOptions = options ?? {};

    const sankeyClickHandler =
      options?.plotOptions?.sankey?.point?.events?.click ??
      options?.plotOptions?.series?.point?.events?.click;
    chartTestState.sankeyPointClickHandler = sankeyClickHandler ?? null;

    return <div data-testid="highcharts-chart">{children}</div>;
  },
  Credits: () => null,
  Legend: () => null,
  PlotOptions: ({
    series,
  }: {
    series?: {
      cursor?: string;
      point?: { events?: { click?: Highcharts.PointClickCallbackFunction } };
    };
  }) => {
    if (series?.point?.events?.click) {
      chartTestState.pointClickHandler = series.point.events.click;
    }
    return null;
  },
  // Keep generic Series for any leftover callers during migration.
  Series: ({
    type,
    data,
    options,
    name,
  }: SeriesMockProps & { type?: string }) =>
    captureSeries(type ?? "line")({ data, options, name }),
  Title: ({
    children,
    style,
  }: {
    children?: ReactNode;
    style?: CSSProperties;
  }) => <span style={style}>{children}</span>,
  Tooltip: ({
    followTouchMove,
    formatter,
  }: {
    followTouchMove?: boolean;
    formatter?: Highcharts.TooltipFormatterCallbackFunction;
  }) => {
    chartTestState.tooltipFollowTouchMove = followTouchMove;
    chartTestState.tooltipFormatter = formatter ?? null;
    return null;
  },
  XAxis: () => null,
  // Render children so axis titles passed as children (e.g. TravelDaysGraph's
  // "Days") stay queryable in tests.
  YAxis: ({
    children,
    ...props
  }: { children?: ReactNode } & Record<string, unknown>) => {
    chartTestState.yAxes.push(props);
    return <>{children}</>;
  },
  setHighcharts: vi.fn(),
}));

vi.mock("@highcharts/react/modules/Accessibility", () => ({
  Accessibility: () => null,
}));

vi.mock("@highcharts/react/series/Area", () => ({
  AreaSeries: captureSeries("area"),
}));

vi.mock("@highcharts/react/series/AreaSpline", () => ({
  AreaSplineSeries: captureSeries("areaspline"),
}));

vi.mock("@highcharts/react/series/Column", () => ({
  ColumnSeries: captureSeries("column"),
}));

vi.mock("@highcharts/react/series/Gauge", () => ({
  GaugeSeries: captureSeries("gauge"),
}));

vi.mock("@highcharts/react/series/Line", () => ({
  LineSeries: captureSeries("line"),
}));

vi.mock("@highcharts/react/series/Pie", () => ({
  PieSeries: captureSeries("pie"),
}));

vi.mock("@highcharts/react/series/Sankey", () => ({
  SankeySeries: captureSeries("sankey"),
}));

vi.mock("@highcharts/react/series/Spline", () => ({
  SplineSeries: captureSeries("spline"),
}));

vi.mock("@highcharts/react/series/Map", () => ({
  MapSeries: captureSeries("map"),
}));

import { isValidElement, type ReactNode } from "react";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import FinanceAreaChart from "./FinanceAreaChart";

let chartChildren: ReactNode;

vi.mock("@/components/common/highcharts/coreHighcharts", () => ({
  default: {},
}));

vi.mock("@highcharts/react/modules/Accessibility", () => ({
  Accessibility: () => null,
}));

vi.mock("@highcharts/react", () => ({
  Chart: ({ children }: { children: ReactNode }) => {
    chartChildren = children;
    return null;
  },
  Legend: () => null,
  PlotOptions: () => null,
  Title: () => null,
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: () => null,
}));

const Series = ({ name }: { name: string }) => <i>{name}</i>;

describe("resume | finances | shared | FinanceAreaChart", () => {
  it("hands Chart series that are at most one array level deep", () => {
    render(
      <FinanceAreaChart
        title="Test"
        colors={["#000"]}
        remountKey={0}
        tooltipFormatter={() => ""}
        onPointSelect={vi.fn()}
      >
        {["a", "b"].map((name) => (
          <Series key={name} name={name} />
        ))}
        <Series name="line" />
      </FinanceAreaChart>,
    );

    // @highcharts/react flattens Chart children one level only, so any
    // deeper nesting silently drops those series.
    const flattened = (chartChildren as ReactNode[]).flat();
    const seriesElements = flattened.filter(
      (child) => isValidElement(child) && child.type === Series,
    );

    expect(seriesElements).toHaveLength(3);
  });
});

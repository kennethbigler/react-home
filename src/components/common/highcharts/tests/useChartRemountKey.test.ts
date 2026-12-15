import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import useChartRemountKey from "../useChartRemountKey";

describe("common | highcharts | useChartRemountKey", () => {
  it("keeps the key while references are unchanged", () => {
    const data = [{ a: 1 }];
    const { result, rerender } = renderHook(
      ({ values }) => useChartRemountKey(...values),
      { initialProps: { values: [data, "x"] } },
    );

    rerender({ values: [data, "x"] });

    expect(result.current).toBe(0);
  });

  it("keeps the key when new references have equal content", () => {
    const { result, rerender } = renderHook(
      ({ values }) => useChartRemountKey(...values),
      { initialProps: { values: [[{ a: 1 }]] as unknown[] } },
    );

    rerender({ values: [[{ a: 1 }]] });

    expect(result.current).toBe(0);
  });

  it("does not loop when inputs get new references every render", () => {
    const { result } = renderHook(() => useChartRemountKey({ a: 1 }, [1, 2]));

    expect(result.current).toBe(0);
  });

  it("bumps the key when content changes", () => {
    const { result, rerender } = renderHook(
      ({ values }) => useChartRemountKey(...values),
      { initialProps: { values: [[{ a: 1 }]] as unknown[] } },
    );

    rerender({ values: [[{ a: 2 }]] });
    expect(result.current).toBe(1);

    rerender({ values: [[{ a: 2 }], "extra"] });
    expect(result.current).toBe(2);
  });
});

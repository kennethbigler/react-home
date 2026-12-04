const { coreGetHighcharts, coreSetOptions } = vi.hoisted(() => {
  const coreSetOptions = vi.fn();
  return {
    coreSetOptions,
    coreGetHighcharts: vi.fn(() => ({ setOptions: coreSetOptions })),
  };
});

vi.mock("@highcharts/react", () => ({
  getHighcharts: coreGetHighcharts,
}));

describe("common | highcharts | coreHighcharts", () => {
  it("applies site-wide chart defaults on the react Highcharts singleton", async () => {
    vi.resetModules();
    coreSetOptions.mockClear();

    await import("../coreHighcharts");

    expect(coreSetOptions).toHaveBeenCalledWith({
      credits: { enabled: false },
      chart: { backgroundColor: "transparent" },
      accessibility: { landmarkVerbosity: "one" },
    });
  });
});

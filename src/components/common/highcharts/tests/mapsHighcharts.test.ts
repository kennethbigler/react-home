const setHighcharts = vi.fn();
const { setOptions } = vi.hoisted(() => ({ setOptions: vi.fn() }));

vi.mock("@highcharts/react/Maps", () => ({
  setHighcharts,
}));

vi.mock("highcharts/esm/highmaps.src.js", () => ({
  default: { __mapsBrand: "highmaps", setOptions },
}));

describe("common | highcharts | mapsHighcharts", () => {
  it("registers the maps Highcharts instance with @highcharts/react/Maps", async () => {
    vi.resetModules();
    setHighcharts.mockClear();

    const mod = await import("../mapsHighcharts");

    expect(setHighcharts).toHaveBeenCalledWith(mod.default);
    expect(mod.default).toMatchObject({ __mapsBrand: "highmaps" });
  });

  it("limits accessibility landmarks to the chart container", async () => {
    vi.resetModules();
    setOptions.mockClear();

    await import("../mapsHighcharts");

    expect(setOptions).toHaveBeenCalledWith({
      accessibility: { landmarkVerbosity: "one" },
    });
  });
});

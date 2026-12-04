const { mapsGetHighcharts, mapsSetOptions } = vi.hoisted(() => {
  const mapsSetOptions = vi.fn();
  return {
    mapsSetOptions,
    mapsGetHighcharts: vi.fn(() => ({
      __mapsBrand: "highmaps",
      setOptions: mapsSetOptions,
    })),
  };
});

vi.mock("@highcharts/react/Maps", () => ({
  getHighcharts: mapsGetHighcharts,
}));

describe("common | highcharts | mapsHighcharts", () => {
  it("uses the Maps Highcharts singleton from @highcharts/react/Maps", async () => {
    vi.resetModules();
    mapsGetHighcharts.mockClear();

    const mod = await import("../mapsHighcharts");

    expect(mapsGetHighcharts).toHaveBeenCalled();
    expect(mod.default).toMatchObject({ __mapsBrand: "highmaps" });
  });

  it("applies site-wide chart defaults on the Maps singleton", async () => {
    vi.resetModules();
    mapsSetOptions.mockClear();

    await import("../mapsHighcharts");

    expect(mapsSetOptions).toHaveBeenCalledWith({
      credits: { enabled: false },
      chart: { backgroundColor: "transparent" },
      accessibility: { landmarkVerbosity: "one" },
    });
  });
});

const { moreGetHighcharts } = vi.hoisted(() => ({
  moreGetHighcharts: vi.fn(() => ({ setOptions: vi.fn() })),
}));

vi.mock("@highcharts/react", () => ({
  getHighcharts: moreGetHighcharts,
}));

vi.mock("highcharts/es-modules/masters/highcharts-more.src.js", () => ({}));

describe("common | highcharts | moreHighcharts", () => {
  it("loads highcharts-more on the core Highcharts singleton", async () => {
    vi.resetModules();
    moreGetHighcharts.mockClear();

    const mod = await import("../moreHighcharts");

    expect(moreGetHighcharts).toHaveBeenCalled();
    expect(typeof mod.default.setOptions).toBe("function");
  });
});

import { createTheme } from "@mui/material/styles";
import { describe, expect, it } from "vitest";
import {
  getCategoryColor,
  getOwnColor,
  resolveCategoryChartColor,
} from "./chartPalette";

describe("resume | finances | shared | chartPalette", () => {
  it("falls back to the indexed palette when no named color is set", () => {
    const theme = createTheme();

    expect(resolveCategoryChartColor(theme, "Cash", 1)).toBe(
      getCategoryColor(1),
    );
  });

  it("uses the MUI palette main for a named category color", () => {
    const theme = createTheme();

    expect(
      resolveCategoryChartColor(theme, "Stock", 0, { Stock: "info" }),
    ).toBe(theme.palette.info.main);
  });

  it("ignores inherited Object.prototype names", () => {
    const theme = createTheme();

    expect(getOwnColor({}, "constructor")).toBeUndefined();
    expect(resolveCategoryChartColor(theme, "constructor", 2, {})).toBe(
      getCategoryColor(2),
    );
  });
});

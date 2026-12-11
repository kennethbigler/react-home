import { createTheme, getContrastRatio } from "@mui/material/styles";
import { describe, expect, it } from "vitest";
import { expenseEntryColors } from "@/apis/budget";
import readableTextColor from "./readableTextColor";

describe("resume | finances | shared | readableTextColor", () => {
  it.each(["light", "dark"] as const)(
    "meets 4.5:1 on paper for every palette color in %s mode",
    (mode) => {
      const theme = createTheme({ palette: { mode } });
      expenseEntryColors.forEach((color) => {
        expect(
          getContrastRatio(
            readableTextColor(theme, color),
            theme.palette.background.paper,
          ),
        ).toBeGreaterThanOrEqual(4.5);
      });
    },
  );

  it("keeps the main color when it already has enough contrast", () => {
    const theme = createTheme();
    expect(readableTextColor(theme, "success")).toBe(
      theme.palette.success.main,
    );
  });
});

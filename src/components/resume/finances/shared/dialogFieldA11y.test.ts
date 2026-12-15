import { describe, expect, it } from "vitest";
import dialogFieldA11y from "./dialogFieldA11y";

describe("resume | finances | shared | dialogFieldA11y", () => {
  it("returns empty props when the field is valid", () => {
    expect(dialogFieldA11y(false, "err")).toEqual({});
  });

  it("keeps extra slotProps when the field is valid", () => {
    expect(
      dialogFieldA11y(false, "err", { input: { startAdornment: "$" } }),
    ).toEqual({ slotProps: { input: { startAdornment: "$" } } });
  });

  it("adds error and aria props when invalid", () => {
    expect(
      dialogFieldA11y(true, "err-id", { input: { startAdornment: "$" } }),
    ).toEqual({
      error: true,
      slotProps: {
        input: { startAdornment: "$" },
        htmlInput: {
          "aria-invalid": true,
          "aria-describedby": "err-id",
        },
      },
    });
  });
});

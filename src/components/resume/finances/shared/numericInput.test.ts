import { describe, expect, it } from "vitest";
import { parseNumericInput, toNumber } from "./numericInput";

describe("resume | finances | shared | numericInput", () => {
  it.each([
    ["12.5", 12.5],
    ["-3", -3],
    ["0", 0],
    ["", ""],
    ["abc", ""],
  ])("parses %j as %j", (raw, expected) => {
    expect(parseNumericInput(raw)).toBe(expected);
  });

  it("treats a cleared field as zero", () => {
    expect(toNumber("")).toBe(0);
    expect(toNumber(7)).toBe(7);
  });
});

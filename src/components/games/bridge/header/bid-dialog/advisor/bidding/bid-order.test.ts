import { describe, expect, it } from "vitest";
import { isTwoOverOne } from "./bid-order";

describe("bidding | bid order helpers", () => {
  it("recognises a 2-over-1: a lower new suit at the 2-level", () => {
    expect(isTwoOverOne("1♠", "2♥")).toBe(true);
    expect(isTwoOverOne("1♥", "2♣")).toBe(true);
    expect(isTwoOverOne("1♦", "2♣")).toBe(true);
  });

  it("rejects raises, jumps, higher suits and missing calls", () => {
    expect(isTwoOverOne("1♥", "2♥")).toBe(false); // a raise
    expect(isTwoOverOne("1♥", "2♠")).toBe(false); // a jump shift
    expect(isTwoOverOne("1♣", "2♦")).toBe(false); // a jump shift
    expect(isTwoOverOne("1NT", "2♣")).toBe(false); // Stayman
    expect(isTwoOverOne(undefined, "2♣")).toBe(false);
    expect(isTwoOverOne("1♠", undefined)).toBe(false);
  });
});

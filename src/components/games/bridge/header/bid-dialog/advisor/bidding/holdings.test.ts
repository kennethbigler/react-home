import { describe, expect, it } from "vitest";
import { deriveSituation } from "./derive-situation";
import { evaluateHoldings, honorCount, validateHoldings } from "./holdings";

const opening = deriveSituation(
  { myPosition: 1, completedRounds: [], currentRound: {} },
  "none",
);
const cards = { spades: "AKx", hearts: "KQx", diamonds: "Axxx", clubs: "Jxx" };

describe("bidding | entered honors", () => {
  it("counts all aces and kings and uses agreed trumps independently of length", () => {
    const hand = evaluateHoldings(cards, { ...opening, agreedSuit: "♠" });
    expect(hand).toMatchObject({
      hcp: 17,
      aces: 2,
      kings: 2,
      topTrumpHonors: true,
      goodSuitQuality: false,
    });
    expect(
      evaluateHoldings(cards, { ...opening, agreedSuit: "♦" }).topTrumpHonors,
    ).toBe(false);
  });
  it.each(["A", "Kx", "Qxx", "Jxxx"])(
    "recognizes the minimum stopper %s",
    (holding) => {
      const context = { ...opening, rhoBid: "1♣" };
      expect(
        evaluateHoldings({ ...cards, clubs: holding }, context)
          .hasStopperInOpponentSuit,
      ).toBe(true);
      expect(
        evaluateHoldings({ ...cards, clubs: holding.slice(0, -1) }, context)
          .hasStopperInOpponentSuit,
      ).toBe(false);
    },
  );
  it("ignores artificial transfers but reads a natural LHO bid", () => {
    expect(
      evaluateHoldings(cards, { ...opening, lhoBid: "1NT", rhoBid: "2♦" })
        .hasStopperInOpponentSuit,
    ).toBeUndefined();
    expect(
      evaluateHoldings(cards, { ...opening, lhoBid: "1♥", rhoBid: "Pass" })
        .hasStopperInOpponentSuit,
    ).toBe(true);
  });
  it("infers the ten only when all nine lower ranks must be present", () => {
    expect(honorCount("AKQxxxxxxxx")).toBe(3);
    expect(honorCount("AKQxxxxxxxxx")).toBe(4);
    expect(honorCount("AKQJTxxxxxxxx")).toBe(5);
  });
  it("rejects ten unspecified cards in one suit even with thirteen cards overall", () => {
    const long = {
      spades: "xxxxxxxxxx",
      hearts: "x",
      diamonds: "x",
      clubs: "x",
    };
    expect(validateHoldings(long).error).toContain("spades");
    expect(
      validateHoldings({ ...long, spades: "Axxxxxxxxx" }).error,
    ).toBeUndefined();
  });
});

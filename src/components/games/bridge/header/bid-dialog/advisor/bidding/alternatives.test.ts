import { evaluateHoldings } from "./holdings";
import { describe, expect, it } from "vitest";
import { getAlternatives } from "./alternatives";
import { deriveSituation } from "./derive-situation";
import { getRecommendation } from "./router";
import type { Hand } from "./types";

const hand = (
  hcp: number,
  s: number,
  h: number,
  d: number,
  c: number,
): Hand => ({
  hcp,
  spades: s,
  hearts: h,
  diamonds: d,
  clubs: c,
});

describe("bidding | alternatives (why not)", () => {
  it("shows nearby bids with what the hand would need", () => {
    const h = hand(11, 4, 4, 3, 2);
    const ctx = deriveSituation(
      { myPosition: 1, completedRounds: [], currentRound: {} },
      "none",
    );
    const rec = getRecommendation(h, ctx);
    const alts = getAlternatives(h, ctx, rec);
    expect(rec.bid).toBe("Pass");
    expect(alts[0]).toMatchObject({ closeCall: true });
    expect(alts[0].whyNot).toMatch(/1 more HCP \(you have 11\)/);
  });

  it("offers a stopper what-if when the stopper answer matters", () => {
    const ctx = deriveSituation(
      { myPosition: 2, completedRounds: [], currentRound: { 1: "1♥" } },
      "none",
    );
    const h: Hand = {
      ...hand(16, 3, 3, 4, 3),
      hasStopperInOpponentSuit: false,
      goodSuitQuality: false,
    };
    const alts = getAlternatives(h, ctx, getRecommendation(h, ctx), 10);
    // joined so a failure prints every why-not line
    expect(alts.map((a) => a.whyNot).join("\n")).toMatch(/stopper/);
  });
});

it("can vary suit quality without changing the actual holdings", () => {
  const context = {
    situation: "overcalling",
    lhoBid: "1NT",
    rhoBid: "2♦",
    auctionOpeningBid: "1NT",
  } as const;
  const cards = {
    clubs: "xx",
    diamonds: "Axxxx",
    hearts: "Kxx",
    spades: "Jxx",
  };
  const h = evaluateHoldings(cards, context);
  const rec = getRecommendation(h, context);
  expect(rec.bid).toBe("Pass");
  const double = getAlternatives(h, context, rec).find(
    (alt) => alt.bid === "Double",
  );
  expect(double?.whyNot).toContain("stronger long suit");
  expect(h.holdings).toBe(cards);
  expect(getRecommendation(h, context).bid).toBe("Pass");
});

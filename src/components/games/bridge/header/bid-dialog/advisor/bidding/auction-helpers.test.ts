import { describe, expect, it } from "vitest";
import { getAlternatives } from "./alternatives";
import { describeKnowledge, inferAuctionKnowledge } from "./auction-knowledge";
import { deriveSituation } from "./derive-situation";
import { getRecommendation } from "./router";
import type { AuctionState, Hand } from "./types";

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

const know = (state: AuctionState) =>
  Object.fromEntries(
    inferAuctionKnowledge(state).map((k) => [
      k.relationship,
      describeKnowledge(k),
    ]),
  );

describe("bidding | auction knowledge", () => {
  it("reads openings, overcalls and responses", () => {
    const k = know({
      myPosition: 4,
      completedRounds: [],
      currentRound: { 1: "1♠", 2: "2♥", 3: "2♠" },
    });
    // seat 4: LHO = 1 (opener), partner = 2 (overcaller), RHO = 3 (responder)
    expect(k.lho).toBe("12–21 HCP · 5+♠");
    expect(k.partner).toBe("10–17 HCP · 5+♥");
    expect(k.rho).toBe("6–10 HCP · 3+♠");
  });

  it("reads NT openings, transfers, passes and takeout doubles", () => {
    expect(
      know({
        myPosition: 3,
        completedRounds: [],
        currentRound: { 1: "1NT", 2: "Double" },
      }),
    ).toMatchObject({ partner: "15–17 HCP · balanced", rho: "15+ HCP" });
    expect(
      know({
        myPosition: 1,
        completedRounds: [{ 1: "1NT", 2: "Pass", 3: "2♦", 4: "Pass" }],
        currentRound: {},
      }).partner,
    ).toBe("5+♥");
    expect(
      know({
        myPosition: 4,
        completedRounds: [],
        currentRound: { 1: "Pass", 2: "1♣", 3: "Double" },
      }),
    ).toMatchObject({ lho: "0–12 HCP", partner: "12–21 HCP · 3+♣" });
  });

  it("reads weak twos, preempts, 2♣, 2NT, jump overcalls and Michaels", () => {
    expect(
      know({ myPosition: 2, completedRounds: [], currentRound: { 1: "2♥" } })
        .rho,
    ).toBe("5–11 HCP · 6+♥");
    expect(
      know({ myPosition: 2, completedRounds: [], currentRound: { 1: "3♣" } })
        .rho,
    ).toBe("5–10 HCP · 7+♣");
    expect(
      know({ myPosition: 2, completedRounds: [], currentRound: { 1: "2♣" } })
        .rho,
    ).toBe("22+ HCP");
    expect(
      know({ myPosition: 2, completedRounds: [], currentRound: { 1: "2NT" } })
        .rho,
    ).toBe("20–21 HCP · balanced");
    expect(
      know({
        myPosition: 3,
        completedRounds: [],
        currentRound: { 1: "1♦", 2: "2♠" },
      }).rho,
    ).toBe("5–10 HCP · 6+♠");
    expect(
      know({
        myPosition: 3,
        completedRounds: [],
        currentRound: { 1: "1♣", 2: "2♣" },
      }).rho,
    ).toBe("5+♠ · 5+♥");
  });

  it("reads new-suit responses and a 1NT response", () => {
    expect(
      know({
        myPosition: 1,
        completedRounds: [{ 1: "1♥", 2: "Pass", 3: "1♠", 4: "Pass" }],
        currentRound: {},
      }).partner,
    ).toBe("6+ HCP · 4+♠");
    expect(
      know({
        myPosition: 1,
        completedRounds: [{ 1: "1♠", 2: "Pass", 3: "2♣", 4: "Pass" }],
        currentRound: {},
      }).partner,
    ).toBe("10+ HCP · 4+♣");
    expect(
      know({
        myPosition: 1,
        completedRounds: [{ 1: "1♠", 2: "Pass", 3: "1NT", 4: "Pass" }],
        currentRound: {},
      }).partner,
    ).toBe("6–9 HCP");
    expect(
      know({ myPosition: 2, completedRounds: [], currentRound: {} }).partner,
    ).toBe("nothing definite yet");
  });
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

  it("offers stopper and suit-quality what-ifs", () => {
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
    expect(alts.some((a) => /stopper/.test(a.whyNot))).toBe(true);
  });
});

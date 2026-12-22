import { describe, expect, it } from "vitest";
import { describeKnowledge, inferAuctionKnowledge } from "./auction-knowledge";
import type { AuctionState } from "./types";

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
    expect(k.lho).toBe("10–21 HCP · 5+♠");
    expect(k.partner).toBe("10–17 HCP · 5+♥");
    expect(k.rho).toBe("0–9 HCP · 3+♠");
  });

  it("reads a double jump in a new suit as a splinter, not a jump shift", () => {
    const k = know({
      myPosition: 4,
      completedRounds: [],
      currentRound: { 1: "1♠", 2: "Pass", 3: "4♣" },
    });
    // seat 4: RHO = 3 (responder) — 4+ spades, singleton/void club
    expect(k.rho).toBe("4+♠ · ≤1♣");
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
    ).toMatchObject({ lho: "0–12 HCP", partner: "10–21 HCP · 3+♣" });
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
    ).toBe("18+ HCP");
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

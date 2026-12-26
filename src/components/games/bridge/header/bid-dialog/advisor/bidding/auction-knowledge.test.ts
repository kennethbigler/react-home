import { describe, expect, it } from "vitest";
import { describeKnowledge, inferAuctionKnowledge } from "./auction-knowledge";
import { caseToInputs } from "../saycbridge/saycbridge-hand";
import { getRecommendation } from "./router";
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

  it("reads 4-level major preempts", () => {
    expect(
      know({ myPosition: 2, completedRounds: [], currentRound: { 1: "4♠" } })
        .rho,
    ).toBe("5–11 HCP · 7+♠");
  });

  it("reads responses to an uncontested 1NT opening", () => {
    // seat 1 opens 1NT; partner (seat 3) responds
    const response = (call: string) =>
      know({
        myPosition: 1,
        completedRounds: [{ 1: "1NT", 2: "Pass", 3: call, 4: "Pass" }],
        currentRound: {},
      }).partner;
    expect(response("Pass")).toBe("0–7 HCP");
    expect(response("2♥")).toBe("5+♠");
    expect(response("2NT")).toBe("8–9 HCP");
    expect(response("3NT")).toBe("10–15 HCP");
  });

  it("reads raises, jump shifts and 2-level new suits", () => {
    const response = (open: string, overcall: string, call: string) =>
      know({
        myPosition: 1,
        completedRounds: [{ 1: open, 2: overcall, 3: call, 4: "Pass" }],
        currentRound: {},
      }).partner;
    // uncontested jump raise of a minor = limit raise (HCP ceiling only)
    expect(response("1♦", "Pass", "3♦")).toBe("0–12 HCP · 4+♦");
    // jump raise after interference is preemptive: no HCP inference
    expect(response("1♦", "1♠", "3♦")).toBe("4+♦");
    // single jump in a new suit = strong jump shift
    expect(response("1♥", "Pass", "2♠")).toBe("17+ HCP · 5+♠");
    // 1♠–2♥ promises five hearts
    expect(response("1♠", "Pass", "2♥")).toBe("10+ HCP · 5+♥");
  });

  it("reads direct and balancing 1NT overcalls", () => {
    expect(
      know({
        myPosition: 3,
        completedRounds: [],
        currentRound: { 1: "1♥", 2: "1NT" },
      }).rho,
    ).toBe("15–18 HCP · balanced");
    expect(
      know({
        myPosition: 1,
        completedRounds: [{ 1: "1♥", 2: "Pass", 3: "Pass", 4: "1NT" }],
        currentRound: {},
      }).rho,
    ).toBe("11–14 HCP · balanced");
  });

  it("reads Michaels over a major as the other major", () => {
    expect(
      know({
        myPosition: 3,
        completedRounds: [],
        currentRound: { 1: "1♥", 2: "2♥" },
      }).rho,
    ).toBe("5+♠");
  });

  it("lowers the takeout-double floor in the balancing seat", () => {
    expect(
      know({
        myPosition: 3,
        completedRounds: [],
        currentRound: { 1: "1♥", 2: "Double" },
      }).rho,
    ).toBe("12+ HCP · ≤2♥");
    const balancing = inferAuctionKnowledge({
      myPosition: 1,
      completedRounds: [{ 1: "1♥", 2: "Pass", 3: "Pass", 4: "Double" }],
      currentRound: {},
    }).find((k) => k.relationship === "rho");
    expect(balancing?.hcpMin).toBeLessThan(12);
    expect(balancing?.maxLength).toEqual({ "♥": 2 });
  });
});

it("refines both opponents' ranges on their second calls", () => {
  const k = know({
    myPosition: 2,
    completedRounds: [
      { 1: "1♣", 2: "Pass", 3: "1♥", 4: "Pass" },
      { 1: "1NT", 2: "Pass", 3: "2NT", 4: "Pass" },
    ],
    currentRound: {},
  });
  expect(k.rho).toBe("12–14 HCP · balanced · ≤3♥ · 3+♣");
  expect(k.lho).toBe("11–12 HCP · 4+♥");
});
it("tracks a transfer through opener's third call without assigning diamonds", () => {
  const k = know({
    myPosition: 4,
    completedRounds: [
      { 1: "1NT", 2: "Pass", 3: "2♦", 4: "Pass" },
      { 1: "2♥", 2: "Pass", 3: "3NT", 4: "Pass" },
    ],
    currentRound: { 1: "4♥" },
  });
  expect(k.lho).toBe("15–17 HCP · balanced · 3+♥");
  expect(k.rho).toBe("10–15 HCP · 5♥");
});
it("recognizes partner's outside feature after a weak two", () => {
  expect(
    know({
      myPosition: 3,
      completedRounds: [{ 1: "2♠", 2: "Pass", 3: "2NT", 4: "Pass" }],
      currentRound: { 1: "3♣" },
    }).partner,
  ).toBe("9–11 HCP · A/K in ♣ · 6+♠");
});
it("shows delayed support after fourth suit forcing without inferring fourth suit length", () => {
  const k = know({
    myPosition: 2,
    completedRounds: [
      { 1: "1♥", 2: "Pass", 3: "1♠", 4: "Pass" },
      { 1: "2♣", 2: "Pass", 3: "2♦", 4: "Pass" },
    ],
    currentRound: { 1: "2♠" },
  });
  expect(k.rho).toContain("3+♠ · 5+♥ · 4+♣");
  expect(k.lho).toBe("6+ HCP · 4+♠");
});

it("allows a simple club rebid on five clubs when a diamond reverse would overstate strength", () => {
  const { hand, context } = caseToInputs({
    id: "five-club-rebid",
    group: "rebids",
    hand: "AKQ32.K432.7.J32",
    history: "1C P 1H P",
    expected: "2C",
    vul: "None",
  });
  const { bid } = getRecommendation(hand, context);
  expect(bid).toBe("2♣");
  const k = know({
    myPosition: 3,
    completedRounds: [{ 1: "1♣", 2: "Pass", 3: "1♥", 4: "Pass" }],
    currentRound: { 1: bid },
  });
  expect(k.partner).toBe("10–15 HCP · 5+♣");
});

it.each([
  ["1NT", "2NT", "Pass", "15 HCP · balanced"],
  ["1NT", "2NT", "3NT", "16–17 HCP · balanced"],
  ["1NT", "2♦", "3♥", "17 HCP · balanced · 4+♥"],
  ["1NT", "2♣", "2♦", "15–17 HCP · balanced · ≤3♠ · ≤3♥"],
  ["1NT", "2♣", "2♠", "15–17 HCP · balanced · 4+♠ · ≤3♥"],
  ["1♣", "1♥", "3♣", "15–18 HCP · 6+♣"],
  ["1♣", "1♥", "2♥", "10–15 HCP · 4+♥ · 3+♣"],
  ["1♣", "1♥", "2♦", "17–21 HCP · 4+♦ · 5+♣"],
  ["1♣", "1NT", "2NT", "18–19 HCP · balanced · 3+♣"],
  ["2♠", "2NT", "3♠", "5–8 HCP · 6+♠"],
])(
  "updates partner after %s – %s – %s",
  (opening, response, rebid, expected) => {
    expect(
      know({
        myPosition: 3,
        completedRounds: [{ 1: opening, 2: "Pass", 3: response, 4: "Pass" }],
        currentRound: { 1: rebid },
      }).partner,
    ).toBe(expected);
  },
);

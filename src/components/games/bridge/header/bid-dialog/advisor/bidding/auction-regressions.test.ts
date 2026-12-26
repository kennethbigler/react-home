/**
 * Full-auction regressions for review findings: each case is a real auction
 * (dealer North) run through deriveSituation → getRecommendation.
 * Hands use saycbridge order: clubs.diamonds.hearts.spades.
 */
import { describe, expect, it } from "vitest";
import { caseToInputs } from "../saycbridge/saycbridge-hand";
import { getBidMeaning } from "./bid-meaning";
import { getRecommendation } from "./router";

const bid = (hand: string, history: string) => {
  const { hand: h, context } = caseToInputs({
    id: "",
    group: "",
    hand,
    expected: "P",
    history,
    vul: "None",
  });
  return getRecommendation(h, context).bid;
};

const recFor = (hand: string, history: string) => {
  const { hand: h, context } = caseToInputs({
    id: "",
    group: "",
    hand,
    expected: "P",
    history,
    vul: "None",
  });
  return getRecommendation(h, context);
};

const bidVul = (hand: string, history: string, vul: string) => {
  const { hand: h, context } = caseToInputs({
    id: "",
    group: "",
    hand,
    expected: "P",
    history,
    vul,
  });
  return getRecommendation(h, context).bid;
};

describe("bidding | CodeRabbit round 4", () => {
  it("answers the Grand Slam Force from the trump honors, not suit quality", () => {
    // QJT32: a good suit, but only one of the top three honors
    expect(bid("AKQ3.A2.QJT32.K2", "1C P 1H P 3H P 5N P")).toBe("6♥");
  });

  it("bids game after a Jordan 2NT sign-off with more than a limit raise", () => {
    expect(bid("KQ32.A32.K32.Q32", "1S X 2N P 3S P")).toBe("4♠");
    expect(bid("J432.A32.K32.Q32", "1S X 2N P 3S P")).toBe("Pass");
  });

  it("bids naturally after partner runs from 1NT doubled", () => {
    expect(bid("32.432.432.Q8765", "1N X P P 2C P")).toBe("2♠");
    expect(bid("Q8765.432.432.32", "1N X P P 2C P")).toBe("Pass");
  });

  it("does not ask for aces holding a void after partner raises 2♣", () => {
    expect(bid("AK2.AKQ2.AKQJ32.", "2C P 2D P 2H P 3H P")).not.toBe("4NT");
  });

  it("calls a 15-count a minimum when accepting a game-forcing 3♥", () => {
    const r = recFor("KQ2.AJ32.K32.Q32", "1N P 2C P 2D P 3H P");
    expect(r.bid).toBe("4♥");
    expect(r.reasoning).toMatch(/game-forcing/);
    expect(r.reasoning).not.toMatch(/maximum/);
  });

  it("ignores a long-club quality answer for a major overcall of Stayman", () => {
    expect(bid("J65432.2.2.AKQ32", "1N P 2C")).toBe("2♠");
  });
});

describe("bidding | third fresh SAYC audit (seeds 60001-60040)", () => {
  it.each([
    [
      "20 HCP, 3-card fit after a negative double: cue-bid",
      "A943.AKQ52.AK4.2",
      "P 1D 1S X P",
      "2♠",
    ],
    [
      "Cappelletti 3♣ one-suiter: pass with Qx",
      "Q9.4.K8765.A8432",
      "P 1N 2C 2D P P 3C P",
      "Pass",
    ],
    [
      "6-card major opposite a takeout double: game",
      "965.A8.AK9654.A9",
      "2S X 3S",
      "4♥",
    ],
    [
      "partner's own-suit rebid is a sign-off: pass",
      "QJ862.AKJ5.98.A3",
      "1C P 1S P 2C P 2S P",
      "Pass",
    ],
    ["no takeout double of a strong 2♣", "83.AJ85.K52.KQ96", "P P 2C", "Pass"],
    [
      "opener's 2NT promised the stopper: no cue-bid",
      "T2.AK.KJT3.J7432",
      "1D P 1S 2C 2N P",
      "3NT",
    ],
    [
      "known 10-card fit: bid on, don't double",
      "AK954.T.A.KQT875",
      "1C 2H 2S 3H 3S 4H",
      "4♠",
    ],
  ])("%s", (_name, hand, history, expected) => {
    expect(bid(hand, history)).toBe(expected);
  });

  it("reads a balancing double of 2♠ as takeout, not a penalty double of 1NT", () => {
    const r = recFor("J72.A854.K732.A6", "1N P 2H P 2S P P X P 3D P");
    expect(r.category).not.toMatch(/Penalty Double/);
  });

  it("calls a 2/1 jump rebid forcing", () => {
    expect(recFor("KQ.A2.K32.AQJ932", "1S P 2D P").category).toMatch(/Forcing/);
  });
});

describe("bidding | saycbridge oracle triage (seeds 80001-80500)", () => {
  it.each([
    [
      "19 HCP: jump shift, not a reverse",
      "K9.AJ853.AK76.AT",
      "P 1D P 1S P",
      "3♥",
    ],
    [
      "balanced 19: 2NT, not a jump shift",
      "KQ5.QJ7.AK2.AT52",
      "P 1C P 1H P",
      "2NT",
    ],
    [
      "after a jump shift: 3NT, not a raise on a singleton",
      "7.A98542.J973.K6",
      "P 1C P 1H P 2S P",
      "3NT",
    ],
    [
      "takeout double of their two suits",
      "AK75.AQJ.J875.75",
      "1D P 1S",
      "Double",
    ],
    ["19 HCP: overcall, don't pass", "AKQJ2.82.A8.AJ52", "1S", "2♣"],
    [
      "reopening doubler: invite, don't jump to game",
      "Q96.KQ963.4.AKQ5",
      "P P 1D 1H P 2D P 2H P P X P 2S P",
      "3♠",
    ],
    [
      "flat 9 after their double: simple raise",
      "T84.KT54.K75.QJ6",
      "1D X",
      "2♦",
    ],
    [
      "3-card support and 10 HCP: 2/1 first, not 1NT",
      "KJT865.Q93.A52.5",
      "1H P",
      "2♣",
    ],
    [
      "opener's raise of a 2/1 is limited: pass 10",
      "Q87.KQ42.6542.K4",
      "P 1S P 2D P 3D P",
      "Pass",
    ],
    ["11 HCP over 1♦: 2♣, not 1NT", "A752.K982.AT2.74", "P 1D P", "2♣"],
    ["5-card fit over their 3♣: 4♥", "T8.T763.AQ643.72", "1H 3C", "4♥"],
    ["4 trumps over unusual 2NT: 3♠", "KJT63.J94.T.Q975", "P 1S 2N", "3♠"],
    [
      "3 trumps over their 2♦: raise, not a negative double",
      "T72.AQ5.T963.963",
      "1S 2D",
      "2♠",
    ],
    ["longer suit first: 1♥ with 6-5", "3.J.AQT742.KT632", "P 1D P", "1♥"],
    [
      "4 HCP: pass, length points don't make a response",
      "J87653..K643.862",
      "1D P",
      "Pass",
    ],
  ])("%s", (_name, hand, history, expected) => {
    expect(bid(hand, history)).toBe(expected);
  });
});

describe("bidding | saycbridge oracle round 2 (seeds 110001-110500)", () => {
  it.each([
    [
      "uncontested limit raise, then their double: accept with 14+",
      "5.Q52.KJ983.AQJ7",
      "1H P 3H X",
      "4♥",
    ],
    [
      "opener jumped to game: slam try with 14",
      "KQ4.QJ6.Q652.A92",
      "1C P 1H P 4H P",
      "4NT",
    ],
    ["21 HCP 5-4: open 1♠, not 2♣", "K.AKQ.KT72.AQ985", "P P P", "1♠"],
    [
      "after 2♣–2♦–2♥: no 'fourth suit' on 3 spades",
      "8652.KT8754..K63",
      "P P P 2C P 2D P 2H P",
      "3NT",
    ],
    [
      "2NT needs a balanced hand: rebid 6 spades",
      ".KQ7.8652.A87654",
      "P 1C P 1S P 2C P",
      "2♠",
    ],
    [
      "13 HCP + fit over their raise: game in partner's overcall",
      "AQ7.A74.K652.742",
      "2D 2S 3D",
      "4♠",
    ],
    [
      "5 trumps: raise even as a passed hand",
      "J6.J975.98653.Q5",
      "P P 1H 1S",
      "4♥",
    ],
    ["takeout double of a 4♠ preempt", "AQ62.AT5.AKQ92.J", "4S", "Double"],
    [
      "14 HCP + 4 trumps over Michaels: game",
      "A.KJT7.7653.AQT2",
      "1H 2H",
      "4♥",
    ],
    ["1♦ before 1NT over 1♣", "Q32.A9754.J53.J2", "1C P", "1♦"],
    [
      "4-card minor support: 2♣ first, not 3♦",
      "KJ742.AT73.Q5.83",
      "P 1D P",
      "2♣",
    ],
    [
      "negative doubler with 12 + 4 spades: game",
      "KT96.AJ5.65.KJ94",
      "1D 1H X 3H 3S 4H",
      "4♠",
    ],
    [
      "2/1 responder with 14: 3NT, not 2NT",
      "AJ432.J85.QT7.AQ",
      "1S P 2C P 2H P",
      "3NT",
    ],
    ["2NT (3♣): systems off — natural 3♠", "T.AJ2.T652.T9739", "2N 3C", "3♠"],
    ["2-level negative double needs 8+", "JT.73.KQ76542.86", "P 1S 2D", "Pass"],
    [
      "7-card suit after a 1NT response: 2♦",
      "532.KQT8532.4.62",
      "1H P 1N P 2C P",
      "2♦",
    ],
    [
      "11-card fit and a void opposite a 3♣ preempt: 5♣",
      "K432.AK32.AKQ32.",
      "3C P",
      "5♣",
    ],
    [
      "takeout double, not a 2♣ overcall, with the spades",
      "AK732.QJ3.4.Q854",
      "1H",
      "Double",
    ],
    [
      "21 HCP over a weak two: double first",
      "J.AK9.AQ5.AKT953",
      "2H",
      "Double",
    ],
    [
      "top of the raise: accept the re-raise",
      "KQ87.KJ9.T64.732",
      "1S P 2S P 3S P",
      "4♠",
    ],
    [
      "invite with 4-card support for opener's minor",
      "AQ43.K3.T98.J653",
      "1C P 1S P 2C P",
      "3♣",
    ],
  ])("%s", (_name, hand, history, expected) => {
    expect(bid(hand, history)).toBe(expected);
  });
});

describe("bidding | saycbridge oracle round 2, remaining fixes", () => {
  it.each([
    [
      "oracle #22: Compete to the 4-Level With a Long Suit",
      "Q2.Q9.7.A9876542",
      "1D 1S 2H 2S 3H",
      "4♠",
    ],
    [
      "oracle #23: Compete to the 4-Level With a Long Suit",
      "Q2.Q9.7.A9876542",
      "1D 1S 2H 2S 3H 3S 4H P P",
      "4♠",
    ],
    [
      "oracle #25: 10 HCP, 3-card minor over their double: redouble",
      "Q85.J85.A654.K43",
      "P 1D X",
      "Redouble",
    ],
    [
      "oracle #37: Show the 5-Card Major Over the 2NT Rebid",
      "K9854..A83.QT543",
      "P 1D P 1S P 2N P",
      "3♠",
    ],
    [
      "oracle #45: Bid Game After Partner's Super-Accept",
      "9832.QJT3.AK872.",
      "P P 1N P 2D X 3H P",
      "4♥",
    ],
    [
      "oracle #55: Positive Response (Balanced) to 2♣",
      "QT763.QT52.K4.AQ",
      "P 2C P",
      "2NT",
    ],
    [
      "oracle #63: Game in Partner's Rebid Major",
      "A.KQ42.KQJ852.76",
      "P 1H P 1S P 2D P 3C P 3H P 3S P",
      "4♠",
    ],
    [
      "oracle #69: Balancing 3-Level Overcall (15 HCP, 5-Card Diamonds)",
      "AJT6.QT973.K2.AJ",
      "1S P 2S P P",
      "3♦",
    ],
    [
      "oracle #77: Reopening Double (Short in Their Suit)",
      "A85.KQJ5.4.JT975",
      "P 1S 2H P P",
      "Double",
    ],
    [
      "oracle #115: Pass Opener's Decline (3 of Your Major)",
      "K72.K974.Q9864.4",
      "1N P 2D P 2H P 2N P 3H P",
      "Pass",
    ],
    ["oracle #137: Competitive Raise", "J862.J6.KJ82.K75", "P P 1C 1H", "2♣"],
    [
      "oracle #172: Show Second Suit Over Interference (2♥)",
      "Q632..AJT7.AJ983",
      "1S P 1N 2D",
      "2♥",
    ],
    [
      "oracle #182: New Suit Before Raising the Minor",
      "6542.AQ874.82.98",
      "P 1C P",
      "1♦",
    ],
    [
      "oracle #186: Pass Partner's Diamond Sign-Off",
      "AT4.75.AK96.A843",
      "P P 1N P 2S P 3C P 3D P",
      "Pass",
    ],
    [
      "oracle #219: Decline the Invite After Your Double Answer (Minimum)",
      "KJ.A762.J97.AT84",
      "1D 1H X P 1S P 2S P",
      "Pass",
    ],
    [
      "oracle #242: Quantitative 4NT (Slam Only If Partner Is Maximum)",
      "A9432.T.Q832.K84",
      "P 2C P 3C P 3N P",
      "4NT",
    ],
    [
      "oracle #255: Accept the Doubler's 2NT Invitation",
      "654.QJ64.AQ9.J43",
      "P 1H X P 1N P 2N P",
      "3NT",
    ],
    [
      "oracle #274: Raise Partner's 2-Over-1 Over Their Bid",
      "2.Q75.AKJ98.AQ54",
      "1H P 2D 3C",
      "3♦",
    ],
    [
      "oracle #283: Reopening Double (Short in Their Suit)",
      "KQ653.A83.9.K832",
      "1C 2H P P",
      "Double",
    ],
    [
      "oracle #284: Show the 4-Card Major Over the Double",
      "T32.AQ.9865.T985",
      "P P 1C X",
      "1♥",
    ],
    [
      "oracle #332: Rebid Your Suit to Show Extras",
      "AQ852.9.KQJ85.AJ",
      "P P 1H 2D X P 3C 3D P P",
      "3♥",
    ],
    [
      "oracle #344: Balancing 3-Level Overcall (14 HCP, 5-Card Diamonds)",
      "K754.K9543.AJT.K",
      "1H P 2H P P",
      "3♦",
    ],
    [
      "oracle #369: Balancing Double Over Their Fit",
      "J9862.4.Q852.KQ4",
      "1D P 2D P P",
      "Double",
    ],
    [
      "oracle #383: Pass (Hand Already Described)",
      "AQ7.AQ.T73.AKT98",
      "1D X P 1H 2D 2N P 3N P",
      "Pass",
    ],
    ["oracle #408: Competitive Raise", "JT96.QJ9632.QT.6", "P P 1C 1S", "2♣"],
    [
      "oracle #424: Double of Their Michaels Cuebid (10+ HCP)",
      "J76.K653.Q63.A96",
      "P 1C 2C",
      "Double",
    ],
    [
      "oracle #430: Quantitative 4NT After a Positive Response",
      "K3.AK8632.A.AKQ3",
      "2C P 2N P 3D P 3N P",
      "4NT",
    ],
    [
      "oracle #437: Negative Double (Sputnik)",
      "T43.AQJ84.AJ98.3",
      "P 1D 2S",
      "Double",
    ],
    [
      "oracle #438: 19 balanced, their suits stopped: 2NT",
      "A5.AQT4.AK54.Q72",
      "P 1D 1H P 1S",
      "2NT",
    ],
    [
      "oracle #440: Show Your Second 5-Card Suit After Partner's Double",
      "K5.9.AK953.AT764",
      "1S X XX 2D",
      "2♥",
    ],
    [
      "oracle #446: Game in Partner's Major (No Stopper for 3NT)",
      "6.AQ98762.QT.AKT",
      "P 1H 3C 3D P 3H P",
      "4♥",
    ],
  ])("%s", (_name, hand, history, expected) => {
    expect(bid(hand, history)).toBe(expected);
  });
});

describe("bidding | saycbridge oracle round 3 (seeds 140001-140500)", () => {
  it.each([
    [
      "oracle round 3 #36: Show the Unbid 4-Card Major First",
      "AJ.AQJ8.A43.7543",
      "1C P 1D P 1H P",
      "E-W",
      "1♠",
    ],
    [
      "oracle round 3 #52: Invitational Jump Rebid (6-Card Suit, 10-12)",
      "AQ.85.QJ98732.82",
      "P 1D P 1H P 1S P",
      "Both",
      "3♥",
    ],
    [
      "oracle round 3 #58: Rebid Your Six-Card Suit (Not Forcing Auction)",
      "92.AJT2.2.KQT874",
      "P 1S 1N 2H P",
      "None",
      "2♠",
    ],
    [
      "oracle round 3 #65: 2-Over-1 in Your Longest Suit",
      "K8.K72.QJT98652.",
      "P 1S P",
      "E-W",
      "2♥",
    ],
    [
      "oracle round 3 #77: Pass (Minimum Response, Contract Playable)",
      "T83.Q8742.AT7.J2",
      "1S X 2D P 2H P",
      "Both",
      "Pass",
    ],
    [
      "oracle round 3 #104: Rebid Your Long Minor (Below 3NT)",
      "AKT965.K754.K4.Q",
      "1C 2D 2S P",
      "Both",
      "3♣",
    ],
    [
      "oracle round 3 #144: Pass Partner's 3NT",
      "AQ62.JT876.AT.AQ",
      "P P P 1D P 1S P 2C P 2D P 3D P 3N P",
      "None",
      "Pass",
    ],
    [
      "oracle round 3 #152: 2-Over-1 in Your Longest Suit",
      "5.AK7653.QT963.J",
      "1S P",
      "Both",
      "2♦",
    ],
    [
      "oracle round 3 #159: Transfer over 2NT: 3NT (Partner Chooses)",
      "T93.T8.QJ872.K92",
      "P 2C P 2D P 2N P 3D P 3H P",
      "Both",
      "3NT",
    ],
    [
      "oracle round 3 #182: Rebid Your Long Suit",
      "J76.93.KQ98763.A",
      "P 1D P 1H P 3C P",
      "E-W",
      "3♥",
    ],
    [
      "oracle round 3 #190: Pass (Too Weak for Negative Double)",
      "97653.Q652.7.T84",
      "P 1C 1H",
      "E-W",
      "Pass",
    ],
    [
      "oracle round 3 #197: Place the Game After the Feature",
      "AQ74.96.AJ7.KT94",
      "2D P 2N P 3C P",
      "None",
      "3NT",
    ],
    [
      "oracle round 3 #201: New Suit Before Raising the Minor",
      "T762.J854.Q8.A85",
      "P 1C P",
      "None",
      "1♦",
    ],
    [
      "oracle round 3 #206: Rebid Your Long Minor (Below 3NT)",
      "AQJ732.QJ.J2.K74",
      "P 1C 1S 2H P",
      "E-W",
      "3♣",
    ],
    [
      "oracle round 3 #219: Pass Partner's 3NT",
      "8.KQT3.AJ65.AQJ2",
      "P P P 1D P 2C P 2D P 2N P 3H P 3N P",
      "None",
      "Pass",
    ],
    [
      "oracle round 3 #226: Free Bid in Your Long Suit (10+)",
      "JT75432.KJ8.7.KQ",
      "P 1H 2D",
      "E-W",
      "3♣",
    ],
    [
      "oracle round 3 #233: Accept Jordan 2NT (16+ TP)",
      "6.Q98.AK7.KJ9754",
      "P P 1S X 2N P",
      "E-W",
      "4♠",
    ],
    [
      "oracle round 3 #242: Raise Partner's Major Over the Overcall",
      "9.AQ863.AT9.JT96",
      "P 1S 2S",
      "N-S",
      "3♠",
    ],
    [
      "oracle round 3 #247: Show the Unbid 4-Card Major First",
      "JT.KQJ9.J75.KQT5",
      "P 1C P 1D P 1H P",
      "N-S",
      "1♠",
    ],
    [
      "oracle round 3 #319: Pass the Passed Hand's New Suit",
      "Q82.832.AJ.KJ964",
      "P P P 1S P 2C P",
      "None",
      "Pass",
    ],
    [
      "oracle round 3 #322: Raise Partner's Suit (4-Card Fit)",
      "K6.Q5.QT73.A7642",
      "1C 1S 2C 2H 3C",
      "N-S",
      "3♥",
    ],
    [
      "oracle round 3 #325: Response Matched to the Point Range",
      "KT83.AQ82.J95.KT",
      "P 1S P",
      "N-S",
      "2♣",
    ],
    [
      "oracle round 3 #326: Correct 3NT to Your Long Major",
      "6.KJ9.87.AQ97532",
      "P 1S P 3N P",
      "N-S",
      "4♠",
    ],
    [
      "oracle round 3 #327: Raise Partner's 2♥ (5-Card Suit) With 3-Card Support",
      "9.J87.A73.AKQ543",
      "P 1S P 2H P",
      "Both",
      "4♥",
    ],
    [
      "oracle round 3 #341: Answer Opener's Forcing New Suit",
      "Q65.9.AK643.JT74",
      "1D 1S 2H P 3C P",
      "Both",
      "3NT",
    ],
    [
      "oracle round 3 #346: Pass the Passed Hand's New Suit",
      "Q53.KJ9.T4.AJT62",
      "P P P 1S P 2C P",
      "E-W",
      "Pass",
    ],
    [
      "oracle round 3 #354: Pass (Too Weak for Negative Double)",
      "JT85.7.T864.T963",
      "1S 2D",
      "Both",
      "Pass",
    ],
    [
      "oracle round 3 #360: Game Values After Their Interference",
      "K963.J.AJT83.K72",
      "1N P 2D 2S P P",
      "Both",
      "3NT",
    ],
    [
      "oracle round 3 #364: Simple Raise After Opponent's Double (4-card support)",
      "T754.J975.Q74.Q6",
      "P P 1D X",
      "Both",
      "2♦",
    ],
    [
      "oracle round 3 #372: Response Matched to the Point Range",
      "K75.AJT87.T2.A84",
      "1D P",
      "Both",
      "3♦",
    ],
    [
      "oracle round 3 #391: Response Matched to the Point Range",
      "K842.T9762.J.KT3",
      "1C P",
      "E-W",
      "1♦",
    ],
    ["oracle round 3 #399: Opening 1♠", "J8.KJ6.AQ.AKQT82", "", "None", "1♠"],
    [
      "oracle round 3 #408: Place the Game After the Feature",
      "AT.KJ74.K953.KT9",
      "P 2S P 2N P 3D P",
      "E-W",
      "4♠",
    ],
    [
      "oracle round 3 #416: Raise Partner's Major Over the Overcall",
      "86.KQJT8542.876.",
      "1H 2H",
      "None",
      "3♥",
    ],
    [
      "oracle round 3 #421: Reopening Double (Extras, Short in Their Suit)",
      "Q.KT762.AKT6.AK9",
      "P 1D 2C P 3C",
      "Both",
      "Double",
    ],
    [
      "oracle round 3 #436: Bid the Majors Up the Line (1♥)",
      "AK852..AK72.QT82",
      "1C P 1D P",
      "None",
      "1♥",
    ],
    [
      "oracle round 3 #437: Rebid Your Long Suit",
      "J7.AQT8752.83.75",
      "1C P 1D P 1S P",
      "None",
      "2♦",
    ],
    [
      "oracle round 3 #445: Correct to the Major With Six",
      "J2.KQ7.63.KQJ764",
      "P 1N P 3S P 3N P",
      "N-S",
      "4♠",
    ],
  ])("%s", (_name, hand, history, vul, expected) => {
    expect(bidVul(hand, history, vul)).toBe(expected);
  });
});

describe("bidding | CodeRabbit round 5", () => {
  it("never doubles a strong 2♣ for takeout, even with 19 HCP", () => {
    expect(bid("32.AKQ5.AKJ4.Q32", "2C")).not.toBe("Double");
  });

  it("waits with 2♦ over 2♣ holding a singleton and no good suit", () => {
    expect(bid("Q8763.QT52.K.AQ4", "P 2C P")).toBe("2♦");
  });
});

describe("bidding | auction regressions", () => {
  it("values Stayman follow-ups on the balancing 1NT scale (11-14)", () => {
    // responder: 12 HCP invites, 13 bids game
    expect(bid("J32.Q54.K32.AQ32", "1H P P 1N P 2C P 2D P")).toBe("2NT");
    expect(bid("J32.Q54.K32.AK32", "1H P P 1N P 2C P 2D P")).toBe("3NT");
    expect(bid("J32.Q54.K32.AQ32", "1H P P 1N P 2C P 2S P")).toBe("3♠");
    // balancing 1NT bidder: 12 declines the 2NT invite
    expect(bid("KQ2.A32.J32.Q432", "1H P P 1N P 2C P 2D P 2N P")).toBe("Pass");
  });

  it("answers responder's game-forcing second suit after a transfer", () => {
    expect(bid("KQ32.AJ32.KQ2.32", "1N P 2H P 2S P 3D P")).toBe("3NT");
  });

  it("answers the Grand Slam Force in the agreed suit", () => {
    // K+Q of trumps (a good suit) — two of the top three: the grand
    expect(bid("AK32.A32.KQJ2.A2", "1C P 1H P 3H P 5N P")).toBe("7♥");
  });

  it("does not raise partner's cue-bid of the doubled suit", () => {
    expect(bid("AK2.A32.KQ32.AQ2", "1H X P 2H P")).toBe("3NT");
  });

  it("bids 3NT after opener's 3m over a game-forcing 2NT response", () => {
    expect(bid("AJ32.K32.Q32.K32", "1D P 2N P 3D P")).toBe("3NT");
  });

  it("keeps the strong 2♣ in 4th seat", () => {
    expect(bid("AKQJ65432.K.32.2", "P P P")).toBe("2♣");
  });

  it("does not jump a forced 3-level Cappelletti answer to game", () => {
    expect(bid("J32.432.K32.AQ32", "1N 2D 2S")).toBe("3♠");
  });

  it("treats a double of their transfer as lead-directing", () => {
    expect(bid("AQ432.K32.32.K32", "1N P 2H X 2S")).toBe("Pass");
    expect(bid("32.K32.KJ32.Q432", "1N P 2H X 2S")).toBe("3♥");
  });

  it("shows a 5-card suit that isn't the opponents' over 2♣ interference", () => {
    expect(bid("2.2.AKJ432.KQ432", "2C 2H")).toBe("2♠");
  });

  it("does not bid 3NT over a minor preempt holding a void", () => {
    expect(bid("K432.AK32.AKQ32.", "3C P")).toBe("5♣");
  });

  it("accepts a passed partner's competitive limit raise with 14+", () => {
    expect(bid("K32.A32.Q432.K32", "P P 1H 1S")).toBe("3♥");
    expect(bid("K32.A2.AKJ32.432", "P P 1H 1S 3H P")).toBe("4♥");
  });

  it("answers the Grand Slam Force in the Jacoby-agreed major", () => {
    expect(bid("AK2.A32.AKJ32.32", "1H P 2N P 3C P 5N P")).toBe("7♥");
  });

  it("bids game after opener's new suit when a 2/1 responder has game values", () => {
    expect(bid("AKQ432.K32.32.Q2", "1H P 2C P 2D P")).toBe("3NT");
    expect(bid("AJ5432.K32.32.32", "1H P 2C P 2D P")).toBe("3♣");
  });

  it("does not raise a balancing overcall to game with 6 HCP and 3 trumps", () => {
    expect(bid("5432.32.K43.QJ32", "1D P P 1H 3S")).toBe("Pass");
  });

  it("escapes from 1NT doubled by transfer (conventions stay on)", () => {
    expect(bid("432.32.QJ432.432", "1N X")).toBe("2♦");
    expect(bid("Q65432.32.432.32", "1N X")).toBe("2♠");
    // after the redouble relay, natural: pass with clubs
    expect(bid("987654.632.5.543", "1N X XX P 2C P")).toBe("Pass");
  });

  it("answers a quantitative 4NT on the 13-15 scale after a direct 2NT", () => {
    expect(bid("AJ32.K32.Q32.K32", "1D P 2N P 4N P")).toBe("Pass");
    expect(bid("AJ32.K32.Q32.KQ2", "1D P 2N P 4N P")).toBe("6NT");
  });

  it("completes partner's 4-level transfer over 2♣–2♦–3NT", () => {
    expect(bid("AQ2.KQ32.AK2.AK2", "2C P 2D P 3N P 4D P")).toBe("4♥");
  });

  describe("partner reads each new call the way it was meant", () => {
    it("constructive", () => {
      // transfer, then a second 5-card major (game-forcing)
      expect(bid("AQ32.K432.QJ2.K2", "1N P 2H P 2S P 3H P")).toBe("4♥");
      // after a reverse: responder's 3-level preference / 2NT are minimums
      expect(bid("AK32.Q2.AK32.432", "1C P 1N P 2H P 3C P")).toBe("Pass");
      expect(bid("AK32.Q2.AK32.432", "1C P 1N P 2H P 2N P")).toBe("Pass");
      // a 1NT responder's new suit is a weak sign-off
      expect(bid("A2.AQ2.KJ432.K32", "1H P 1N P 2C P 2D P")).toBe("Pass");
      // a preference to my first suit is no game try
      expect(bid("32.32.KQ32.J5432", "1C P 1S P 1N P 2H P 2S P")).toBe("Pass");
      // simple raise, then partner's game try: minimum signs off
      expect(bid("J432.32.Q432.K32", "1S P 2S P 3H P")).toBe("3♠");
      // opener's raise of my 2/1 is limited (12-15, not forcing): pass a
      // minimum, bid game with 12+
      expect(bid("K32.AQ432.432.J2", "1S P 2D P 3D P")).toBe("Pass");
      expect(bid("K32.AQ432.432.AJ", "1S P 2D P 3D P")).toBe("3NT");
      // a 2/1 responder's 6-card rebid shows 10-12: game with 14+
      // (opener holds 5 spades: a 1♠ opening promises five)
      expect(bid("A2.32.KQ32.AKJ32", "1S P 2C P 2H P 3C P")).toBe("3NT");
      // 5 of the agreed major is a slam try, not a contract
      expect(bid("Q32.K32.K432.432", "1H P 2H P 5H P")).toBe("Pass");
      expect(bid("Q32.K32.KQ32.K32", "1H P 2H P 5H P")).toBe("6♥");
      // 5NT after a raise is the Grand Slam Force, not a king ask
      expect(bid("Q32.K32.KQ32.432", "1H P 3H P 5N P")).toBe("7♥"); // K+Q trumps
      // a 2/1 responder with game values and 3-card support bids 4M
      expect(bid("AKQ43.K32.Q32.32", "1H P 2C P 2D P")).toBe("4♥");
    });

    it("quantitative 4NT is judged on the notrump's own range", () => {
      expect(bid("AK2.AK32.AKJ2.KQ", "2C P 2D P 3N P 4N P")).toBe("6NT"); // 27
      expect(bid("AKQ.AK32.AQJ2.Q2", "2C P 2D P 3N P 4N P")).toBe("Pass"); // 25
    });

    it("competitive", () => {
      // opener's cue after a negative double is game-forcing
      expect(bid("Q432.32.KJ32.432", "1D 1S X P 2S P")).toBe("3♥");
      // the doubler's cue-bid is forcing: show an unbid 4-card suit first
      expect(bid("5432.432.K32.432", "1H X P 1S P 2H P")).toBe("3♣");
      // a passed hand's non-jump 3♥ is competitive, not a limit raise
      expect(bid("32.A2.AKJ432.K32", "1H P P 1S 2H 2S 3H P")).toBe("Pass");
      // Cappelletti 2♦, then partner's invitational jump: accept with 14+
      expect(bid("2.A2.AKJ32.KQ432", "1N 2D P 3H P")).toBe("4♥");
      // the doubler accepts partner's invitational jump advance
      expect(bid("AK32.32.KQ2.KQ32", "1D X 1H 2S P")).toBe("4♠");
      // the advancer accepts the doubler's strong raise
      expect(bid("432.543.Q432.KQ2", "1D X P 1H P 3H P")).toBe("4♥");
      // balancing double, then 1NT (15-18): game with 10+
      expect(bid("Q432.KJ2.K32.Q32", "1H P P X P 1S P 1N P")).toBe("3NT");
      // the doubler's strong new suit: raise with 3 trumps and some values
      expect(bid("K543.Q32.432.J32", "1H X P 2C P 2S P")).toBe("3♠");
    });
  });

  describe("jumps, game tries and slam asks", () => {
    it("answers the Grand Slam Force in the latest agreed suit", () => {
      expect(
        bid("AK2.A32.AKJ32.32", "1C P 1H P 2C P 3C P 3H P 4H P 5N P"),
      ).toBe("7♥");
      // missing the trump K and Q: the small slam only
      expect(
        bid("K32.32.AJ432.432", "1C P 1H P 2C P 3C P 3H P 4H P 5N P"),
      ).toBe("6♥");
    });

    it("answers a game try that bypasses 3♥ with 4♥", () => {
      expect(bid("J432.Q43.432.K32", "1H P 2H P 3S P")).toBe("4♥");
    });

    it("measures an advance's jump over the opponents' bids", () => {
      // 3♥ over (1♦)–X–(3♦) is the cheapest heart: no game opposite it
      expect(bid("AK3.32.Q432.AKJ2", "1D X 3D 3H P")).toBe("Pass");
      // the same 3♥ with no interference IS a jump: accept
      expect(bid("AK3.32.Q432.AKJ2", "1D X P 3H P")).toBe("4♥");
      // a jump advance with only 3-card support: no raise to game
      expect(bid("AK32.32.KQ32.KQ2", "1D X P 2S P")).toBe("Pass");
      // the doubler's 3♥ over their 2♠ is the cheapest heart, not a jump
      expect(bid("432.543.Q432.K32", "1D X P 1H 2S 3H P")).toBe("Pass");
      // over their 2♦, 2♥ was still available: 3♥ IS a jump — accept
      expect(bid("432.543.Q432.K32", "1D X P 1H 2D 3H P")).toBe("4♥");
    });

    it("keeps the doubler's suits, raises and notrump apart", () => {
      // 2♥ is the opponents' suit: a cue-bid, never raised
      expect(bid("432.432.K32.QJ32", "1C X 1H 1S P 2H P")).not.toBe("3♥");
      // the doubler raised my 1NT: pass with 6
      expect(bid("Q432.K32.J32.432", "1S X P 1N P 2N P")).toBe("Pass");
    });

    it("quantitative 4NT uses the range of the notrump rebid", () => {
      // 2NT rebid = 18-19: a maximum accepts
      expect(bid("AQ32.AK2.Q2.KJ32", "1C P 1H P 2N P 4N P")).toBe("6NT");
    });

    it("a slam-zone 2/1 responder shows support below game", () => {
      expect(bid("AKQ32.A32.KJ.432", "1S P 2C P 2D P")).toBe("3♠");
    });

    it("5 of our major in competition is not a slam try", () => {
      expect(bid("K32.Q432.32.KJ32", "1S P 2S 3H 5S P")).not.toBe("6♠");
    });

    it("a passed hand's 2/1 raised by opener is not forcing", () => {
      expect(bid("K32.KJ543.J32.J3", "P P 1S P 2D P 3D P")).not.toBe("3NT");
    });
  });

  describe("game-forcing auctions never stop below game", () => {
    it("after a strong 2♣ with a positive response", () => {
      expect(bid("86.KQJT97.J3.Q64", "2C P 3D P 4C P")).not.toBe("Pass");
    });

    it("after 2♣–2♦, opener's suit rebid is not passed", () => {
      expect(bid("94.T43.T8754.T76", "P 2C P 2D P 3C P")).not.toBe("Pass");
    });

    it("after fourth-suit forcing", () => {
      expect(bid("J652.KQT74.9.AJ9", "1D P 1H P 2C P 2S P 3D P 3H P")).not.toBe(
        "Pass",
      );
    });

    it("after responder's reverse", () => {
      expect(bid("AKJ4.Q982.96.A93", "1D P 1H P 1N P 2S P")).not.toBe("Pass");
    });

    it("after opener's cue-bid over a negative double", () => {
      expect(bid("T653.J2.T73.AJ65", "1C 1H X P 2H P 2S P 3C P")).not.toBe(
        "Pass",
      );
    });

    it("after responder's new suit in competition", () => {
      expect(bid("KQJT2.J54.5.KJ96", "P 1C P 1H 1S P 2S 3D P")).not.toBe(
        "Pass",
      );
    });

    it("1NT–2♣–2♦–3♠ is forcing: raise with 3 spades", () => {
      expect(bid("QT985.A74.J8.AKJ", "1N P 2C P 2D P 3S P")).toBe("4♠");
    });

    it("partner raised my major and they outbid us: bid game with values", () => {
      expect(bid("2.85.AK9653.QJT6", "1C 2D 2H 3D 3H 4D")).toBe("4♥");
    });
  });

  describe("fresh SAYC audit (seeds 20001-20040)", () => {
    it("4♣ is not game: responder bids 5♣ with a fit", () => {
      expect(bid("QJT965.AT.943.KT", "1S P 2C 2H 4C P")).toBe("5♣");
    });

    it("after a 1NT overcall systems are on: complete the minor transfer", () => {
      expect(bid("AT2.AJ9.K6.AT642", "P 1S 1N P 2S P")).toBe("3♣");
    });

    it("leaves partner's penalty double of their Stayman overcall in", () => {
      expect(bid("AQ95.3.J653.KT63", "P 1N P 2C 2H X P")).toBe("Pass");
    });

    it("cue-bids opener's suit to show a limit raise when RHO doubled", () => {
      expect(bid("2.KT743.AQ9.T732", "P 1D 1H X")).toBe("2♦");
    });

    it("no 'they stopped at the 2-level' double once they are at the 4-level", () => {
      expect(bid("4.K83.AKT872.854", "1S P 2C 2H 4C P P")).toBe("Pass");
      expect(bid("98.A.K942.KT8653", "2D 2S 4D P P")).toBe("Pass");
    });

    it("a strong advancer shows a long suit instead of passing", () => {
      expect(bid("AKJT54.7.AQT86.9", "2D 2S 4D")).toBe("4♥");
    });

    it("no light vulnerable overcall of their Stayman", () => {
      const { hand: h, context } = caseToInputs({
        id: "",
        group: "",
        hand: "4.J62.KT872.Q985",
        expected: "P",
        history: "P 1N P 2C",
        vul: "Both",
      });
      expect(getRecommendation(h, context).bid).toBe("Pass");
    });
  });

  describe("routing after a reopening double", () => {
    it("a responder who answered partner's reopening double is no opener", () => {
      expect(bid("T853.KT2.865.542", "1H 1S P P X P 2C P P 2S")).toBe("Pass");
      expect(bid("T972.873.QJ74.54", "1C P P X P 1D P P X P 1H 1N P P")).toBe(
        "Pass",
      );
    });

    it("opener passes partner's notrump invite after a negative double with a minimum", () => {
      expect(bid("A7542.K732.AT72.", "P P 1C 1H X 1S 2D P 2N P")).toBe("Pass");
    });
  });

  describe("second fresh SAYC audit (seeds 30001-30040)", () => {
    it.each([
      [
        "Jordan 2NT with 15 HCP, opener signs off: game anyway",
        "AKJ2.K.KJ654.753",
        "1S X 2N P 3S P",
        "4♠",
      ],
      [
        "prefer opener's major with 3 cards",
        "AJT75.KJ6.652.J2",
        "1H 1S 2C 2S 3D 3S",
        "4♥",
      ],
      [
        "2♣ opener raised: slam try",
        "K6.AK2.AKQ432.A5",
        "P P P 2C P 2D P 2H P 3H P",
        "4NT",
      ],
      [
        "transfer blocked, 7 hearts and values: game",
        "A3.4.AJ98643.J52",
        "1N P 2D 2S P P",
        "4♥",
      ],
      [
        "fit and shortness: jump preference, not 2NT",
        "42.T6542.3.AKQ86",
        "P P 1D P 1S P 2C P",
        "3♦",
      ],
      [
        "long major opposite a strong notrump",
        "J.976.J2.KT76432",
        "1H 2D P P X P 2S P 2N P",
        "4♠",
      ],
      [
        "19+ after a 1NT response: jump shift",
        "AQ.AT.AJ86.A7654",
        "P 1S P 1N P",
        "3♥",
      ],
      [
        "balanced opener: 3NT over a minor limit raise",
        "K5.AT8.QJ54.KJ75",
        "1D P 3D P",
        "3NT",
      ],
      [
        "no stopper: bid the 6-card major game, not 3NT",
        "KQ8.543.AQ9653.Q",
        "P 1C 1S 2H P 3C P",
        "4♥",
      ],
      [
        "correct 3NT to 4♥, not 5♥",
        "8.AQT43.AKQ742.9",
        "P 1H P 1S P 2D P 3N P",
        "4♥",
      ],
      [
        "1♣ (1♦) with only spades: 1♠, not a double",
        "QT652.Q.Q62.Q742",
        "P 1C 1D",
        "1♠",
      ],
    ])("%s", (_name, hand, history, expected) => {
      expect(bid(hand, history)).toBe(expected);
    });
  });
});

describe("bidding | weak two feature inquiry", () => {
  it("passes with a singleton and 13 HCP despite 15 length points in total", () => {
    const rec = recFor("KQ832.32.AKJ54.7", "2S P");
    expect(rec.handAnalysis).toMatchObject({ hcp: 13, tp: 15 });
    expect(rec.bid).toBe("Pass");
    expect(rec.reasoning).toContain("without a known fit");
    expect(bid("KQ83.32.AKJ54.76", "2S P")).toBe("Pass");
    expect(bid("AK83.32.AKJ54.76", "2S P")).toBe("2NT");
    expect(bid("AK832.32.AKJ54.7", "2S P")).toBe("2NT");
    expect(bid("AK832.32.AK954.7", "2S P")).toBe("Pass");
    expect(bid("AK832.32.AKQ54.7", "2S P")).toBe("2NT");
  });
  it("counts only side shortness with a fit and only the proposed suit for a new suit", () => {
    expect(bid("KQ83.3.AK654.762", "2S P")).toBe("2NT");
    expect(bid("KQ8.32.AK654.762", "2S P")).toBe("3♠");
    expect(bid("AKQ832.3.K7654.7", "2S P")).toBe("Pass");
    expect(bid("AKQ832.3.A7654.7", "2S P")).toBe("3♣");
  });
  it("checks all outside suits before placing 3NT over a weak two", () => {
    expect(bid("AKQ.K32.A5432.76", "2S P")).toBe("3NT");
    expect(bid("AKQ.432.AK543.76", "2S P")).toBe("2NT");
  });
  it("distinguishes a responder game jump from an opener showing 19-21", () => {
    expect(
      getBidMeaning("4♠", "partner", {
        auctionOpeningBid: "1♥",
        bidderPreviousBid: "1♠",
        bidderPartnerFirstBid: "1♥",
        bidderPartnerPreviousBid: "2♥",
        prevHighBid: "2♥",
      }),
    ).toMatch(/responder jumps to game/i);
  });
  it("answers with an actual outside feature even in a shorter suit", () => {
    expect(bid("K2.987.76.AQJ543", "2S P 2N P")).toBe("3♣");
    expect(bid("J9.QT2.KQJ984.J2", "2H P 2N P")).toBe("3NT");
    expect(bid("AK832.32.AKQ54.7", "2S X")).toBe("2NT");
    expect(bid("K2.987.76.AQJ543", "2S X 2N P")).toBe("3♣");
    expect(bid("J9.QT2.KQJ984.J2", "2H 2S 2N P")).toBe("3NT");
    const ask = {
      auctionOpeningBid: "2♠",
      bidderPreviousBid: "2♠",
      bidderPartnerPreviousBid: "2NT",
      prevHighBid: "2NT",
    };
    expect(getBidMeaning("3♣", "partner", ask)).toMatch(/ace or king in clubs/);
    expect(getBidMeaning("3♠", "partner", ask)).toMatch(/minimum weak two/);
    expect(getBidMeaning("3NT", "partner", ask)).toMatch(/without an outside/);
  });
  it("treats a balancing double of a completed transfer as takeout", () => {
    expect(bid("Q853.J9743.75.J6", "1N P 2D P 2H P P X P")).toBe("3♦");
    expect(bid("932.AJ98.JT82.A6", "1N P 2H P 2S P P X P 3H P")).toBe("Pass");
  });
});

describe("bidding | competitive and invitational auctions from the simulator", () => {
  it("explains the one-suiter when Cappelletti’s relay is blocked", () => {
    expect(
      getBidMeaning("3♦", "partner", {
        auctionOpeningBid: "1NT",
        bidderPreviousBid: "2♣",
        bidderPartnerPreviousBid: "none",
        prevHighBid: "3♣",
      }),
    ).toContain("long diamonds");
  });
  it.each([
    ["AT.AJ98763.94.QT", "1N 2C 3C P P", "3♦"],
    ["653.K2.JT85.K985", "1N 2C 3C", "Pass"],
    ["AKJ9.A5.Q743.A52", "1C 1D 1S 4D", "Pass"],
    ["KQ96.T3.K843.AT8", "P P 1C P 1D P 1H P 3D P", "Pass"],
    ["7.K975.KQT874.J7", "P 2H P P 2S P P X P", "Pass"],
    ["T85.AKQ52.Q5.A32", "1N P 3H 4C", "4♥"],
    ["542.Q765.K63.KQ3", "1C 1S 1N 3S 4C P", "Pass"],
    ["AQT.AT87.KQ3.AKT", "P P 1H X P 1S P 2N P P X", "Pass"],
  ])("%s after %s chooses %s directly", (hand, history, call) => {
    const rec = recFor(hand, history);
    expect(rec.bid).toBe(call);
    expect(rec.category).not.toContain("No Longer Available");
  });
});

describe("bidding | suit-specific honours and competitive follow-ups", () => {
  it("uses three of the top five clubs for a Stayman double but two of AKQ for a strong-club positive", () => {
    expect(bid("AK432.82.62.J987", "1N P 2C")).toBe("Pass");
    expect(bid("AKT32.82.62.J987", "1N P 2C")).toBe("Double");
    expect(bid("QJT32.82.62.AK87", "2C P")).toBe("2NT");
    expect(bid("KQT32.82.62.AK87", "2C P")).toBe("3♣");
    expect(bid("AKQ32.82.6.98754", "2C P")).toBe("3♣");
  });
  it.each([
    ["AJ43.T92.AJ63.A4", "1C 1D 1S P", "2♣"],
    ["9743.53.K6542.T9", "P 1D P P 1S 2D 2S P P X P 3H 3S P P", "Pass"],
    ["J32.J95.AK9.K732", "P P 1D 2C P P X P 3C P 3H P", "4♥"],
    ["K6.AKT93.KT96.T8", "1D P 1H 1S 2H P 3H 3S 4H P P X", "Pass"],
    ["T95.Q8.AQ864.QT5", "P 1C 1H 1N 2H 3C P", "Pass"],
    ["QT32.K86..QJT974", "2S P 3C 3H", "4♣"],
    ["J9.Q943.AJT432.3", "2H P 3D 3S", "4♦"],
  ])("%s after %s recommends %s without a fallback", (hand, history, call) => {
    const rec = recFor(hand, history);
    expect(rec.bid).toBe(call);
    expect(rec.category).not.toContain("No Longer Available");
    if (call === "4♣" || call === "4♦")
      expect(rec.category).toContain("Weak-Two Opener");
  });
});

describe("bidding | game decisions after transfers and shifts", () => {
  it.each([
    ["9.T942.Q73.AKJ42", "1N P 2H P 2S 4C", "4♠"],
    ["A64.A65.AKJT9.63", "1N P 2H P 2S 4C 4S P", "Pass"],
    ["KJT95.A8.K63.J84", "P 1C P 2S P", "3♠"],
    ["842.KQ.AQ.AKQ972", "P 1C P 2S P 3S P", "4NT"],
    ["KJT95.A8.K63.J84", "P 1C P 2S P 3S P 4N P", "5♦"],
    ["842.KQ.AQ.AKQ972", "P 1C P 2S P 3S P 4N P 5D P", "6♠"],
    ["85.AQT53.74.6543", "P P P 1H P 1S P 3D P", "4♦"],
    ["AK.K842.KQT86.A9", "P P P 1H P 1S P 3D P 4D P", "5♦"],
    ["9876.Q3.T4.AKQ53", "1S P 2D P", "2♠"],
    ["A5.AT975.A65.J96", "1S P 2D P 2S P", "4♠"],
  ])("%s after %s chooses %s", (hand, history, call) => {
    const rec = recFor(hand, history);
    expect(rec.bid).toBe(call);
    expect(rec.category).not.toContain("No Longer Available");
  });
});

it("does not manufacture a heart fit opposite three-card support", () => {
  expect(bid("KQ82.A32.KJ43.92", "1S P")).toBe("2♣");
  expect(bid("KQ82.A2.KJ543.92", "1S P")).toBe("2♥");
  expect(bid("AT9.5.AQ4.KQJT86", "1S P 2H P")).toBe("4♥");
});

describe("bidding | competitive calls in context", () => {
  it("distinguishes a jump invitation from a forced minor rebid", () => {
    expect(bid("KJ54.832.Q32.K32", "1D P 1N 2C 3D P")).toBe("3NT");
    expect(bid("KJ54.832.Q32.K32", "1D P 1N 2H 3D P")).toBe("Pass");
  });

  it("allows a return to opener's suit after a Michaels cue-bid and reopening double", () => {
    const hand = "AQ2.KJ853.62.K73";
    const { context } = caseToInputs({
      id: "",
      group: "",
      hand,
      expected: "P",
      history: "1D 2D P P X P 3D P",
      vul: "None",
    });
    expect(context.gameForcingCall).toBeUndefined();
    expect(bid(hand, "1D 2D P P X P 3D P")).toBe("Pass");
    expect(recFor(hand, "1D 1H P P X P 2H P").category).toContain("Cue-Bid");
  });

  it("only offers a natural long suit when the opponents have not bid it", () => {
    const hand = "7.3.AKQ832.A7654";
    expect(bid(hand, "2D 2H")).toBe("Pass");
    expect(bid(hand, "2D 2S")).toBe("3♥");
  });

  it("only recommends standing the double when 2NT is still the contract", () => {
    const hand = "AQT.AT87.KQ3.AKT";
    expect(recFor(hand, "P P 1H X P 1S P 2N P P X").category).toBe(
      "Stand the Double of 2NT",
    );
    expect(recFor(hand, "P P 1H X P 1S P 2N 3C P X").category).not.toBe(
      "Stand the Double of 2NT",
    );
  });
});

it("explains the minor tie-break even on a Rule of 20 opening", () => {
  const rec = recFor("AQ43.KJ32.Q862.7", "");
  expect(rec.bid).toBe("1♦");
  expect(rec.reasoning).toContain("Rule of 20");
  expect(rec.reasoning).toContain("1♣ with 3-3 and 1♦ with 4-4");
  expect(recFor("AQ4.KJ3.Q86.J742", "").bid).toBe("1♣");
});

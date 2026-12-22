import { describe, expect, it } from "vitest";
import { getBidMeaning } from "./bid-meaning";
import type { BidMeaningContext } from "./bid-meaning";

const CALL_ALIASES: Record<string, string> = {
  P: "Pass",
  X: "Double",
  XX: "Redouble",
};
const isReal = (c: string) =>
  c !== "Pass" && c !== "Double" && c !== "Redouble";

/**
 * Tooltip for the LAST call of a space-separated auction (dealer first; `P`,
 * `X`, `XX` for pass/double/redouble), with the context built the same way
 * auction-knowledge.ts builds it.
 */
function meaningOf(
  auction: string,
  relationship: "partner" | "lho" | "rho" = "partner",
): string {
  const calls = auction.split(" ").map((c) => CALL_ALIASES[c] ?? c);
  const i = calls.length - 1;
  const before = calls.slice(0, i).map((call, j) => ({ seat: j % 4, call }));
  const seat = i % 4;
  const partner = (seat + 2) % 4;
  const lastNonPass = [...before].reverse().find((e) => e.call !== "Pass");
  const ctx: BidMeaningContext = {
    prevHighBid: [...before].reverse().find((e) => isReal(e.call))?.call,
    bidderPreviousBid: [...before]
      .reverse()
      .find((e) => e.seat === seat && e.call !== "Pass")?.call,
    bidderPartnerPreviousBid:
      [...before].reverse().find((e) => e.seat === partner && e.call !== "Pass")
        ?.call ?? "none",
    auctionOpeningBid: before.find((e) => isReal(e.call))?.call,
    bidderPartnerFirstBid: before.find(
      (e) => e.seat === partner && isReal(e.call),
    )?.call,
    oppDoubledJustBefore:
      !!lastNonPass &&
      lastNonPass.call === "Double" &&
      lastNonPass.seat !== partner &&
      lastNonPass.seat !== seat,
  };
  return getBidMeaning(calls[i], relationship, ctx);
}

describe("bid-meaning | tooltips match the engine's meaning", () => {
  it("1NT X 2♠ is a minor-suit transfer, and 3♦ then signs off", () => {
    expect(meaningOf("1NT X 2♠")).toMatch(/transfer/i);
    expect(meaningOf("1NT X 2♠")).not.toMatch(/escape/i);
    expect(meaningOf("1NT X 2♠ P 3♣ P 3♦")).toMatch(/sign-off/i);
    expect(meaningOf("1NT X 2♠ P 3♣ P 3♦", "lho")).toMatch(/sign-off/i);
  });

  it("a 3♥ advance of Unusual 2NT over 1♣ is a preference, not a transfer", () => {
    expect(meaningOf("1♣ 2NT P 3♥")).toMatch(/preference/i);
    expect(meaningOf("1♣ 2NT P 3♥")).not.toMatch(/transfer/i);
    // Over a major the pair is the minors — 3♥ keeps its old reading.
    expect(meaningOf("1♠ 2NT P 3♥")).not.toMatch(/Unusual 2NT showed/i);
  });

  it("explains a takeout doubler's later calls as doubler rebids", () => {
    const newSuit = meaningOf("1♦ X P 1♥ P 1♠");
    expect(newSuit).toMatch(/17\+/);
    expect(newSuit).not.toMatch(/advance of your overcall/i);
    expect(meaningOf("1♦ X P 1♥ P 2♦")).toMatch(/forcing/i);
    expect(meaningOf("1♦ X P 1♥ P 2♥")).toMatch(/extra values/i);
    expect(meaningOf("1♦ X P 1♥ P 3♥")).toMatch(/invitational/i);
    const nt = meaningOf("1♦ X P 1♥ P 1NT");
    expect(nt).toMatch(/18-20/);
    expect(nt).toMatch(/15-18/);
    expect(meaningOf("1♦ X P 1♥ P 1♠", "lho")).toMatch(/17\+/);
    // A NEGATIVE doubler's raise keeps the generic invitational reading.
    expect(meaningOf("1♣ 1♥ X P 1♠ P 2♠")).toMatch(/INVITATIONAL/);
  });

  it("opener's cue-bid after partner's negative double is 19+ game-forcing", () => {
    const cue = meaningOf("1♦ 1♠ X P 2♠");
    expect(cue).toMatch(/19\+/);
    expect(cue).toMatch(/game-forcing/i);
    expect(meaningOf("1♦ 1♠ X P 2♠", "rho")).toMatch(/19\+/);
    expect(meaningOf("1♦ 1♠ X P 3♥")).toMatch(/16-18/);
    expect(meaningOf("1♦ 1♠ X P 3♥", "lho")).toMatch(/16-18/);
  });

  it("a jump to a major over partner's Cappelletti 2♦ is invitational", () => {
    const jump = meaningOf("1NT 2♦ P 3♥");
    expect(jump).toMatch(/invitational/i);
    expect(jump).toMatch(/10\+/);
    expect(meaningOf("1NT 2♦ P 3♠", "lho")).toMatch(/invitational/i);
    expect(meaningOf("1NT 2♦ P 2♥")).toMatch(/nothing about extra strength/i);
  });

  it("4♣ over a 3-level Michaels cue of a weak two is pass-or-correct", () => {
    expect(meaningOf("2♥ 3♥ P 4♣")).toMatch(/pass-or-correct/i);
    expect(meaningOf("2♠ 3♠ P 4♣", "lho")).toMatch(/pass-or-correct/i);
  });

  it("opener's 2♠ over Stayman interference is a Stayman answer", () => {
    expect(meaningOf("1NT P 2♣ 2♦ 2♠")).toMatch(/Stayman/);
    expect(meaningOf("1NT P 2♣ 2♥ 2♠")).toMatch(/Stayman/);
    expect(meaningOf("1NT P 2♣ 2♥ 2♠")).not.toMatch(/transfer/i);
    expect(meaningOf("1NT P 2♣ 2♦ 2♥")).toMatch(/4\+ hearts/);
  });

  it("a 1NT RESPONDER's new 2-level suit is a weak sign-off, not Stayman", () => {
    const d = meaningOf("1♥ P 1NT P 2♣ P 2♦");
    expect(d).toMatch(/sign-off/i);
    expect(d).toMatch(/6\+/);
    expect(d).not.toMatch(/Stayman (reply|denial)/);
    expect(meaningOf("1♠ P 1NT P 2♣ P 2♥")).toMatch(/sign-off/i);
    // The 1NT OPENER's answer is still Stayman.
    expect(meaningOf("1NT P 2♣ P 2♦")).toMatch(/Stayman/);
  });

  it("a new suit at the 3-level after a transfer shows a second suit, GF", () => {
    for (const a of [
      "1NT P 2♥ P 2♠ P 3♥",
      "1NT P 2♦ P 2♥ P 3♠",
      "1NT P 2♥ P 2♠ P 3♣",
      "1NT P 2♦ P 2♥ P 3♦",
    ]) {
      const m = meaningOf(a);
      expect(m).toMatch(/second/i);
      expect(m).toMatch(/game-forcing/i);
      expect(m).not.toMatch(/12-15/);
    }
  });

  it("5NT without 4NT before it is the Grand Slam Force — answers follow", () => {
    const six = meaningOf("1♠ P 2♣ P 2♠ P 5NT P 6♠");
    expect(six).toMatch(/Grand Slam Force/);
    expect(six).not.toMatch(/kings/i);
    expect(meaningOf("1♠ P 2♣ P 2♠ P 5NT P 7♠")).toMatch(/Grand Slam Force/);
    // After 4NT–5♥–5NT it is still the king ask.
    expect(meaningOf("1♠ P 3♠ P 4NT P 5♥ P 5NT P 6♦")).toMatch(/kings/i);
  });

  it("4♦/4♥ over the strong 2♣–2♦–3NT are transfers", () => {
    expect(meaningOf("2♣ P 2♦ P 3NT P 4♥")).toMatch(/transfer to spades/i);
    expect(meaningOf("2♣ P 2♦ P 3NT P 4♦")).toMatch(/transfer to hearts/i);
  });

  it("responder's invitational second-turn jump/raise reads 10-12", () => {
    const jump = meaningOf("1♦ P 1♥ P 2♣ P 3♥");
    expect(jump).toMatch(/10-12/);
    expect(jump).toMatch(/invitational/i);
    expect(jump).not.toMatch(/16-18/);
    expect(meaningOf("1♦ P 1♥ P 2♣ P 3♥", "lho")).toMatch(/10-12/);
    const raise = meaningOf("1♦ P 1♥ P 2♣ P 3♣");
    expect(raise).toMatch(/10-12/);
    expect(raise).toMatch(/invitational/i);
    expect(raise).not.toMatch(/6-9/);
  });

  it("opener's 5-of-the-major after a raise is a slam try", () => {
    expect(meaningOf("1♥ P 2♥ P 5♥")).toMatch(/slam try/i);
    expect(meaningOf("1♥ P 3♥ P 5♥")).toMatch(/slam try/i);
    expect(meaningOf("1♠ P 2♠ P 5♠", "lho")).toMatch(/slam try/i);
    expect(meaningOf("1♥ P 2♥ P 5♥")).not.toMatch(/to play/i);
  });

  it("responder's fourth suit is fourth-suit forcing", () => {
    const fsf = meaningOf("1♦ P 1♠ P 2♣ P 2♥");
    expect(fsf).toMatch(/fourth-suit forcing/i);
    expect(fsf).toMatch(/game-forcing/i);
    expect(meaningOf("1♦ P 1♠ P 2♣ P 2♥", "rho")).toMatch(/fourth-suit/i);
  });

  it("responder's 3-level return to opener's first suit after a reverse is a preference", () => {
    const pref = meaningOf("1♥ P 1NT P 2♠ P 3♥");
    expect(pref).toMatch(/preference/i);
    expect(pref).toMatch(/minimum/i);
    expect(pref).not.toMatch(/10-12/);
  });
});

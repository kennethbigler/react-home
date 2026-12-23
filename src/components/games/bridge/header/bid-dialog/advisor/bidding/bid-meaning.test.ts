import { describe, expect, it } from "vitest";
import { getBidMeaning } from "./bid-meaning";
import { bidMeaningContext } from "./auction-knowledge";
import type { BiddingPosition } from "./types";

const CALL_ALIASES: Record<string, string> = {
  P: "Pass",
  X: "Double",
  XX: "Redouble",
};

/**
 * Tooltip for the LAST call of a space-separated auction (dealer first; `P`,
 * `X`, `XX` for pass/double/redouble), with the same context the "what we
 * know" panel builds.
 */
function meaningOf(
  auction: string,
  relationship: "partner" | "lho" | "rho" = "partner",
): string {
  const calls = auction.split(" ").map((c) => CALL_ALIASES[c] ?? c);
  const i = calls.length - 1;
  const seatOf = (j: number) => ((j % 4) + 1) as BiddingPosition;
  const before = calls
    .slice(0, i)
    .map((call, j) => ({ seat: seatOf(j), call }));
  return getBidMeaning(
    calls[i],
    relationship,
    bidMeaningContext(before, seatOf(i)),
  );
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
    expect(nt).toMatch(/19-21/);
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

  it("the cheapest 3-level major over interference after Cappelletti 2♦ is competitive", () => {
    expect(meaningOf("1NT 2♦ 2♠ 3♥")).toMatch(
      /choosing\/advancing your Cappelletti 2♦/,
    );
  });

  it("a fourth suit at the 1-level stays natural", () => {
    expect(meaningOf("1♣ P 1♦ P 1♥ P 1♠")).toMatch(/SECOND suit/);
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

  it("opener's new suit after a single raise is a game try", () => {
    expect(meaningOf("1♥ P 2♥ P 3♦")).toMatch(/GAME TRY/);
    expect(meaningOf("1♥ P 2♥ P 2♠")).not.toMatch(/REVERSE/);
  });

  it("an opener's later double is not explained as a takeout double", () => {
    expect(meaningOf("1♦ 1♠ P P X P 2♣ P 2♦")).not.toMatch(/takeout DOUBLER/);
  });

  it("the takeout doubler's raise of a 1NT advance is an invitation", () => {
    expect(meaningOf("1♠ X P 1NT P 2NT")).toMatch(/raising your notrump/);
  });

  it("a doubler's raise over interference at the cheapest level is no jump", () => {
    expect(meaningOf("1♦ X P 1♥ 2♠ 3♥")).not.toMatch(/JUMP raise/);
    expect(meaningOf("1♦ X P 1♥ 2♦ 3♥")).toMatch(/JUMP raise/);
  });
});

/** The first point range in a tooltip — what the seeded simulator compares
 *  against the maker's own message ("18-19 HCP", "6-9 support points"). */
function rangeOf(auction: string): string | undefined {
  return meaningOf(auction)
    .match(
      /\b(\d{1,2})\s*[-–]\s*(\d{1,2})\+?\s*(?:HCP|pts|points|total|support|TP)/i,
    )
    ?.slice(1, 3)
    .join("-");
}

describe("bid-meaning | point ranges match the maker's own message", () => {
  it("tells an opener's jump NT rebid (18-19) from the cheapest (12-14)", () => {
    expect(meaningOf("1♣ P 1♠ P 2NT")).toMatch(/JUMP/);
    expect(rangeOf("1♣ P 1♠ P 2NT")).toBe("18-19");
    expect(rangeOf("1♣ P 1♦ P 1♥ P 1♠ P 2NT")).toBe("18-19");
    expect(rangeOf("1♠ P 2♣ P 2NT")).toBe("12-14");
    // after a negative double, and when interference took the jump away
    expect(rangeOf("1♣ 1♠ X P 2NT")).toBe("18-19");
    expect(rangeOf("1♦ 2♣ X 3♣ 3NT")).toBe("12-19");
  });

  it("reads 3NT over a Jacoby 2NT as 15-17 with no shortness", () => {
    expect(rangeOf("1♥ P 2NT P 3NT")).toBe("15-17");
  });

  it("shows a strong 2♣ opener's NT rebid range by the room left", () => {
    expect(rangeOf("2♣ P 2♦ P 2NT")).toBe("22-24");
    expect(rangeOf("2♣ P 2♦ P 3NT")).toBe("25-27");
    // a 3-level positive (or interference) leaves 3NT as the cheapest NT
    expect(rangeOf("2♣ P 3♦ P 3NT")).toBe("22-27");
    expect(rangeOf("2♣ P 2♦ 3♥ 3NT")).toBe("22-27");
  });

  it("explains a balancing 1NT and the invite opposite it", () => {
    expect(meaningOf("1♥ P P 1NT")).toMatch(/BALANCING/);
    expect(rangeOf("1♥ P P 1NT")).toBe("11-14");
    expect(rangeOf("1♥ 1NT")).toBe("15-18");
    expect(rangeOf("1♥ P P 1NT P 2NT")).toBe("11-12");
  });

  it("reads 2NT after a transfer over partner's 1NT overcall as the invite", () => {
    expect(meaningOf("1♥ 1NT P 2♥ P 2♠ P 2NT")).toMatch(/INVITATIONAL/);
    expect(rangeOf("1♥ 1NT P 2♥ P 2♠ P 2NT")).toBe("8-9");
  });

  it("covers the weak raise over a takeout double", () => {
    expect(rangeOf("1♥ X 2♥")).toBe("0-9");
  });

  it("grades the opener's raise of a 1-level response by its level", () => {
    expect(meaningOf("1♣ P 1♦ P 1♥ P 1♠ P 2♠")).toMatch(/OPENER/);
    expect(rangeOf("1♣ P 1♦ P 1♥ P 1♠ P 2♠")).toBe("12-15");
    expect(rangeOf("1♣ P 1♠ P 3♠")).toBe("16-18");
    // the 3-level raise over their cuebid still skips the 2-level raise
    expect(rangeOf("1♣ 1♦ 1♠ 2♠ 3♠")).toBe("16-18");
  });

  it("reads the opener's re-raise after a preference as a game try", () => {
    expect(meaningOf("1♦ P 1♥ P 1♠ P 2♦ P 3♦")).toMatch(/GAME TRY/);
    expect(rangeOf("1♦ P 1♥ P 1♠ P 2♦ P 3♦")).toBe("16-18");
  });

  it("grades a game rebid in the opener's own suit by jump and response", () => {
    // the cheapest bid at game (accepting a cuebid raise) shows nothing extra
    expect(meaningOf("1♣ 1♥ 2♦ 3♦ 4♣ 4♥")).toMatch(/no extra strength/);
    expect(rangeOf("1♣ 1♥ 2♦ 3♦ 4♣ 4♥")).toBeUndefined();
    // a jump to game opposite a 2-level new suit (10+)
    expect(rangeOf("1♠ 3♣ 3♦ P 4♠")).toBe("16-21");
    expect(rangeOf("1♠ P 1NT P 4♠")).toBe("19-21");
    // a jump to game after the suit was already rebid places the contract
    expect(meaningOf("1♣ P 1♥ P 3♣ P 3♦ P 5♣")).toMatch(/already shown/);
    expect(rangeOf("1♣ P 1♥ P 3♣ P 3♦ P 5♣")).toBeUndefined();
  });
});

describe("bidding | tooltips from the third fresh audit", () => {
  it.each([
    ["2/1 jump rebid is forcing", "1♠ P 2♦ P 3♠", /FORCING/],
    [
      "preference after a jump shift is forcing",
      "1♦ P 1♠ P 3♣ P 3♦",
      /FORCING/,
    ],
    ["the doubler's notrump is strong", "P P 3♥ X P 3♠ P 3NT", /DOUBLER/],
    [
      "responder's re-raise is invitational",
      "P P P 1♦ P 1♠ P 2♠ P 3♠",
      /RESPONDER.*INVITATIONAL/,
    ],
    [
      "a game bid after 2♣ places the contract",
      "P P P 2♣ P 2♥ P 2NT P 4♥",
      /placing the contract at GAME/,
    ],
    ["the negative doubler's cue-bid", "1♥ 1♠ X 2♠ 3♣ P 3♠", /CUE-BID/],
    ["opener's raise of a jump shift", "1♥ P 3♦ P 4♦", /JUMP SHIFT/],
    [
      "answering opener's cue-bid",
      "1♣ 1♥ X P 2♥ P 2♠",
      /answering your CUE-BID/,
    ],
  ])("%s", (_name, auction, expected) => {
    expect(meaningOf(auction)).toMatch(expected);
  });

  it("a jump raise after an overcall is a limit raise; after a double, preemptive", () => {
    expect(meaningOf("1♥ 2♣ 3♥")).toMatch(/LIMIT raise/);
    expect(meaningOf("1♥ X 3♥")).toMatch(/PREEMPTIVE/);
  });

  it("a 2/1 preference is forcing only after opener's 3-level new suit", () => {
    expect(meaningOf("1♠ P 2♣ P 2♦ P 2♠")).toMatch(/not forcing/);
    expect(meaningOf("1♠ P 2♥ P 3♦ P 3♠")).toMatch(/FORCING/);
  });

  it("does not call a pull to opener's own suit a transfer correction", () => {
    expect(meaningOf("P 1♥ P 2♣ P 3♥ P 3NT P 4♥")).not.toMatch(/transferred/);
  });
});

describe("bid-meaning | tooltips from the fourth audit", () => {
  it.each([
    [
      "opener accepting a 2NT invite is not 18-19",
      "1♣ P 1♠ P 2♣ P 2NT P 3NT",
      /ACCEPTING your 2NT invitation/,
      /shows 18-19/,
    ],
    [
      "responder's jump to game is not the opener's 19-21",
      "1♣ P 1♠ P 2♣ P 4♠",
      /RESPONDER's JUMP TO GAME/,
      /19-21 pts/,
    ],
    [
      "opener's game over a cuebid raise accepts a limit+ raise",
      "1♠ 2♥ 3♥ P 4♠",
      /ACCEPTING your CUEBID raise/,
      /16-21/,
    ],
    [
      "responder's suit rebid is a weak sign-off",
      "1♣ P 1♥ P 1NT P 2♥",
      /SIGN-OFF/,
      /12-15/,
    ],
    [
      "an overcaller's suit rebid stays in the overcall range",
      "1♣ 1♥ X P 1♠ 2♥",
      /OVERCALLER.*8-16/,
      /12-15/,
    ],
    [
      "a weak two's rebid after 2NT is a minimum",
      "2♥ P 2NT P 3♥",
      /MINIMUM weak two/,
      /12-15/,
    ],
    [
      "an overcaller's game over the cuebid is a sound overcall",
      "1♣ P 1♦ 1♥ 2♣ 3♣ P 4♥",
      /SOUND overcall/,
      /forced|NO extra strength/,
    ],
    [
      "a 1NT overcaller's raise is competitive",
      "1♥ 1NT 2♥ 2♠ P 3♠",
      /COMPETITIVE/,
      /TOP of the range/,
    ],
    [
      "a jump raise of an overcall over a negative double is preemptive",
      "P P 1♦ 1♠ X 3♠",
      /jump raise of an overcall/,
      /Jordan/,
    ],
    ["a new suit over a takeout double is about 6-9", "1♦ X 1♠", /6-9/, /9-11/],
    [
      "a new major at game over a preempt is natural, to play",
      "1♦ 3♠ 4♥",
      /TO PLAY/,
      /fit in hearts/,
    ],
    [
      "raising the Stayman answer to 3 is invitational",
      "1NT P 2♣ P 2♥ P 3♥",
      /INVITATIONAL/,
      /6-9/,
    ],
    [
      "the penalty doubler's later suit shows the strong double",
      "P 1NT X 2♦ P 2♥ 2♠",
      /PENALTY double.*15\+/,
      /OVERCALL/,
    ],
    [
      "the Cappelletti relayer's new suit is natural, not a preference",
      "1NT 2♣ X 2♦ P 2♠ X 3♣",
      /natural clubs/,
      /PREFERENCE back/,
    ],
    [
      "responder's raise of opener's rebid minor is invitational",
      "1♣ P 1♠ P 2♣ P 3♣",
      /INVITATIONAL, about 10-12/,
      /6-9/,
    ],
  ])("%s", (_name, auction, expected, notExpected) => {
    const text = meaningOf(auction);
    expect(text).toMatch(expected);
    expect(text).not.toMatch(notExpected);
    expect(meaningOf(auction, "lho")).not.toMatch(notExpected);
  });

  it("partner's raise says 'your' suit", () => {
    expect(meaningOf("1♥ 2♣ 3♥")).toMatch(/RAISE of your 1♥/);
  });

  it("opener's reverse over interference still shows 17+", () => {
    expect(meaningOf("1♦ P 1♥ 2♣ 2♠")).toMatch(/REVERSE.*17\+/);
  });
});

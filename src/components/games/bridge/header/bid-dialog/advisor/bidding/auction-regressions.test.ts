/**
 * Full-auction regressions for review findings: each case is a real auction
 * (dealer North) run through deriveSituation → getRecommendation.
 * Hands use saycbridge order: clubs.diamonds.hearts.spades.
 */
import { describe, expect, it } from "vitest";
import { caseToInputs } from "../saycbridge/saycbridge-hand";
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
    expect(bid("K432.AK32.AKQ32.", "3C P")).toBe("4♥");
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
      // opener's raise of my 2/1 is forcing
      expect(bid("K32.AQ432.432.J2", "1S P 2D P 3D P")).toBe("3NT");
      // a 2/1 responder's 6-card rebid shows 10-12: game with 14+
      expect(bid("AQ2.32.KQ32.AKJ2", "1S P 2C P 2H P 3C P")).toBe("3NT");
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
        "Jordan 2NT, opener signs off: pass",
        "AKJ2.K.KJ654.753",
        "1S X 2N P 3S P",
        "Pass",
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

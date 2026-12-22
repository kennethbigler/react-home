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
    expect(bid("AK32.A32.KQJ2.A2", "1C P 1H P 3H P 5N P")).toBe("6♥");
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
      expect(bid("Q32.K32.KQ32.432", "1H P 3H P 5N P")).toBe("6♥");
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
      // the doubler's cue-bid is forcing for the advancer
      expect(bid("5432.432.K32.432", "1H X P 1S P 2H P")).toBe("2NT");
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
});

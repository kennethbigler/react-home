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

  it("completes partner's 4-level transfer over 2♣–2♦–3NT", () => {
    expect(bid("AQ2.KQ32.AK2.AK2", "2C P 2D P 3N P 4D P")).toBe("4♥");
  });
});

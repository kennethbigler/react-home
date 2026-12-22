/**
 * Regression suite from the saycbridge SAYC test corpus
 * (github.com/eseidel/saycbridge, BSD-3-Clause — see LICENSE-saycbridge.txt).
 *
 * Every case either matches saycbridge's expected call, or is listed in
 * saycbridge-divergences.json with a reason. Refresh the corpus with
 * `npm run fetch-saycbridge-tests` (the deploy script only reports new hands).
 */
import { describe, expect, it } from "vitest";
import { getRecommendation } from "../bidding/router";
import corpus from "./saycbridge-corpus.json";
import divergences from "./saycbridge-divergences.json";
import { caseToInputs, toCall, type SaycCase } from "./saycbridge-hand";

const cases = corpus.cases as SaycCase[];
const known = divergences.cases as Record<
  string,
  { verdict: string; expected: string; advisor: string; reason: string }
>;

const results = cases.map((c) => {
  const { hand, context } = caseToInputs(c);
  const got = getRecommendation(hand, context).bid;
  return { c, got, ok: got === toCall(c.expected) };
});

const describeCase = (r: (typeof results)[number]) =>
  `${r.c.id} ${r.c.group}: ${r.c.hand} [${r.c.history}] expected ${toCall(r.c.expected)}, advisor ${r.got}`;

describe("bidding | saycbridge SAYC corpus", () => {
  it("loads the corpus", () => {
    expect(cases.length).toBeGreaterThan(900);
  });

  it("matches saycbridge on every case that is not a known divergence", () => {
    const unexpected = results
      .filter((r) => !r.ok && !known[r.c.id])
      .map(describeCase);
    expect(unexpected).toEqual([]);
  });

  it("still gives the recorded call on every known divergence", () => {
    // A fixed case must be removed from the list; any other change to the
    // advisor's call on a divergent case must be re-triaged.
    const changed = results
      .filter((r) => known[r.c.id] && r.got !== known[r.c.id].advisor)
      .map((r) => `${r.c.id}: recorded ${known[r.c.id].advisor}, now ${r.got}`);
    expect(changed).toEqual([]);
  });

  it("was reviewed against saycbridge's current expected call", () => {
    // If upstream changes a listed case's expected call, the recorded
    // reason may no longer apply: re-triage it.
    const changed = results
      .filter(
        (r) => known[r.c.id] && toCall(r.c.expected) !== known[r.c.id].expected,
      )
      .map(
        (r) =>
          `${r.c.id}: reviewed against ${known[r.c.id].expected}, saycbridge now expects ${toCall(r.c.expected)}`,
      );
    expect(changed).toEqual([]);
  });

  it("lists only divergences that exist in the corpus", () => {
    const ids = new Set(cases.map((c) => c.id));
    expect(Object.keys(known).filter((id) => !ids.has(id))).toEqual([]);
  });

  it("gives every divergence a verdict and a reason", () => {
    const verdicts = [
      "ENGINE_GAP",
      "UPSTREAM_DEBATABLE",
      "UPSTREAM_WRONG",
      "NEEDS_CARD_DETAIL",
    ];
    const bad = Object.entries(known).filter(
      ([, d]) => !verdicts.includes(d.verdict) || !d.reason,
    );
    expect(bad).toEqual([]);
  });
});

describe("bidding | saycbridge converter", () => {
  it("reads hands in clubs.diamonds.hearts.spades order", () => {
    const { hand } = caseToInputs({
      id: "x",
      group: "g",
      hand: "K74.9.J98.KJT742",
      expected: "P",
      history: "",
      vul: "None",
    });
    expect([hand.spades, hand.hearts, hand.diamonds, hand.clubs]).toEqual([
      6, 3, 1, 3,
    ]);
    expect(hand.hcp).toBe(8);
  });

  it("maps calls and seats the hand after the history (dealer North)", () => {
    expect(toCall("1N")).toBe("1NT");
    expect(toCall("XX")).toBe("Redouble");
    const { seat, context } = caseToInputs({
      id: "x",
      group: "g",
      hand: "T9.AJ72.K65.Q732",
      expected: "3N",
      history: "1N P 2C P 2D P",
      vul: "E-W",
    });
    expect(seat).toBe(3);
    expect(context.vulnerability).toBe("they-only");
  });

  it("rejects a hand that does not have 13 cards", () => {
    expect(() =>
      caseToInputs({
        id: "bad",
        group: "g",
        hand: "AK2.A2.KQJ2.A2",
        expected: "P",
        history: "",
        vul: "None",
      }),
    ).toThrow(/13 cards/);
  });

  it("skips Stayman and transfers when asking about stoppers", () => {
    const { hand } = caseToInputs({
      id: "x",
      group: "g",
      hand: "A2.KQ3.J4.T98765",
      expected: "P",
      history: "1N P 2H",
      vul: "None",
    });
    expect(hand.hasStopperInOpponentSuit).toBeUndefined();
  });
});

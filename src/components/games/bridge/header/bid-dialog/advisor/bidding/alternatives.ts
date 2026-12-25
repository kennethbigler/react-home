import { getRecommendation } from "./router";
import { SUIT_NAMES, suitSymbol } from "./hand-evaluation";
import { isSafetyNetPass } from "./refinement-helpers";
import type { AuctionContext, BidRecommendation, Hand } from "./types";

/** Another call the advisor considered, and what would make it right. */
export interface AlternativeBid {
  bid: string;
  /** The engine's label for that call, e.g. "Limit Raise (10-12 support pts)". */
  label: string;
  /** Plain "why not": what your hand would need for this call instead. */
  whyNot: string;
  /** True when a 1-HCP change flips the call — a genuine close decision. */
  closeCall: boolean;
}

interface Variant {
  hand: Hand;
  whyNot: string;
  closeCall: boolean;
}

/**
 * Small "what if" changes to the hand, smallest first. Re-running the engine
 * on each shows which other calls are near, and exactly what separates them
 * from the recommendation — without needing the exact cards.
 */
function variants(hand: Hand): Variant[] {
  const out: Variant[] = [];
  const hcp = (delta: number): Variant | undefined => {
    const next = hand.hcp + delta;
    if (next < 0 || next > 37) return undefined;
    const n = Math.abs(delta);
    return {
      hand: { ...hand, hcp: next },
      whyNot: `needs ${n} ${delta > 0 ? "more" : "fewer"} HCP (you have ${hand.hcp})`,
      closeCall: n === 1,
    };
  };
  const push = (v: Variant | undefined) => v && out.push(v);

  push(hcp(1));
  push(hcp(-1));
  if (hand.hasStopperInOpponentSuit !== undefined) {
    out.push({
      hand: {
        ...hand,
        hasStopperInOpponentSuit: !hand.hasStopperInOpponentSuit,
      },
      whyNot: hand.hasStopperInOpponentSuit
        ? "only if you had NO stopper in their suit"
        : "needs a stopper in their suit (A, Kx, Qxx or Jxxx)",
      closeCall: false,
    });
  }
  if (hand.goodSuitQuality !== undefined) {
    out.push({
      // Only this hypothetical changes the honours behind the quality test.
      hand: {
        ...hand,
        holdings: undefined,
        goodSuitQuality: !hand.goodSuitQuality,
      },
      whyNot: hand.goodSuitQuality
        ? "only if your long suit were weak"
        : "needs a stronger long suit (2 of the top 3 honors, or 3 of the top 5)",
      closeCall: false,
    });
  }
  // One more card in a suit (taken from your longest other suit).
  for (const suit of SUIT_NAMES) {
    const donor = SUIT_NAMES.filter((s) => s !== suit).sort(
      (a, b) => hand[b] - hand[a],
    )[0];
    if (hand[donor] <= 1) continue;
    out.push({
      hand: { ...hand, [suit]: hand[suit] + 1, [donor]: hand[donor] - 1 },
      whyNot: `needs one more ${suitSymbol(suit)} (you have ${hand[suit]})`,
      closeCall: false,
    });
  }
  push(hcp(2));
  push(hcp(-2));
  push(hcp(3));
  push(hcp(-3));
  return out;
}

/**
 * Up to `limit` other calls near the recommendation, each with the smallest
 * hand change that would make it the advisor's choice.
 */
export function getAlternatives(
  hand: Hand,
  context: AuctionContext,
  rec: BidRecommendation,
  limit = 3,
): AlternativeBid[] {
  const seen = new Set<string>([rec.bid]);
  const alts: AlternativeBid[] = [];
  for (const v of variants(hand)) {
    const other = getRecommendation(v.hand, context);
    if (seen.has(other.bid) || isSafetyNetPass(other.category)) continue;
    seen.add(other.bid);
    alts.push({
      bid: other.bid,
      label: other.category,
      whyNot: v.whyNot,
      closeCall: v.closeCall,
    });
    if (alts.length >= limit) break;
  }
  return alts;
}

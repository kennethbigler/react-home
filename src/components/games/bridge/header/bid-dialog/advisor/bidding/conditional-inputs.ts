/**
 * The Bid Advisor's optional hand questions (aces, kings, a stopper in the
 * opponents' suit, suit quality, trump honors) and when each one is asked.
 * Shared by the UI and the saycbridge corpus harness, so the corpus measures
 * exactly what the UI recommends.
 */
import { SUIT_NAMES, suitFromBid, type SuitName } from "./hand-evaluation";
import { getRecommendation } from "./router";
import type { AuctionContext, Hand } from "./types";

type Situation = AuctionContext["situation"];

// Keep the aces input through the WHOLE Blackwood sequence — the kings
// follow-up needs the ace count to veto a grand slam with an ace missing.
const ACES_SITUATIONS = new Set<Situation>([
  "blackwood-ace-response",
  "blackwood-response",
  "blackwood-kings",
]);
const KINGS_SITUATIONS = new Set<Situation>([
  "blackwood-kings-response",
  "gerber-kings-response",
  "blackwood-kings",
]);

/** Which optional questions to show for this hand and auction. */
export interface HandQuestions {
  aces: boolean;
  kings: boolean;
  stopper: boolean;
  suitQuality: boolean;
  /** 2 of the top 3 trump honors — answers the Grand Slam Force. */
  topTrumpHonors: boolean;
  /** The agreed trump suit the honors question is about. */
  trumpSuit?: SuitName;
  /** The opponents' natural suit the stopper question is about. */
  opponentSuit?: SuitName;
  /** The longest suit (spades first on ties) the quality question is about. */
  longSuit: SuitName;
  /** What the quality answer decides — picks the question's wording. */
  suitQualityPurpose: "preempt" | "strong" | "general";
}

/**
 * The opponents' NATURAL suit: RHO's, else LHO's. A Stayman or transfer
 * reply to their own notrump (2♣/2♦/2♥ over 1NT, 3♣/3♦/3♥ over 2NT) is
 * artificial, so it is skipped.
 */
function opponentNaturalSuit(context: AuctionContext): SuitName | undefined {
  const { lhoBid, rhoBid } = context;
  const natural = (bid: string | undefined, other: string | undefined) => {
    const artificial =
      (other === "1NT" && /^2[♣♦♥]$/.test(bid ?? "")) ||
      (other === "2NT" && /^3[♣♦♥]$/.test(bid ?? ""));
    return artificial ? undefined : suitFromBid(bid);
  };
  return natural(rhoBid, lhoBid) ?? natural(lhoBid, rhoBid);
}

/**
 * Ask a question only when its answer changes the recommended call — the
 * engine is compared both ways (a few µs per call).
 */
export function getHandQuestions(
  hand: Hand,
  context: AuctionContext,
): HandQuestions {
  const differs = (key: "hasStopperInOpponentSuit" | "goodSuitQuality") =>
    getRecommendation({ ...hand, [key]: true }, context).bid !==
    getRecommendation({ ...hand, [key]: false }, context).bid;
  const opponentSuit = opponentNaturalSuit(context);
  const longSuit = SUIT_NAMES.reduce((best, s) =>
    hand[s] > hand[best] ? s : best,
  );
  const { situation } = context;
  const suitQualityPurpose =
    situation === "opening" && hand[longSuit] >= 9 && hand.hcp >= 12
      ? "strong"
      : (situation === "opening" || situation === "overcalling") &&
          hand[longSuit] >= 6 &&
          hand.hcp >= 5 &&
          hand.hcp <= 10
        ? "preempt"
        : "general";
  return {
    aces: ACES_SITUATIONS.has(situation),
    kings: KINGS_SITUATIONS.has(situation),
    stopper: opponentSuit !== undefined && differs("hasStopperInOpponentSuit"),
    suitQuality: differs("goodSuitQuality"),
    topTrumpHonors: situation === "grand-slam-force-response",
    trumpSuit: suitFromBid(context.agreedSuit),
    opponentSuit,
    longSuit,
    suitQualityPurpose,
  };
}

/**
 * The hand the engine should see: answers to questions that are not shown
 * are dropped, so stale input from an earlier auction can't skew the call.
 */
export function answeredHand(hand: Hand, questions: HandQuestions): Hand {
  return {
    ...hand,
    aces: questions.aces || questions.kings ? hand.aces : undefined,
    kings: questions.kings ? hand.kings : undefined,
    hasStopperInOpponentSuit: questions.stopper
      ? hand.hasStopperInOpponentSuit
      : undefined,
    goodSuitQuality: questions.suitQuality ? hand.goodSuitQuality : undefined,
    topTrumpHonors: questions.topTrumpHonors ? hand.topTrumpHonors : undefined,
  };
}

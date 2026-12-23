/**
 * Small helpers shared by the refinement modules, the situation handlers
 * and the contextual fallback.
 */
import { analyzeHand } from "./hand-evaluation";
import type { BidRecommendation, Hand } from "./types";

/** A medium-confidence recommendation with no expected responses. */
// Categories other rules key off — shared so a label edit can't silently
// change behaviour.
/** The safety net's category when a handler's call is no longer legal. */
export const INTENDED_BID_UNAVAILABLE =
  "Pass (Intended Bid No Longer Available)";
export const DOUBLE_NOT_AVAILABLE = "Pass (Double Not Available)";
export const REDOUBLE_NOT_AVAILABLE = "Pass (Redouble Not Available)";
/** Responder passing partner's game bid. */
export const ACCEPT_PARTNERS_GAME = "Accept Partner's Game";

/** A pass the safety net substituted for an unavailable call. */
export const isSafetyNetPass = (category: string) =>
  category === INTENDED_BID_UNAVAILABLE ||
  category === DOUBLE_NOT_AVAILABLE ||
  category === REDOUBLE_NOT_AVAILABLE;

export const rec = (
  hand: Hand,
  bid: string,
  category: string,
  reasoning: string,
  tells: string,
): BidRecommendation => ({
  bid,
  category,
  reasoning,
  handAnalysis: analyzeHand(hand),
  whatYourBidTellsPartner: tells,
  expectedResponses: [],
  confidence: "medium",
});

/** True for a game-level (or higher) contract bid: 3NT, 4♥/4♠/4NT, 5+. */
export const isGameOrMore = (b: string) =>
  /^[567]/.test(b) ||
  (b[0] === "3" && b.endsWith("NT")) ||
  (b[0] === "4" && (/[♥♠]$/.test(b) || b.endsWith("NT")));

/**
 * Small helpers shared by the refinement modules, the situation handlers
 * and the contextual fallback.
 */
import { analyzeHand } from "./hand-evaluation";
import type { BidRecommendation, Hand } from "./types";

/** A medium-confidence recommendation with no expected responses. */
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

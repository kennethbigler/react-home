/**
 * Auction-aware replacements for the router's generic "intended bid no
 * longer available" pass.
 */
import { BID_ORDER, cheapestBidAbove, isRealBid } from "./bid-order";
import { analyzeHand, suitFromBid, suitSymbol } from "./hand-evaluation";
import { isGameOrMore, rec } from "./refinement-helpers";
import type { AuctionContext, BidRecommendation, Hand } from "./types";

/**
 * Auction-aware replacements for the generic "intended bid no longer
 * available" pass, for spots where the right call is knowable:
 *  - partner has placed the contract at the 6/7 level → pass;
 *  - partner raised my opened suit and the opponents outbid us → compete per
 *    the Law of Total Tricks, else pass;
 *  - partner has said nothing since my last bid → my hand is described, pass;
 *  - transfer completion / super-accept / reverse-strength new suit spots;
 *  - a weak hand jumped over by the opponents → pass.
 */
const REBID_SITUATIONS = new Set<AuctionContext["situation"]>([
  "rebid-after-suit",
  "rebid-after-nt",
  "responder-rebid",
]);

export function contextualFallback(
  hand: Hand,
  context: AuctionContext,
  floor: string,
  intended: string[],
): BidRecommendation | undefined {
  const { partnerBid } = context;
  const analysis = analyzeHand(hand);
  const floorIdx = BID_ORDER.indexOf(floor);
  const cheapestIn = (sym: string) => cheapestBidAbove(floor, sym);
  const want = intended[0];

  // After my rebid over partner's negative double, partner's notrump is an
  // invitation: accept with extras, else pass.
  if (
    context.situation === "rebid-after-negative-double" &&
    partnerBid?.endsWith("NT") &&
    context.myPreviousBid !== context.myFirstBid
  ) {
    const accept = hand.hcp >= 15 && BID_ORDER.indexOf("3NT") > floorIdx;
    return rec(
      hand,
      accept ? "3NT" : "Pass",
      accept
        ? "Accept Partner's Notrump Invitation"
        : "Pass Partner's Notrump (Minimum)",
      `Partner's ${partnerBid} after your rebid invites game in notrump. With ${hand.hcp} HCP ${accept ? "accept: 3NT" : "you have a minimum — pass"}.`,
      accept ? "Accepting — game." : "Minimum — stopping.",
    );
  }

  // Partner super-accepted my transfer (3 of my major): any invitational
  // hand now has game.
  if (
    context.situation === "transfer-response" &&
    isRealBid(partnerBid) &&
    /^3[♥♠]$/.test(partnerBid) &&
    hand.hcp >= 7 &&
    floorIdx < BID_ORDER.indexOf(`4${partnerBid[1]}`)
  ) {
    const game = `4${partnerBid[1]}`;
    return {
      bid: game,
      category: "Accept the Super-Accept (Bid Game)",
      reasoning: `Partner jumped to ${partnerBid} — a SUPER-ACCEPT showing a maximum 1NT (17) with 4-card support. Your invitational hand now has enough for game: bid ${game}.`,
      handAnalysis: analysis,
      whatYourBidTellsPartner: "Enough to accept your maximum — game.",
      expectedResponses: [],
      confidence: "high",
    };
  }

  // My transfer completion was blocked by interference: complete at the
  // 3-level only with 4+ support, else pass (partner can still bid).
  const myNTOpening = context.myFirstBid ?? context.myPreviousBid;
  if (
    context.situation === "rebid-after-nt" &&
    myNTOpening === "1NT" &&
    want &&
    /^2[♥♠]$/.test(want)
  ) {
    const suit = suitFromBid(want)!;
    const next = cheapestIn(want[1]);
    if (hand[suit] >= 4 && next && Number(next[0]) <= 3) {
      return rec(
        hand,
        next,
        "Complete the Transfer Over Interference (4-Card Support)",
        `The opponents' ${floor} took away the simple transfer completion (${want}). With 4+ ${suit} you still want to show the fit: bid ${next}.`,
        `4+ ${suit} — a real fit despite the interference.`,
      );
    }
    return rec(
      hand,
      "Pass",
      "Pass — Transfer Blocked, No Extra Support",
      `The opponents' ${floor} took away the transfer completion (${want}). With fewer than 4 ${suit}, pass: partner knows you hold at least 2, and can still bid ${suit} or double.`,
      `No 4-card ${suit} support.`,
    );
  }

  // My Stayman denial (2♦/3♦) was blocked by interference: pass denies a
  // major just as well, and partner can still act.
  if (
    context.situation === "rebid-after-nt" &&
    ((myNTOpening === "1NT" && want === "2♦") ||
      (myNTOpening === "2NT" && want === "3♦"))
  ) {
    return rec(
      hand,
      "Pass",
      "Pass — Stayman Interrupted, No 4-Card Major",
      `Partner asked with Stayman, but the opponents' ${floor} took away your ${want} denial. With no 4-card major, pass — that still says "no major". Partner can double, bid notrump with a stopper, or bid on.`,
      "No 4-card major.",
    );
  }

  // Opener's new suit lifted out of the 1-level by interference: with
  // reverse values (17+) bid it at the 2-level anyway.
  if (
    context.situation === "rebid-after-suit" &&
    want &&
    /^1[♥♠]$/.test(want) &&
    hand.hcp >= 17
  ) {
    const next = cheapestIn(want[1]);
    if (next && Number(next[0]) <= 2) {
      return rec(
        hand,
        next,
        "New Suit Over Interference (17+, Reverse Values)",
        `The opponents' ${floor} took away ${want}. With ${hand.hcp} HCP you have reverse values, so show the suit at the 2-level anyway: ${next}. Forcing one round.`,
        `17+ HCP with 4+ ${suitFromBid(want)}. Forcing.`,
      );
    }
  }

  const outbidPass = (reasoning: string): BidRecommendation => ({
    bid: "Pass",
    category: "Pass (Outbid by the Opponents)",
    reasoning,
    handAnalysis: analysis,
    whatYourBidTellsPartner: "Not enough to compete at this level.",
    expectedResponses: [],
    confidence: "medium",
  });
  // Partner has already bid GAME (or more) and that bid is the floor: the
  // contract is placed — pass rather than "correct" a partscore plan.
  const generalPass = (): BidRecommendation | undefined => {
    if (
      isRealBid(partnerBid) &&
      partnerBid === floor &&
      isGameOrMore(partnerBid)
    ) {
      return {
        bid: "Pass",
        category: "Pass (Partner Placed the Contract)",
        reasoning: `Partner has bid ${partnerBid} — a game (or higher) bid made knowing what your earlier bids showed. Partner has placed the contract: pass.`,
        handAnalysis: analysis,
        whatYourBidTellsPartner: `Accepting ${partnerBid}.`,
        expectedResponses: [],
        confidence: "high",
      };
    }
    // The OPPONENTS outbid a partscore I meant to bid: competing higher would
    // promise extra length or strength the hand does not have.
    const oppSetFloor = floor !== partnerBid && floor !== context.myPreviousBid;
    if (oppSetFloor && want && isRealBid(want) && !isGameOrMore(want)) {
      return outbidPass(
        `You planned a partscore (${intended.join("/")}), but the opponents have bid ${floor}. Bidding higher now would promise extra length or strength you have not got — pass. Partner, who knows your hand, can still double or bid on.`,
      );
    }
    if (oppSetFloor && want && isRealBid(want) && isGameOrMore(floor)) {
      return outbidPass(
        `You wanted ${intended.join("/")}, but the opponents have bid game (${floor}). Going higher would be a sacrifice decision — and your earlier bids already told partner your hand. Pass; partner can double them or bid on.`,
      );
    }
    return undefined;
  };
  if (!REBID_SITUATIONS.has(context.situation)) {
    const general = generalPass();
    if (general) return general;
    // A weak hand whose natural call was jumped over: pass is right.
    return hand.hcp <= 9
      ? outbidPass(
          `The opponents have bid up to ${floor}, past the call you wanted (${intended.join("/")}). With ${hand.hcp} HCP you are not strong enough to bid at this level — pass. Partner can still act.`,
        )
      : undefined;
  }
  // Partner RAISED my major and the opponents outbid us: with game values
  // the fit is known — bid the game.
  const myMajor = suitFromBid(context.myFirstBid);
  if (
    context.situation === "responder-rebid" &&
    (myMajor === "hearts" || myMajor === "spades") &&
    suitFromBid(partnerBid) === myMajor &&
    hand.hcp >= 10
  ) {
    const game = `4${suitSymbol(myMajor)}`;
    if (BID_ORDER.indexOf(game) > floorIdx) {
      return rec(
        hand,
        game,
        "Bid Game in the Agreed Major Over Their Interference",
        `Partner raised your ${myMajor}, so the fit is agreed. The opponents' ${floor} took away the call you wanted (${intended.join("/")}), but with ${hand.hcp} HCP game is right: ${game}.`,
        `Game in our ${myMajor} fit.`,
      );
    }
  }
  if (context.situation === "responder-rebid" && hand.hcp <= 9) {
    return outbidPass(
      `The opponents' ${floor} took away the call you wanted (${intended.join("/")}). With only ${hand.hcp} HCP — and the interference releasing you from partner's forcing bid — pass. Partner can still act.`,
    );
  }
  if (isRealBid(partnerBid) && Number(partnerBid[0]) >= 6) {
    return {
      bid: "Pass",
      category: "Pass (Partner Placed the Slam)",
      reasoning: `Partner has bid ${partnerBid} — a slam that places the final contract. Partner is the captain here: pass.`,
      handAnalysis: analysis,
      whatYourBidTellsPartner: "Accepting your slam.",
      expectedResponses: [],
      confidence: "high",
    };
  }
  const opening = context.myFirstBid ?? context.myPreviousBid;
  const mySuit = suitFromBid(opening);
  if (
    context.situation === "rebid-after-suit" &&
    mySuit &&
    isRealBid(partnerBid) &&
    suitFromBid(partnerBid) === mySuit
  ) {
    const isMajor = mySuit === "hearts" || mySuit === "spades";
    const total = hand[mySuit] + (isMajor ? 3 : 4);
    const lawLevel = total - 6;
    const sym = opening!.slice(1);
    const next = cheapestBidAbove(floor, sym);
    const nextLevel = next ? Number(next[0]) : 8;
    if (next && nextLevel <= Math.min(lawLevel, 4)) {
      return rec(
        hand,
        next,
        "Competitive Rebid (Law of Total Tricks)",
        `Partner raised your ${mySuit}, and the opponents have competed to ${floor}. With ${hand[mySuit]} ${mySuit} opposite partner's ${isMajor ? "3" : "4"}+ your side holds about ${total} trumps — the Law of Total Tricks says you can safely compete to the ${lawLevel}-level. Bid ${next}: this is competitive, not a game try.`,
        `Extra ${mySuit} length — competing, not inviting. Pass unless you have a clear extra.`,
      );
    }
    return rec(
      hand,
      "Pass",
      "Pass (Opponents Outbid Our Fit)",
      `Partner raised your ${mySuit}, but the opponents have competed to ${floor}. ${nextLevel <= lawLevel ? `Bidding ${next ?? "on"} above game level would be a sacrifice, and partner's raise was limited — leave that decision to partner.` : `With about ${total} combined trumps the Law of Total Tricks says stop at the ${lawLevel}-level — bidding on is not safe.`} Pass (partner can still double with a good defensive hand).`,
      "No extra length to compete further.",
    );
  }
  const mine = context.myPreviousBid;
  if (
    isRealBid(mine) &&
    (!isRealBid(partnerBid) ||
      BID_ORDER.indexOf(mine) > BID_ORDER.indexOf(partnerBid))
  ) {
    return rec(
      hand,
      "Pass",
      "Pass (Hand Already Described)",
      `Your ${mine} already described your hand, and partner has added nothing since. The opponents' ${floor} does not change that — bidding again would count the same values twice. Pass; partner can still act.`,
      `Nothing beyond my ${mine}.`,
    );
  }
  return generalPass();
}

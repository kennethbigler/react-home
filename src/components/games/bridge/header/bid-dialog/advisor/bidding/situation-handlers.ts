/**
 * Auction-aware handlers the router dispatches to: they combine the base
 * phase handlers with the context flags (passed hand, balancing, systems
 * on/off) for specific auctions.
 */
import {
  BID_ORDER,
  cheapestBidAbove,
  highestBid,
  isJumpOver,
  isRealBid,
} from "./bid-order";
import { getStaymanFollowUp } from "./conventions";
import { getStaymanOpenerRebid } from "./nt-rebids";
import { getNegativeDouble } from "./overcalls";
import { getResponseToSuit } from "./responses";
import {
  analyzeHand,
  calcTPWithFit,
  hasShortness,
  SUIT_NAMES,
  suitFromBid,
  suitSymbol,
} from "./hand-evaluation";
import { isGameOrMore, rec } from "./refinement-helpers";
import type {
  AuctionContext,
  BidRecommendation,
  Hand,
  Vulnerability,
} from "./types";

export function respondToSuitOpening(
  hand: Hand,
  context: AuctionContext,
): BidRecommendation {
  const pOpen = context.partnerBid ?? "1♠";
  const pSuitRS = suitFromBid(pOpen);
  const openingRS = /^1[♣♦♥♠]$/.test(pOpen);
  const supportRS = pSuitRS ? hand[pSuitRS] : 0;
  const shortRS = hasShortness(hand);
  if (openingRS && pSuitRS) {
    const isMajorRS = pSuitRS === "hearts" || pSuitRS === "spades";
    // Passed hand with 3+ support and limit values: the jump raise is
    // the top call (a new suit would not be forcing).
    if (
      context.iAmPassedHand &&
      isMajorRS &&
      supportRS >= 3 &&
      calcTPWithFit(hand) >= 10 &&
      hand.hcp >= 9
    ) {
      return rec(
        hand,
        `3${pOpen[1]}`,
        "Passed-Hand Limit Raise",
        `As a passed hand you can't make a forcing bid, so show your ${supportRS}-card ${pSuitRS} support and limit-raise values (${hand.hcp} HCP${shortRS ? " plus shortness" : ""}) directly: 3${pOpen[1]}.`,
        `Limit raise (10-12) — passed hand.`,
      );
    }
    // A strong JUMP SHIFT promises 17+ in SAYC; the advisor waits for 19+
    // (saycbridge fj20su: 17 HCP bids the new suit first).
    const jsSuit = SUIT_NAMES.find((n) => n !== pSuitRS && hand[n] >= 5);
    if (!context.iAmPassedHand && hand.hcp >= 19 && jsSuit) {
      const cheap = cheapestBidAbove(pOpen, suitSymbol(jsSuit))!;
      const js = `${parseInt(cheap[0]) + 1}${cheap.slice(1)}`;
      return rec(
        hand,
        js,
        "Strong Jump Shift (19+)",
        `With ${hand.hcp} HCP and ${hand[jsSuit]} ${jsSuit}, slam is in view: jump shift to ${js} — game-forcing with slam interest.`,
        `19+ HCP, 5+ ${jsSuit} — game forcing, slam interest.`,
      );
    }
    // Game values with a long fit for partner's MINOR, shortness and no
    // 4-card major: bid the minor game.
    if (
      !isMajorRS &&
      supportRS >= 5 &&
      hand.hcp >= 13 &&
      hand.hcp <= 15 &&
      shortRS &&
      hand.hearts < 4 &&
      hand.spades < 4 &&
      // with a 5-card side suit, show it first (game-forcing new suit)
      !SUIT_NAMES.some((n) => n !== pSuitRS && hand[n] >= 5)
    ) {
      return rec(
        hand,
        `5${pOpen[1]}`,
        "Raise the Minor to Game (Long Fit, Shortness)",
        `With ${supportRS} ${pSuitRS}, ${hand.hcp} HCP, shortness and no 4-card major, bid game in partner's minor: 5${pOpen[1]}. A 2NT response would promise a balanced hand.`,
        `Game values, long ${pSuitRS} fit, shortness.`,
      );
    }
  }
  const responseRS = getResponseToSuit(hand, pOpen);
  // A passed hand's new suit is natural but NOT forcing.
  if (
    context.iAmPassedHand &&
    responseRS.category.startsWith("2-Over-1 New Suit")
  ) {
    return {
      ...responseRS,
      category: "New Suit by a Passed Hand (10-12, Not Forcing)",
      reasoning: `As a passed hand you hold at most about 12 HCP, so a new suit is natural but NOT forcing. With ${hand.hcp} HCP and no fit for partner, bid ${responseRS.bid} — 1NT (6-9) would undersell the hand.`,
      whatYourBidTellsPartner: `10-12 HCP and a real ${responseRS.bid.slice(1)} suit — not forcing (passed hand).`,
    };
  }
  return responseRS;
}

export function negativeDoubleInContext(
  hand: Hand,
  context: AuctionContext,
  vul: Vulnerability,
): BidRecommendation {
  const openND = context.myPreviousBid ?? "1♣";
  const ocND = context.rhoBid ?? "1♠";
  const base = getNegativeDouble(hand, openND, ocND, vul);
  const openSuitND = suitFromBid(openND);
  const ocLevel = parseInt(ocND[0]) || 1;
  const unbidMajors = (["hearts", "spades"] as const).filter(
    (m) => m !== openSuitND && m !== suitFromBid(ocND),
  );
  const fourMajor = unbidMajors.find((m) => hand[m] >= 4);
  // Passed hand with 3+ support for partner's MAJOR and limit-raise
  // values: jump-raise now (a new suit is not forcing from a passed hand).
  if (
    context.iAmPassedHand &&
    openSuitND &&
    (openSuitND === "hearts" || openSuitND === "spades") &&
    hand[openSuitND] >= 3 &&
    hand.hcp >= 10 &&
    hand.hcp <= 12
  ) {
    const jump = cheapestBidAbove(ocND, openND.slice(1));
    const jumpBid = jump
      ? `${parseInt(jump[0]) + 1}${jump.slice(1)}`
      : undefined;
    if (jumpBid && parseInt(jumpBid[0]) <= 3) {
      return rec(
        hand,
        jumpBid,
        "Passed-Hand Limit Raise in Competition",
        `You are a passed hand, so a new suit would not be forcing. With ${hand[openSuitND]}-card ${openSuitND} support and ${hand.hcp} HCP, show the limit raise now: ${jumpBid}.`,
        `Limit raise (10-12) with ${openSuitND} support — passed hand.`,
      );
    }
  }
  // A negative double over a JUMP overcall (or at the 3-level) needs
  // about 8+; with less, pass.
  const ocWasJump =
    ocLevel === 2 &&
    !ocND.endsWith("NT") &&
    BID_ORDER.indexOf(`1${ocND.slice(1)}`) > BID_ORDER.indexOf(openND);
  if (base.bid === "Double" && (ocWasJump || ocLevel >= 3) && hand.hcp < 8) {
    return rec(
      hand,
      "Pass",
      "Pass (Too Weak to Double Their Jump Overcall)",
      `Over their jump overcall a negative double pushes partner to the 3-level, so it needs about 8+ points. With ${hand.hcp} HCP, pass — partner can still reopen.`,
      "Weak — nothing to say at this level.",
    );
  }
  // With an unbid 4-card major and under 10 HCP, the negative double is
  // the descriptive call — a cue-bid raise of partner's MINOR shows 10+.
  const oneLevelMajor =
    fourMajor && cheapestBidAbove(ocND, suitSymbol(fourMajor));
  if (
    /Cuebid Raise|Negative Double/.test(base.category) &&
    fourMajor &&
    oneLevelMajor?.[0] === "1" &&
    unbidMajors.length === 2 &&
    hand[unbidMajors.find((m) => m !== fourMajor)!] < 4
  ) {
    return rec(
      hand,
      oneLevelMajor,
      "Natural 1-Level Major (Negative Double Would Show Both)",
      `After ${openND}–(${ocND}) a negative double promises BOTH majors. With only ${fourMajor}, bid ${oneLevelMajor} naturally.`,
      `4+ ${fourMajor}.`,
    );
  }
  if (
    /Cuebid Raise/.test(base.category) &&
    fourMajor &&
    hand.hcp >= 8 &&
    hand.hcp < 10 &&
    openSuitND &&
    (openSuitND === "clubs" || openSuitND === "diamonds")
  ) {
    return rec(
      hand,
      "Double",
      "Negative Double (4-Card Major, Under 10)",
      `With ${hand.hcp} HCP and 4 ${fourMajor}, make a negative double — it shows the unbid major. A cue-bid raise of partner's ${openSuitND} would promise 10+.`,
      `4+ ${fourMajor}, about 8-9 points.`,
    );
  }
  return base;
}

export function staymanResponseInContext(
  hand: Hand,
  context: AuctionContext,
): BidRecommendation {
  // Opener DOUBLED their overcall of my Stayman: that is for PENALTY. With
  // any length in their suit, leave it in.
  const theirSuit = suitFromBid(context.lhoBid ?? context.rhoBid);
  if (context.partnerBid === "Double" && theirSuit && hand[theirSuit] >= 2) {
    return rec(
      hand,
      "Pass",
      "Pass Partner's Penalty Double",
      `Partner doubled their ${context.lhoBid ?? context.rhoBid} — after your Stayman that is for PENALTY, and with ${hand[theirSuit]} ${theirSuit} you are happy to defend. Pass.`,
      "Defending their contract doubled.",
    );
  }
  // Partner's 1NT was a BALANCING overcall (11-14, not 15-17): value my
  // hand ~3 HCP lower so the 1NT-opening game thresholds don't apply.
  if (context.partnerNTWasBalancing && hand.hcp >= 3) {
    return withBalancingNTShift(hand, -3, (h) =>
      getStaymanFollowUp(
        h,
        context.partnerBid ?? "2♦",
        context.partnerContinuation,
      ),
    );
  }
  return getStaymanFollowUp(
    hand,
    context.partnerBid ?? "2♦",
    context.partnerContinuation,
    context.partnerFirstBid === "2NT",
  );
}

export function staymanOpenerRebidInContext(
  hand: Hand,
  context: AuctionContext,
): BidRecommendation {
  // After Stayman, responder's NEW minor at the 3-level is natural and
  // forcing: with no fit, bid 3NT.
  if (
    !context.wasTransferCompletion &&
    (context.partnerBid === "3♣" || context.partnerBid === "3♦") &&
    context.myFirstBid === "1NT" &&
    hand[suitFromBid(context.partnerBid)!] < 4
  ) {
    return rec(
      hand,
      "3NT",
      "3NT Over Responder's Natural Minor (After Stayman)",
      `Partner's ${context.partnerBid} after Stayman is natural and forcing (a minor-suit hand with game interest). Without a fit for it, bid 3NT.`,
      "No fit for your minor — 3NT.",
    );
  }
  // After 1NT–2♦/2♥–(completion), responder's new suit at the 3-level is
  // natural and game-forcing (5-5): raise a major with 3+, else 3NT.
  const otherMajorBid = context.myPreviousBid === "2♥" ? "3♠" : "3♥";
  if (
    context.wasTransferCompletion &&
    context.myFirstBid === "1NT" &&
    (context.myPreviousBid === "2♥" || context.myPreviousBid === "2♠") &&
    (context.partnerBid === "3♣" ||
      context.partnerBid === "3♦" ||
      context.partnerBid === otherMajorBid)
  ) {
    const transferred = context.myPreviousBid === "2♥" ? "hearts" : "spades";
    const second = suitFromBid(context.partnerBid)!;
    // the longer major fit wins (the transferred suit on a tie)
    const major =
      (second === "hearts" || second === "spades") &&
      hand[second] > hand[transferred]
        ? second
        : transferred;
    const bid = hand[major] >= 3 ? `4${suitSymbol(major)}` : "3NT";
    return {
      bid,
      category: "Answer Responder's Game-Forcing Second Suit",
      reasoning: `Partner transferred to ${major} (5+) and then bid ${context.partnerBid} — a second suit, forcing to game. ${bid === "3NT" ? `With only ${hand[major]} ${major}, bid 3NT.` : `With ${hand[major]} ${major} you have an 8-card fit: bid ${bid}.`}`,
      handAnalysis: analyzeHand(hand),
      whatYourBidTellsPartner:
        bid === "3NT"
          ? `No ${major} fit — 3NT.`
          : `3+ ${major} — game in the major.`,
      expectedResponses: [],
      confidence: "medium",
    };
  }
  // My 1NT was a BALANCING overcall (11-14): value the hand ~3 HCP
  // higher so partner's invitations are answered on the 11-14 scale.
  if (context.myNTWasBalancing) {
    return withBalancingNTShift(hand, 3, (h) =>
      getStaymanOpenerRebid(
        h,
        context.myPreviousBid ?? "2♦",
        context.partnerBid ?? "2NT",
        context.wasTransferCompletion ?? false,
        context.partnerHasNothingNew ?? false,
      ),
    );
  }
  return getStaymanOpenerRebid(
    hand,
    context.myPreviousBid ?? "2♦",
    context.partnerBid ?? "2NT",
    context.wasTransferCompletion ?? false,
    context.partnerHasNothingNew ?? false,
  );
}

/** Partner doubled the opponents' artificial Stayman/transfer: lead-directing. */
export function leadDirectingAdvance(
  hand: Hand,
  context: AuctionContext,
): BidRecommendation | undefined {
  // Partner doubled the opponents' artificial Stayman/transfer after
  // their 1NT: LEAD-DIRECTING (it shows that suit), not takeout.
  const ldSuit =
    !context.partnerOpened &&
    context.auctionOpeningBid === "1NT" &&
    context.doubledBid &&
    /^2[♣♦♥]$/.test(context.doubledBid)
      ? suitFromBid(context.doubledBid)
      : undefined;
  if (ldSuit) {
    const floor = highestBid([context.lhoBid, context.rhoBid]);
    const sym = suitSymbol(ldSuit);
    const raise = cheapestBidAbove(floor ?? "1NT", sym);
    if (raise && Number(raise[0]) <= 3 && hand[ldSuit] >= 3 && hand.hcp >= 8) {
      return rec(
        hand,
        raise,
        "Raise Partner's Lead-Directing Suit",
        `Partner's double of their artificial ${context.doubledBid} was lead-directing: it shows a good ${ldSuit} suit, not a takeout double. With ${hand[ldSuit]} ${ldSuit} and ${hand.hcp} HCP you have a fit — compete with ${raise}.`,
        `${ldSuit} support — competing.`,
      );
    }
    return rec(
      hand,
      "Pass",
      "Pass — Partner's Double Was Lead-Directing",
      `Partner's double of their artificial ${context.doubledBid} asks for a ${ldSuit} lead — it is not a takeout double, so you are not forced to bid. Pass, and lead ${ldSuit} if you are on lead.`,
      "Nothing to add.",
    );
  }
  return undefined;
}

/** Partner's 5NT or 4-level transfer after my notrump bid. */
export function notrumpOpenerOverride(
  hand: Hand,
  context: AuctionContext,
): BidRecommendation | undefined {
  // Partner's 5NT over my NT opening (no 4NT first): quantitative —
  // "pick a slam". Accept with 6NT.
  if (context.partnerBid === "5NT") {
    return rec(
      hand,
      "6NT",
      "Accept Partner's 5NT Slam Invitation",
      "Partner's 5NT after your notrump opening (with no 4NT first) invites slam — 6NT at least, 7NT if you are maximum and partner is too. Bid 6NT.",
      "Accepting the small slam.",
    );
  }
  // 2♣–2♦–3NT–4♦/4♥: partner's 4-level transfer (systems on over my
  // 25-27 3NT) — complete it.
  if (
    context.myFirstBid === "2♣" &&
    context.myPreviousBid === "3NT" &&
    (context.partnerBid === "4♦" || context.partnerBid === "4♥")
  ) {
    const bid = context.partnerBid === "4♦" ? "4♥" : "4♠";
    return {
      bid,
      category: "Complete Partner's Transfer Over 3NT",
      reasoning: `Systems are on over your 3NT (25-27), so partner's ${context.partnerBid} is a transfer showing 6+ ${bid === "4♥" ? "hearts" : "spades"}. Complete it: ${bid}.`,
      handAnalysis: analyzeHand(hand),
      whatYourBidTellsPartner: "Transfer completed.",
      expectedResponses: [],
      confidence: "high",
    };
  }
  return undefined;
}

/**
 * After my Cappelletti 2♦ (both majors), partner's JUMP to 3♥/3♠ invites
 * game (10+ with a fit): accept with about 14+.
 */
export function cappellettiJumpAnswer(
  hand: Hand,
  context: AuctionContext,
): BidRecommendation | undefined {
  const pBid = context.partnerBid ?? "";
  if (
    context.myPreviousBid !== "2♦" ||
    context.auctionOpeningBid !== "1NT" ||
    !/^3[♥♠]$/.test(pBid)
  )
    return undefined;
  if (!isJumpOver(pBid, ["2♦", context.lhoBid, context.rhoBid]))
    return undefined; // not a jump — a competitive bid
  const accept = hand.hcp >= 14;
  return rec(
    hand,
    accept ? `4${pBid[1]}` : "Pass",
    accept
      ? "Accept Partner's Invitational Jump (Cappelletti)"
      : "Decline Partner's Invitational Jump (Cappelletti)",
    `Partner's jump to ${pBid} over your 2♦ (both majors) invites game with a fit. With ${hand.hcp} HCP ${accept ? `accept: 4${pBid[1]}` : "you have a minimum overcall — pass"}.`,
    accept ? "Accepting — game." : "Minimum — declining.",
  );
}

/** My Cappelletti 2♣ was doubled and passed back: name the real suit. */
export function cappellettiDoubledOverride(
  hand: Hand,
  context: AuctionContext,
): BidRecommendation | undefined {
  // My Cappelletti 2♣ (one-suiter) was doubled and passed back: I must
  // name my real suit — 2♣ doubled is not where we want to play.
  if (
    context.myBidWasDoubled &&
    context.myPreviousBid === "2♣" &&
    context.auctionOpeningBid === "1NT" &&
    hand.clubs < 6
  ) {
    const realSuit = [...(["spades", "hearts", "diamonds"] as const)].sort(
      (a, b) => hand[b] - hand[a],
    )[0];
    const bid = `2${suitSymbol(realSuit)}`;
    return {
      bid,
      category: "Name Your Real Suit (Cappelletti 2♣ Doubled)",
      reasoning: `Your 2♣ was Cappelletti (a one-suiter, not clubs). It was doubled and passed back to you, so name your real suit: ${bid}.`,
      handAnalysis: analyzeHand(hand),
      whatYourBidTellsPartner: `My one-suiter is ${realSuit}.`,
      expectedResponses: [],
      confidence: "high",
    };
  }
  return undefined;
}

/**
 * Run a 1NT follow-up handler with the hand valued `shift` HCP differently —
 * a balancing 1NT shows about 11-14 rather than 15-17.
 */
function withBalancingNTShift(
  hand: Hand,
  shift: number,
  handler: (h: Hand) => BidRecommendation,
): BidRecommendation {
  const r = handler({ ...hand, hcp: hand.hcp + shift });
  return {
    ...r,
    handAnalysis: analyzeHand(hand),
    reasoning: `${r.reasoning} (The 1NT was a balancing overcall — about 11-14, not 15-17 — so your ${hand.hcp} HCP are valued as about ${hand.hcp + shift} here.)`,
  };
}

/**
 * Partner's overcall came in the BALANCING seat, "borrowing" about a king
 * from my hand: raise on 3+ trumps at the simple level with up to 12 HCP,
 * jump-raise (invitational) with 13-15 and 4 trumps; other advances are
 * unchanged (a hand that passed with real values was "trapped").
 */
export function advanceBalancingOvercall(
  hand: Hand,
  context: AuctionContext,
  advanceOC: (h: Hand) => BidRecommendation,
): BidRecommendation {
  const pBid = context.partnerBid ?? "";
  const pSuit = suitFromBid(pBid);
  if (pSuit && /^[12]/.test(pBid) && hand[pSuit] >= 3 && hand.hcp >= 6) {
    // The raise must clear the auction's highest bid, not just partner's.
    const cheap = cheapestBidAbove(
      highestBid([pBid, context.lhoBid, context.rhoBid]),
      pBid.slice(1),
    );
    if (!cheap) return advanceOC(hand);
    const cheapLevel = parseInt(cheap[0]);
    const jump = `${cheapLevel + 1}${pBid.slice(1)}`;
    const bid =
      hand.hcp >= 13 && hand[pSuit] >= 4 && cheapLevel + 1 <= 3
        ? jump
        : // a simple raise: 2-level, or 3-level with a 4th trump
          hand.hcp <= 12 &&
            (cheapLevel <= 2 || (cheapLevel === 3 && hand[pSuit] >= 4))
          ? cheap
          : undefined;
    if (bid) {
      return {
        bid,
        category:
          bid === cheap
            ? "Raise Partner's Balancing Overcall"
            : "Invitational Raise of Partner's Balancing Overcall",
        reasoning: `Partner overcalled in the BALANCING seat, so they may be about a king light — and they already counted on some of your values. With ${hand.hcp} HCP and ${hand[pSuit]} ${pSuit}, ${bid === cheap ? `a simple raise to ${bid} is enough` : `jump to ${bid} to invite game`}.`,
        handAnalysis: analyzeHand(hand),
        whatYourBidTellsPartner: `${hand[pSuit]}+ ${pSuit} support.`,
        expectedResponses: [],
        confidence: "medium",
      };
    }
  }
  return advanceOC(hand);
}

/**
 * In a GAME-FORCING auction, never pass partner's live bid below game: raise
 * a major with 3+, else 3NT, else game in partner's suit.
 */
export function keepGameForce(
  hand: Hand,
  context: AuctionContext,
  base: BidRecommendation,
): BidRecommendation {
  const pBid = context.partnerBid;
  if (
    base.bid !== "Pass" ||
    !context.gameForcingCall ||
    !isRealBid(pBid) ||
    context.lastCall !== pBid ||
    isGameOrMore(pBid)
  )
    return base;
  const pSuit = suitFromBid(pBid);
  const major = pSuit === "hearts" || pSuit === "spades";
  const above = (b: string) => BID_ORDER.indexOf(b) > BID_ORDER.indexOf(pBid);
  const bid =
    pSuit && major && hand[pSuit] >= 3
      ? `4${suitSymbol(pSuit)}`
      : above("3NT")
        ? "3NT"
        : pSuit
          ? `${major ? 4 : 5}${suitSymbol(pSuit)}`
          : "4NT";
  return rec(
    hand,
    bid,
    "Keep the Game Force (No Stopping Below Game)",
    `The auction became game-forcing with ${context.gameForcingCall}, so partner's ${pBid} cannot be passed. ${bid === "3NT" ? "Bid 3NT." : `Bid ${bid}.`}`,
    "Still forcing to game.",
  );
}

/**
 * Advancing partner's overcall high in the auction with a strong hand of my
 * own: rather than pass, show a 5+ card major or a 6+ card minor at the
 * cheapest level up to game.
 */
export function strongAdvanceOwnSuit(
  hand: Hand,
  context: AuctionContext,
  base: BidRecommendation,
): BidRecommendation {
  if (base.bid !== "Pass" || hand.hcp < 12) return base;
  const floor = highestBid([
    context.partnerBid,
    context.lhoBid,
    context.rhoBid,
  ]);
  const taken = new Set(
    [
      context.partnerBid,
      context.lhoBid,
      context.rhoBid,
      context.auctionOpeningBid,
    ]
      .filter((b): b is string => isRealBid(b) && !b.endsWith("NT"))
      .map((b) => b.slice(1)),
  );
  const own = SUIT_NAMES.filter(
    (n) =>
      !taken.has(suitSymbol(n)) &&
      hand[n] >= (n === "hearts" || n === "spades" ? 5 : 6),
  ).sort((a, b) => {
    const major = (n: string) => (n === "hearts" || n === "spades" ? 1 : 0);
    return major(b) - major(a) || hand[b] - hand[a];
  })[0];
  if (!own) return base;
  const bid = cheapestBidAbove(floor, suitSymbol(own));
  const gameLevel = own === "hearts" || own === "spades" ? 4 : 5;
  if (!bid || Number(bid[0]) > gameLevel) return base;
  return rec(
    hand,
    bid,
    "Show Your Own Long Suit (Strong Hand)",
    `With ${hand.hcp} HCP and ${hand[own]} ${own} of your own, don't sell out: bid ${bid} — natural, at the cheapest level.`,
    `A strong hand with long ${own}.`,
  );
}

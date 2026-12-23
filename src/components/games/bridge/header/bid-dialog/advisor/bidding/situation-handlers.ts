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
  type SuitName,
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
  const responseRS = orderOneLevelResponse(
    hand,
    pOpen,
    getResponseToSuit(hand, pOpen),
  );
  // A passed hand's new suit is natural but NOT forcing.
  if (
    context.iAmPassedHand &&
    /^2[♣♦♥]$/.test(responseRS.bid) &&
    responseRS.bid[1] !== pOpen[1]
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

/**
 * SAYC response basics the tiered handlers can miss: a new suit or 1NT
 * needs about 6 HCP (5 will do with a 5-card suit — the SAYC booklet's own
 * examples), and among 1-level suits bid
 * the LONGEST first — 5-5 the higher, two 4-card suits the cheaper.
 */
function orderOneLevelResponse(
  hand: Hand,
  pOpen: string,
  base: BidRecommendation,
): BidRecommendation {
  if (!/^1[♣♦♥♠]$/.test(pOpen)) return base;
  const rankOf = (n: SuitName) => "♣♦♥♠".indexOf(suitSymbol(n));
  const pSuitO = suitFromBid(pOpen)!;
  // 3NT over a major is 15-17 (booklet); 13-14 starts with a 2-over-1.
  // 2NT over a minor is 13-15 balanced; 12 bids a suit (or 3m with five).
  // A 3m limit raise needs 10+ HCP. A 2-over-1 starts with the LONGEST
  // lower-ranking suit.
  if (
    (base.bid === "3NT" &&
      (pSuitO === "hearts" || pSuitO === "spades") &&
      hand.hcp < 15) ||
    (base.bid === "2NT" &&
      (pSuitO === "clubs" || pSuitO === "diamonds") &&
      hand.hcp < 13) ||
    (/^3[♣♦]$/.test(base.bid) && base.bid[1] === pOpen[1] && hand.hcp < 10)
  ) {
    const one = SUIT_NAMES.filter(
      (n) => rankOf(n) > rankOf(pSuitO) && hand[n] >= 4,
    ).sort((a, b) => hand[b] - hand[a] || rankOf(a) - rankOf(b))[0];
    const two = SUIT_NAMES.filter(
      (n) => rankOf(n) < rankOf(pSuitO) && hand[n] >= 4,
    ).sort(
      (a, b) =>
        hand[b] - hand[a] ||
        // 5-5 the higher, 4-4 the cheaper
        (hand[a] >= 5 ? rankOf(b) - rankOf(a) : rankOf(a) - rankOf(b)),
    )[0];
    const nb =
      base.bid === "2NT" && hand[pSuitO] >= 5
        ? `3${pOpen[1]}`
        : one
          ? `1${suitSymbol(one)}`
          : two && hand.hcp >= 10
            ? `2${suitSymbol(two)}`
            : /^3/.test(base.bid) && hand[pSuitO] >= 4
              ? `2${pOpen[1]}`
              : base.bid === "2NT"
                ? "1NT"
                : undefined;
    if (nb)
      return rec(
        hand,
        nb,
        "Response Matched to the Point Range",
        `${base.bid} needs ${base.bid === "3NT" ? "15-17" : base.bid === "2NT" ? "13-15" : "10-12 HCP"}; with ${hand.hcp} HCP bid ${nb} instead.`,
        `${hand.hcp} HCP.`,
      );
  }
  if (/^2[♣♦♥]$/.test(base.bid) && base.bid[1] !== pOpen[1]) {
    const longest = SUIT_NAMES.filter(
      (n) => rankOf(n) < rankOf(pSuitO) && hand[n] >= 4,
    ).sort((a, b) => hand[b] - hand[a] || rankOf(b) - rankOf(a))[0];
    if (
      longest &&
      suitSymbol(longest) !== base.bid[1] &&
      hand[longest] > hand[suitFromBid(base.bid)!] &&
      // 1♠–2♥ promises five hearts
      !(longest === "hearts" && hand.hearts < 5)
    )
      return rec(
        hand,
        `2${suitSymbol(longest)}`,
        "2-Over-1 in Your Longest Suit",
        `Respond in your longest suit first: ${hand[longest]} ${longest} (2${suitSymbol(longest)}).`,
        `10+ HCP, ${hand[longest]}+ ${longest} — forcing one round.`,
      );
  }
  const newSuitOrNT =
    base.bid === "1NT" ||
    (/^1[♣♦♥♠]$/.test(base.bid) && base.bid[1] !== pOpen[1]) ||
    (/^3[♣♦]$/.test(base.bid) && base.bid[1] === pOpen[1]) ||
    (/^2[♣♦]$/.test(base.bid) && base.bid[1] === pOpen[1]);
  if (!newSuitOrNT) return base;
  if (hand.hcp <= 4 || (hand.hcp === 5 && SUIT_NAMES.every((n) => hand[n] < 5)))
    return rec(
      hand,
      "Pass",
      "Pass (Too Weak to Respond)",
      `A new suit or 1NT response promises about 6 HCP (5 with a 5-card suit). With ${hand.hcp}, pass.`,
      "Too weak to respond.",
    );
  const rank = (n: SuitName) => "♣♦♥♠".indexOf(suitSymbol(n));
  // 1NT denies 3-card support for partner's major: raise with 6-9, or with
  // 10+ start with a 2-over-1 and show the support next.
  const pSuit = suitFromBid(pOpen)!;
  const isMajorSuit = (n: SuitName) => n === "hearts" || n === "spades";
  if (base.bid === "1NT" && isMajorSuit(pSuit) && hand[pSuit] >= 3) {
    if (hand.hcp <= 9)
      return rec(
        hand,
        `2${pOpen[1]}`,
        "Single Raise (3-Card Support)",
        `With ${hand[pSuit]}-card ${pSuit} support and ${hand.hcp} HCP, raise to 2${pOpen[1]} — showing the fit comes first; 1NT would deny it.`,
        `3+ ${pSuit}, 6-10 support points.`,
      );
    const twoOverOne = SUIT_NAMES.filter(
      (n) => rank(n) < rank(pSuit) && hand[n] >= 4,
    ).sort((a, b) => hand[b] - hand[a] || rank(b) - rank(a))[0];
    if (twoOverOne)
      return rec(
        hand,
        `2${suitSymbol(twoOverOne)}`,
        "2-Over-1 First, Support Next (3-Card Fit, 10+)",
        `With ${hand.hcp} HCP and only 3-card ${pSuit} support (a limit raise needs 4), bid your ${hand[twoOverOne]}-card ${twoOverOne} first (2-over-1, forcing), then show the ${pSuit} support — 1NT would deny the fit.`,
        `10+ HCP, ${hand[twoOverOne]}+ ${twoOverOne} — forcing one round.`,
      );
  }
  // Over a minor 1NT is 6-10: with 11+ bid a new suit instead.
  if (base.bid === "1NT" && !isMajorSuit(pSuit) && hand.hcp >= 11) {
    const oneLevel = SUIT_NAMES.filter(
      (n) => rank(n) > rank(pSuit) && hand[n] >= 4,
    ).sort(
      (a, b) =>
        hand[b] - hand[a] ||
        (hand[a] >= 5 ? rank(b) - rank(a) : rank(a) - rank(b)),
    )[0];
    const lower = SUIT_NAMES.find((n) => rank(n) < rank(pSuit) && hand[n] >= 4);
    const nb = oneLevel
      ? `1${suitSymbol(oneLevel)}`
      : lower
        ? `2${suitSymbol(lower)}`
        : undefined;
    if (nb)
      return rec(
        hand,
        nb,
        "New Suit (11+ — Too Strong for 1NT)",
        `Over a minor opening 1NT shows only 6-10. With ${hand.hcp} HCP bid a new suit (${nb}, forcing) and show your strength next.`,
        `${nb[0] === "1" ? "6" : "10"}+ HCP, 4+ ${suitFromBid(nb)} — forcing one round.`,
      );
  }
  const best = SUIT_NAMES.filter(
    (n) => rank(n) > "♣♦♥♠".indexOf(pOpen[1]) && hand[n] >= 4,
  ).sort(
    (a, b) =>
      hand[b] - hand[a] ||
      (hand[a] >= 5 ? rank(b) - rank(a) : rank(a) - rank(b)),
  )[0];
  // A 3-level jump raise of a minor promises 5 trumps: with 4, start with a
  // 2-over-1 in a 4+ card lower suit.
  if (
    /^3[♣♦]$/.test(base.bid) &&
    base.bid[1] === pOpen[1] &&
    hand[pSuit] < 5 &&
    hand.hcp >= 10
  ) {
    const lowerSuit = SUIT_NAMES.filter(
      (n) => rank(n) < rank(pSuit) && hand[n] >= 4,
    ).sort((a, b) => hand[b] - hand[a])[0];
    if (lowerSuit)
      return rec(
        hand,
        `2${suitSymbol(lowerSuit)}`,
        "New Suit First (Only 4-Card Support for the Minor)",
        `A jump raise of a minor promises 5+ trumps. With ${hand[pSuit]} ${pSuit} and ${hand[lowerSuit]} ${lowerSuit}, bid 2${suitSymbol(lowerSuit)} first (forcing) and support later.`,
        `10+ HCP, ${hand[lowerSuit]}+ ${lowerSuit}.`,
      );
  }
  // A single minor raise: a 4+ card 1-level suit comes first.
  if (/^2[♣♦]$/.test(base.bid))
    return best && hand[best] >= 4
      ? rec(
          hand,
          `1${suitSymbol(best)}`,
          "New Suit Before Raising the Minor",
          `Show your ${hand[best]}-card ${best} first (1${suitSymbol(best)}, forcing) — a minor raise can wait.`,
          `${hand[best]}+ ${best}, 6+ HCP.`,
        )
      : base;
  // 1NT denies a 4-card suit you could bid at the 1-level.
  if (!best || suitSymbol(best) === base.bid[1]) return base;
  if (!/^1/.test(base.bid)) return base;
  const bid = `1${suitSymbol(best)}`;
  return rec(
    hand,
    bid,
    `New Suit at 1 Level (${hand[best] >= 5 ? "Longer Suit First" : "Up the Line"})`,
    hand[best] > hand[suitFromBid(base.bid)!]
      ? `Respond in your longest suit first: ${hand[best]} ${best} (${bid}). You can show the other suit later.`
      : hand[best] >= 5
        ? `With two 5-card suits, bid the higher-ranking first: ${bid}.`
        : `With two 4-card suits, bid up the line — the cheaper first: ${bid}. Partner can still show the other.`,
    `${hand[best]}+ ${best}, 6+ HCP — forcing one round.`,
  );
}

/**
 * Partner opened a major and they overcalled: showing the fit comes first
 * (Law of Total Tricks) — raise with 3+ trumps instead of passing or making
 * a negative double. 3 trumps: the 2-level; 4: up to the 3-level; 5 and a
 * weak hand: straight to game.
 */
export function raiseFirstInCompetition(
  hand: Hand,
  context: AuctionContext,
  base: BidRecommendation,
): BidRecommendation {
  const open = context.myPreviousBid ?? context.partnerBid ?? "";
  const pSuit = suitFromBid(open);
  const floor = highestBid([context.lhoBid, context.rhoBid]);
  // (a bid at or below their call is unusable — treat it like a pass)
  const unusable =
    isRealBid(base.bid) &&
    !!floor &&
    BID_ORDER.indexOf(base.bid) <= BID_ORDER.indexOf(floor);
  if (
    !/^1[♥♠]$/.test(open) ||
    !pSuit ||
    (base.bid !== "Pass" && base.bid !== "Double" && !unusable) ||
    !isRealBid(floor)
  )
    return base;
  const trumps = hand[pSuit];
  const raise = cheapestBidAbove(floor, open[1]);
  if (!raise) return base;
  const level = parseInt(raise[0]);
  // support points: a singleton or void counts once the fit is known
  const supportPts = calcTPWithFit(hand);
  const bid =
    trumps >= 4 && hand.hcp >= 13 && !context.iAmPassedHand && level <= 4
      ? `4${open[1]}`
      : trumps >= 5 && hand.hcp <= 10 && level <= 4
        ? `4${open[1]}`
        : trumps >= 4 && hand.hcp >= 5 && hand.hcp <= 12 && level <= 3
          ? raise
          : trumps === 3 &&
              supportPts >= (level === 2 ? 6 : 8) &&
              hand.hcp <= 10 &&
              level <= 3
            ? raise
            : undefined;
  if (!bid || BID_ORDER.indexOf(bid) <= BID_ORDER.indexOf(floor)) return base;
  return rec(
    hand,
    bid,
    bid[0] === "4" && hand.hcp >= 13
      ? "Bid Game With a Fit and Game Values"
      : bid[0] === "4" && level < 4
        ? "Jump to Game With a Big Fit (Law of Total Tricks)"
        : "Raise Partner's Major Over the Overcall",
    `With ${trumps}-card ${pSuit} support and ${hand.hcp} HCP, show the fit at once: ${bid}. ${trumps >= 5 ? "A 10-card fit makes the 4-level safe (Law of Total Tricks) and takes their room away." : "Raising first is SAYC's top priority with support."}`,
    `${trumps}+ ${pSuit}, ${bid[0] === "4" ? (hand.hcp >= 13 ? "game values — to play" : "weak and shapely — to play") : "6-10 support points — competitive"}.`,
  );
}

/**
 * Small competitive fixes applied after the base handlers:
 * - over their 4♥/4♠ preempt, 16+ with shortness doubles for takeout;
 * - advancing partner's major overcall with 12+ and 3+ support when they
 *   have pushed to the 3-level: bid game;
 * - after my negative double, partner showed my 4-card major: with 11+ bid
 *   game.
 */
export function competeWithValues(
  hand: Hand,
  context: AuctionContext,
  base: BidRecommendation,
): BidRecommendation {
  if (base.bid !== "Pass") return base;
  const floor = highestBid([context.lhoBid, context.rhoBid]);
  if (!isRealBid(floor)) return base;
  const pSuit = suitFromBid(context.partnerBid);
  const major = pSuit === "hearts" || pSuit === "spades";
  const game = major ? `4${suitSymbol(pSuit)}` : undefined;
  const gameOk = !!game && BID_ORDER.indexOf(game) > BID_ORDER.indexOf(floor);
  const { situation } = context;
  if (
    situation === "overcalling" &&
    /^4[♥♠]$/.test(context.rhoBid ?? "") &&
    context.rhoBid === context.auctionOpeningBid &&
    hand.hcp >= 16 &&
    hand[suitFromBid(context.rhoBid)!] <= 1
  )
    return rec(
      hand,
      "Double",
      "Takeout Double of Their Preempt",
      `A double of a preemptive opening is for takeout. With ${hand.hcp} HCP and shortness in their suit, double — partner bids or passes for penalty.`,
      "16+ HCP, short in their suit — takeout.",
    );
  if (
    situation === "responding-to-simple-oc" &&
    major &&
    gameOk &&
    hand[pSuit] >= 3 &&
    hand.hcp >= 12 &&
    parseInt(floor[0]) >= 3
  )
    return rec(
      hand,
      game,
      "Bid Game in Partner's Overcalled Major",
      `Partner overcalled ${context.partnerBid} and the opponents have pushed to ${floor}. With ${hand[pSuit]}-card support and ${hand.hcp} HCP there is no room to invite: bid ${game}.`,
      `${pSuit} support, game values.`,
    );
  if (
    situation === "after-own-double" &&
    context.partnerOpened &&
    major &&
    gameOk &&
    pSuit !== suitFromBid(context.partnerFirstBid) &&
    hand[pSuit] >= 4 &&
    hand.hcp >= 11
  )
    return rec(
      hand,
      game,
      "Bid Game in the Major Partner Showed",
      `Your negative double showed ${pSuit}, and partner bid them. With ${hand[pSuit]} cards and ${hand.hcp} HCP — more than the 6+ the double promised — bid game: ${game}.`,
      `${pSuit} fit, game values.`,
    );
  return base;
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
  const above = (b: string) => BID_ORDER.indexOf(b) > BID_ORDER.indexOf(pBid);
  const isMajor = (s?: string) => s === "hearts" || s === "spades";
  const pSuit = suitFromBid(pBid);
  const pFirstSuit = suitFromBid(context.partnerFirstBid);
  const fitMajor = [pSuit, pFirstSuit].find(
    (s): s is SuitName => !!s && isMajor(s) && hand[s] >= 3,
  );
  const fitMinor = [pSuit, pFirstSuit].find(
    (s): s is SuitName => !!s && !isMajor(s) && hand[s] >= 3,
  );
  // A major fit first; then 3NT unless their suit is unstopped; then
  // partner's minor; then partner's major anyway.
  const bid =
    (fitMajor && `4${suitSymbol(fitMajor)}`) ||
    (hand.hasStopperInOpponentSuit !== false && above("3NT") && "3NT") ||
    (fitMinor && cheapestBidAbove(pBid, suitSymbol(fitMinor))) ||
    (isMajor(pSuit) && `4${suitSymbol(pSuit)}`) ||
    (above("3NT") && "3NT") ||
    (pSuit && `5${suitSymbol(pSuit)}`) ||
    "4NT";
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

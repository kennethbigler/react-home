/**
 * Targeted SAYC refinements applied on top of the base opener rebid
 * (getRebidAfterSuit). Each rule recognises one auction pattern the base
 * ladder misjudges and returns a corrected recommendation; otherwise the
 * base recommendation stands. Found with the saycbridge corpus.
 */
import {
  BID_ORDER,
  cheapestBidAbove,
  highestBid,
  isJumpOver,
  isRealBid,
  isTwoOverOne,
} from "./bid-order";
import {
  isMajor,
  calcTPWithFit,
  hasVoid,
  isBalanced,
  SUIT_RANK,
  suitFromBid,
  suitSymbol,
} from "./hand-evaluation";
import type { AuctionContext, BidRecommendation, Hand } from "./types";
import { rec } from "./refinement-helpers";

export function refineOpenerRebid(
  hand: Hand,
  context: AuctionContext,
  base: BidRecommendation,
): BidRecommendation {
  const open = context.myFirstBid ?? context.myPreviousBid ?? "";
  const pBid = context.partnerBid ?? "";
  const pFirst = context.partnerFirstBid ?? pBid;
  const contested = isRealBid(context.lhoBid) || isRealBid(context.rhoBid);
  const { hcp } = hand;
  const cat = base.category;
  const mySuit = suitFromBid(open);
  const pSuit = suitFromBid(pBid);
  // (the floor includes RHO's call after partner's, not just partner's bid)
  const cheapest = (
    sym: string,
    over = highestBid([pBid, context.lhoBid, context.rhoBid]) ?? pBid,
  ) => cheapestBidAbove(over, sym);
  const oneLevelOpen = /^1[♣♦♥♠]$/.test(open);
  const twoOverOne = pBid === pFirst && isTwoOverOne(open, pBid);

  if (
    oneLevelOpen &&
    context.partnerIsPassedHand &&
    /^3[♦♣]$/.test(pBid) &&
    pFirst === "1" + pBid[1] &&
    context.myPreviousBid !== open &&
    !contested &&
    hcp <= 13
  ) {
    return rec(
      hand,
      "Pass",
      "Decline the Passed Hand’s Invitation",
      `Partner passed originally and jumped to ${pBid} to invite with a long suit. With a minimum opening, pass.`,
      "Minimum opening.",
    );
  }
  if (
    oneLevelOpen &&
    /^1[♥♠]$/.test(pBid) &&
    pSuit &&
    hand[pSuit] < 4 &&
    /^4[♦♣]$/.test(context.rhoBid ?? "") &&
    base.bid === "3NT"
  ) {
    return rec(
      hand,
      "Pass",
      "No Clear Fit Above 3NT",
      `The opponents took away 3NT with ${context.rhoBid}. Partner may have only four ${pSuit} and you have ${hand[pSuit]}. Pass and let partner decide whether to compete.`,
      "No assured major fit.",
    );
  }

  // 2♣ opener whose suit partner raised: with 22+ look for slam (not with
  // a void — Blackwood can't tell which aces are useful).
  if (
    open === "2♣" &&
    /^Accept the Raise/.test(cat) &&
    hcp >= 22 &&
    !hasVoid(hand) &&
    pSuit &&
    suitFromBid(context.myPreviousBid) === pSuit
  ) {
    return rec(
      hand,
      "4NT",
      "Slam Try After Partner Raises Your 2♣ Suit (Blackwood)",
      `Your 2♣ was game-forcing and partner raised your ${pSuit} — a positive raise, not an invitation. With ${hcp} HCP slam is likely: ask for aces with 4NT.`,
      "Slam interest — how many aces?",
    );
  }

  // A balanced opener facing a minor limit raise prefers 3NT to 5m.
  if (
    /^Accept Limit Raise/.test(cat) &&
    pBid === pFirst && // a real 1m–3m limit raise, not a later preference
    mySuit &&
    (mySuit === "clubs" || mySuit === "diamonds") &&
    isBalanced(hand) &&
    !contested &&
    BID_ORDER.indexOf("3NT") > BID_ORDER.indexOf(pBid)
  ) {
    return rec(
      hand,
      "3NT",
      "3NT Over the Minor Limit Raise (Balanced)",
      `Partner's ${pBid} is a limit raise. Balanced with ${hcp} HCP, game is better in 3NT (nine tricks) than ${`5${open[1]}`} (eleven).`,
      "Balanced, accepting game — in notrump.",
    );
  }

  // 19+ after a 1NT response: a jump shift (game-forcing), not a simple
  // second suit.
  if (/^Show Second Suit After 1NT/.test(cat) && hcp >= 19) {
    const jump = cheapest(base.bid.slice(1));
    const js = jump ? `${parseInt(jump[0]) + 1}${jump.slice(1)}` : undefined;
    if (js && Number(js[0]) <= 3) {
      return rec(
        hand,
        js,
        "Jump Shift After 1NT (19+, Game-Forcing)",
        `With ${hcp} HCP game is certain opposite partner's 1NT: jump in your second suit (${js}) — game-forcing.`,
        "19+ — game-forcing.",
      );
    }
  }

  // My 2♣ was a RESPONSE (e.g. to partner's reopening double), not a
  // strong opening: a later rebid of the suit is just competitive.
  if (
    /^Natural Suit Rebid After 2♣/.test(cat) &&
    context.auctionOpeningBid !== "2♣"
  ) {
    return rec(
      hand,
      base.bid,
      "Compete in Your Long Suit",
      `Your 2♣ was a response, not a strong opening. With ${mySuit ? hand[mySuit] : "a long"} ${mySuit ?? "suit"}, compete with ${base.bid} — natural, not forcing.`,
      "A long suit — competing, not forcing.",
    );
  }

  // Partner responded 1NT (6-9/10): their later calls stay LIMITED.
  if (pFirst === "1NT" && oneLevelOpen && pBid !== pFirst && isRealBid(pBid)) {
    const myRebidSuit = suitFromBid(context.myPreviousBid);
    const pSuitNow = suitFromBid(pBid);
    // A new suit at the 2-level is a weak sign-off: pass.
    if (
      /^2[♣♦♥♠]$/.test(pBid) &&
      pSuitNow !== mySuit &&
      pSuitNow !== myRebidSuit &&
      base.bid !== "Pass"
    ) {
      return rec(
        hand,
        "Pass",
        "Pass Partner's Weak Sign-Off",
        `Partner's 1NT response limited the hand (6-9), so ${pBid} is a weak sign-off with a long suit — not forcing. Pass.`,
        "Accepting the sign-off.",
      );
    }
    // 2NT / a 3-level preference after my REVERSE is a minimum: with less
    // than 19 HCP there is no game opposite 6-9.
    const myRebid = context.myPreviousBid ?? "";
    const iReversed =
      /^2[♦♥♠]$/.test(myRebid) && SUIT_RANK[myRebid[1]] > SUIT_RANK[open[1]];
    const minimumAnswer =
      iReversed && (pBid === "2NT" || (pBid[0] === "3" && pSuitNow === mySuit));
    if (minimumAnswer && hcp <= 18 && base.bid !== "Pass") {
      // Unbalanced with a 5-card first suit: sign off in it rather than
      // play 2NT with a singleton.
      if (pBid === "2NT" && mySuit && hand[mySuit] >= 5 && !isBalanced(hand)) {
        return rec(
          hand,
          `3${open[1]}`,
          "Sign Off in Your Long Suit After Partner's Minimum 2NT",
          `Partner's 2NT is the minimum answer to your reverse. With ${hcp} HCP there is no game, and with an unbalanced hand your ${hand[mySuit]}-card ${mySuit} is a safer partscore than 2NT: ${`3${open[1]}`}.`,
          `Minimum reverse, long ${mySuit} — to play.`,
        );
      }
      return rec(
        hand,
        "Pass",
        "Pass Partner's Minimum Answer",
        `Partner's 1NT response showed 6-9, and ${pBid} is the cheapest answer to your strong rebid — a minimum. With ${hcp} HCP game is out of reach: pass.`,
        "No game opposite a minimum.",
      );
    }
    // 3NT from a 6-9 responder is to play: no slam try.
    if (pBid === "3NT" && base.bid === "4NT") {
      return rec(
        hand,
        "Pass",
        "Pass Partner's 3NT",
        "Partner's 1NT response capped the hand at about 9, so slam is out of reach: pass 3NT.",
        "Accepting 3NT.",
      );
    }
  }

  // After a 2-over-1, responder's rebid of their own 6-card suit shows
  // about 10-12 (the response promised 10+): move to game with 14+.
  if (
    cat === "Pass — Partner Signed Off in Their Suit" &&
    oneLevelOpen &&
    /^2[♣♦♥]$/.test(pFirst) &&
    SUIT_RANK[pFirst[1]] < SUIT_RANK[open[1]] &&
    pBid === `3${pFirst[1]}` &&
    hcp >= 14
  ) {
    return rec(
      hand,
      "3NT",
      "3NT Opposite the 2-Over-1 Rebid (14+)",
      `Partner's 2-over-1 promised 10+, so the rebid of ${pFirst.slice(1)} shows about 10-12 with a long suit. With ${hcp} HCP game is on: bid 3NT.`,
      "Game values — 3NT.",
    );
  }

  // A PASSED partner's jump raise of my major in competition is a limit
  // raise (10-12), not preemptive — the advisor bids it that way. Accept on
  // the uncontested limit-raise scale (14+ support points).
  // Same when LHO stayed out: partner's 1M–3M was an uncontested limit raise,
  // and only RHO acted afterwards.
  const lhoQuiet = !isRealBid(context.lhoBid) && context.lhoBid !== "Double";
  if (
    cat === "Pass Over Partner's Preemptive Raise (Competitive)" &&
    isMajor(mySuit) &&
    pBid === `3${open[1]}` &&
    ((context.partnerIsPassedHand &&
      isJumpOver(pBid, [context.lhoBid, context.rhoBid])) ||
      lhoQuiet) &&
    calcTPWithFit(hand) >= 14 &&
    BID_ORDER.indexOf(`4${open[1]}`) >
      BID_ORDER.indexOf(highestBid([context.lhoBid, context.rhoBid]) ?? pBid)
  ) {
    const game = `4${open[1]}`;
    return rec(
      hand,
      game,
      lhoQuiet && !context.partnerIsPassedHand
        ? "Accept the Limit Raise Despite Their Bid"
        : "Accept the Passed-Hand Limit Raise",
      lhoQuiet && !context.partnerIsPassedHand
        ? `Partner's ${pBid} came before the opponents acted, so it is a LIMIT raise (10-12 with support). With ${calcTPWithFit(hand)} support points, accept: ${game}.`
        : `Partner is a passed hand, so the jump to ${pBid} over the interference is a LIMIT raise (10-12 with support) — not a preemptive raise. With ${calcTPWithFit(hand)} support points, accept: ${game}.`,
      "Accepting your limit raise — game.",
    );
  }

  // Partner's first response JUMP-SHIFTED (17+): slam is likely.
  const partnerJumpShift =
    oneLevelOpen &&
    !contested &&
    pBid === pFirst &&
    /^2[♦♥♠]$/.test(pBid) &&
    SUIT_RANK[pBid[1]] > SUIT_RANK[open[1]];
  if (
    partnerJumpShift &&
    mySuit &&
    !context.partnerIsPassedHand &&
    context.myPreviousBid === open
  ) {
    if (pSuit && isMajor(pSuit) && hand[pSuit] >= 3) {
      return rec(
        hand,
        `3${pBid[1]}`,
        "Support Partner's Strong Jump Shift",
        `Partner's ${pBid} is game-forcing with 5+ ${pSuit}. Your ${hand[pSuit]}-card support gives an eight-card or longer fit. Raise cheaply to leave room for slam exploration.`,
        `3+ ${pSuit}, agreed trumps. Forcing to game.`,
      );
    }
    if (hcp + 17 >= 33 && hand[mySuit] >= 6) {
      return rec(
        hand,
        "6NT",
        "Slam Opposite Partner's Jump Shift",
        `Partner's jump shift (${pBid}) shows about 17+. With ${hcp} HCP and a long ${mySuit} suit the partnership has 33+ — bid 6NT.`,
        "Slam values opposite your jump shift.",
      );
    }
  }

  // A cheap preference is no longer possible after a three-level new suit.
  if (
    twoOverOne &&
    !contested &&
    mySuit &&
    isMajor(mySuit) &&
    context.myPreviousBid === open &&
    hcp < 15 &&
    /^Show Second Suit \(3/.test(cat)
  ) {
    return rec(
      hand,
      `2${open[1]}`,
      "Minimum Rebid After a Two-Over-One",
      `With ${hcp} HCP, rebid your ${hand[mySuit]}-card ${mySuit} suit. Showing a second suit at the three level would force partner past a cheap preference and suggest extra strength.`,
      `Minimum opener, 5+ ${mySuit}. A sixth card is not promised.`,
    );
  }

  // After a 2-over-1, a simple raise of partner's minor shows 12-15 (not
  // forcing; partner bids on with 12+) — jump only with real extras.
  if (
    /^Jump Support/.test(cat) &&
    twoOverOne &&
    pSuit &&
    (pSuit === "clubs" || pSuit === "diamonds") &&
    hcp < 15
  ) {
    const raise = cheapest(pBid[1]);
    if (raise) {
      return rec(
        hand,
        raise,
        context.partnerIsPassedHand
          ? "Raise Partner's Suit (Passed Hand, Not Forcing)"
          : "Raise Partner's 2-Over-1 Suit (12-15)",
        context.partnerIsPassedHand
          ? `Partner is a passed hand, so ${pBid} was not forcing; raise to ${raise} with ${hand[pSuit]}-card support — partner may pass.`
          : `Partner's ${pBid} promised 10+. Raise to ${raise} with ${hand[pSuit]}-card support: it shows a minimum opener (12-15), and partner bids game with 12+. A jump would show extras you don't have (${hcp} HCP).`,
        context.partnerIsPassedHand
          ? `${hand[pSuit]}-card ${pSuit} support.`
          : `${hand[pSuit]}-card ${pSuit} support, minimum opener.`,
      );
    }
  }

  // 1♠–2♥ promises 5 hearts: 3-card support is a fit — raise it.
  if (
    open === "1♠" &&
    pBid === "2♥" &&
    pFirst === "2♥" &&
    !contested &&
    hand.hearts >= 3 &&
    base.bid !== "3♥" &&
    base.bid !== "4♥"
  ) {
    const shortOR = [hand.spades, hand.diamonds, hand.clubs].some(
      (n) => n <= 1,
    );
    const bid =
      hcp >= 15 || calcTPWithFit(hand) >= 16 || (hand.hearts >= 4 && shortOR)
        ? "4♥"
        : "3♥";
    return rec(
      hand,
      bid,
      "Raise Partner's 2♥ (5-Card Suit) With 3-Card Support",
      `Partner's 2♥ response to 1♠ promises 5+ hearts, so your ${hand.hearts} make an 8-card fit. ${bid === "4♥" ? `With ${hcp} HCP bid game.` : "Raise to 3♥ (forcing after the 2/1)."}`,
      "Heart fit found.",
    );
  }

  // Over interference a minimum with only a 5-card suit passes rather than
  // rebidding it (a rebid promises 6).
  if (
    /^Rebid Own Suit/.test(cat) &&
    // only interference AFTER partner's response releases me from it
    isRealBid(context.rhoBid) &&
    /^1/.test(pFirst) &&
    pBid === pFirst && // partner's later new suit stays forcing
    mySuit &&
    hand[mySuit] === 5 &&
    hcp <= 13
  ) {
    return rec(
      hand,
      "Pass",
      "Pass Over the Interference (Minimum, 5-Card Suit)",
      `The opponents' interference released you from partner's forcing response. With a minimum and only 5 ${mySuit}, pass — rebidding the suit would promise 6.`,
      "Minimum opener — nothing more to add.",
    );
  }

  // After a 1NT response: show a second suit rather than a jump rebid —
  // a lower-ranking 4-card minor, or a second 5-card major.
  if (/^Jump Rebid After 1NT/.test(cat) && mySuit) {
    const second = (["hearts", "spades", "diamonds", "clubs"] as const).find(
      (n) =>
        n !== mySuit &&
        (isMajor(n)
          ? hand[n] >= 5
          : hand[n] >= 4 && SUIT_RANK[n] < SUIT_RANK[open[1]]),
    );
    const sBid = second ? cheapest(suitSymbol(second)) : undefined;
    if (second && sBid && sBid[0] === "2") {
      return rec(
        hand,
        sBid,
        "Show the Second Suit After 1NT",
        `With ${hand[second]} ${second} as well as your ${mySuit}, show the second suit (${sBid}) — partner can choose between them. A jump rebid would hide it.`,
        `${hand[mySuit]}+ ${mySuit} and ${hand[second]}+ ${second}.`,
      );
    }
  }

  // Partner's invitational 2NT after my suit rebid: accept with a maximum
  // and delayed 3-card support for partner's major.
  if (/^Rebid 6-Card/.test(cat) && pBid === "2NT" && hcp >= 14) {
    const pMajor = suitFromBid(pFirst);
    if (pMajor && isMajor(pMajor) && hand[pMajor] >= 3) {
      return rec(
        hand,
        `3${pFirst[1]}`,
        "Accept the Invite With Delayed Support",
        `Partner's 2NT invites game. With a maximum (${hcp} HCP) and 3-card ${pMajor} support, bid 3${pFirst[1]} — game-forcing, and partner can choose 4${pFirst[1]} or 3NT.`,
        `Maximum with 3-card ${pMajor} support.`,
      );
    }
  }

  // A minimum facing partner's invitational preference: just pass.
  if (/^Invite Over Partner's Preference/.test(cat) && hcp <= 14) {
    return rec(
      hand,
      "Pass",
      "Pass Partner's Invitation (Minimum)",
      `Partner's ${pBid} is invitational. With a minimum (${hcp} HCP) decline by passing — a further "invite" below game means nothing.`,
      "Minimum — declining.",
    );
  }

  // Partner is a PASSED hand: a reverse is not forcing, so jump-shift with
  // game values instead.
  if (/^Reverse Bid/.test(cat) && context.partnerIsPassedHand && hcp >= 19) {
    const js = `${parseInt(base.bid[0]) + 1}${base.bid.slice(1)}`;
    return rec(
      hand,
      js,
      "Jump Shift Opposite a Passed Hand (19+)",
      `Partner is a passed hand, so a reverse would not be forcing. With ${hcp} HCP jump to ${js} to force to game.`,
      "Game-forcing two-suiter.",
    );
  }

  // Jordan 2NT (limit raise+) with 14+: accept.
  if (/^Sign Off After Jordan 2NT/.test(cat) && hcp >= 14 && mySuit) {
    const game = isMajor(mySuit) ? `4${open[1]}` : "3NT";
    return rec(
      hand,
      game,
      "Accept Jordan 2NT (14+)",
      `Partner's Jordan 2NT shows a limit raise or better (10+). With ${hcp} HCP that is enough for game: ${game}.`,
      "Accepting the limit raise.",
    );
  }

  // No slam leaps in competition without an agreed fit.
  if (
    /Game on Combined Values/.test(cat) &&
    contested &&
    parseInt(base.bid[0]) >= 6
  ) {
    const pS = suitFromBid(pFirst);
    if (pS && hand[pS] >= 4) {
      const bid = cheapest(
        pFirst[1],
        highestBid([context.lhoBid, context.rhoBid, pBid]),
      );
      if (bid) {
        return rec(
          hand,
          bid,
          "Compete in Partner's Suit",
          `The opponents jumped to game. With 4-card ${pS} support you can compete with ${bid}; a slam leap with no agreed fit is a gamble.`,
          `${pS} support — competing.`,
        );
      }
    }
    return rec(
      hand,
      "Pass",
      "Pass (No Fit to Compete)",
      "The opponents have bid game and no fit is agreed — pass.",
      "Nothing more to say.",
    );
  }

  // 2♣ opener: responder's new suit after my rebid is natural, not a forced
  // preference — rebid a 6-card suit.
  if (/Forced Preference/.test(cat) && open === "2♣") {
    const myRebidSuit = suitFromBid(context.myPreviousBid);
    if (myRebidSuit && hand[myRebidSuit] >= 6) {
      const bid = cheapest(context.myPreviousBid![1]);
      if (bid) {
        return rec(
          hand,
          bid,
          "Rebid Your 6-Card Suit (Strong 2♣)",
          `Partner's ${pBid} is a natural suit, not a preference. With ${hand[myRebidSuit]} ${myRebidSuit}, rebid them: ${bid}.`,
          `6+ ${myRebidSuit}.`,
        );
      }
    }
  }

  // Slam try with a VOID: Blackwood can't tell which aces work — bid 5 of
  // the trump suit (asks partner to bid slam with good trumps).
  if (
    hasVoid(hand) &&
    mySuit &&
    (/^Slam Exploration After Raise/.test(cat) ||
      (/^Accept Partner's Placement After 2♣/.test(cat) && pFirst !== "2♦"))
  ) {
    const trumpSuit = suitFromBid(/^Accept/.test(cat) ? pBid : open);
    const five = trumpSuit ? `5${suitSymbol(trumpSuit)}` : undefined;
    if (five && BID_ORDER.indexOf(five) > BID_ORDER.indexOf(pBid)) {
      return rec(
        hand,
        five,
        "Slam Try With a Void (5 of the Trump Suit)",
        `Slam is close, but with a void Blackwood can't tell which aces are useful. Bid ${five}: it asks partner to bid slam with good trumps.`,
        "Slam interest — bid six with good trumps.",
      );
    }
  }

  return base;
}

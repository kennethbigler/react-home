/**
 * Auction-aware corrections applied after the situation handlers (found with
 * the saycbridge oracle). Each rule recognises one auction pattern the base
 * handler misreads; otherwise the base recommendation stands.
 */
import {
  cheapestBidAbove,
  highestBid,
  isRealBid,
  BID_ORDER,
  isTwoOverOne,
} from "./bid-order";
import {
  isBalanced,
  isMajor,
  SUIT_NAMES,
  suitFromBid,
  suitSymbol,
} from "./hand-evaluation";
import type { AuctionContext, BidRecommendation, Hand } from "./types";
import { INTENDED_BID_UNAVAILABLE, rec } from "./refinement-helpers";

/** Copy for the long-suit rebid: game, an invitational jump, or a rebid. */
const gameMax = (bid: string, game?: string, cheap?: string) =>
  bid === game
    ? `bid game in your suit: ${bid}`
    : bid !== cheap
      ? `jump to ${bid} — invitational`
      : `rebid the suit: ${bid}`;
/** Jacoby: 2♦ → hearts, 2♥ → spades. */
const transferTarget = (b?: string) =>
  b === "2♦" ? "hearts" : b === "2♥" ? "spades" : undefined;

export function auctionFixes(
  hand: Hand,
  context: AuctionContext,
  base: BidRecommendation,
): BidRecommendation {
  const fixed = fixAuction(hand, context, base);
  // A fix never makes an illegal call: it must beat every bid so far.
  const high = highestBid([
    context.partnerBid,
    context.lhoBid,
    context.rhoBid,
    context.myPreviousBid,
  ]);
  if (
    fixed !== base &&
    isRealBid(fixed.bid) &&
    high &&
    BID_ORDER.indexOf(fixed.bid) <= BID_ORDER.indexOf(high)
  )
    return base;
  // …a redouble only directly over their double…
  if (
    fixed !== base &&
    fixed.bid === "Redouble" &&
    context.lastCall !== "Double"
  )
    return base;
  // …and a double only of the opponents' live bid.
  const oppLive = highestBid([context.lhoBid, context.rhoBid]);
  if (
    fixed !== base &&
    fixed.bid === "Double" &&
    !(oppLive && context.lastCall === oppLive && oppLive === high)
  )
    return base;
  return fixed;
}

function fixAuction(
  hand: Hand,
  context: AuctionContext,
  base: BidRecommendation,
): BidRecommendation {
  const { situation } = context;
  const { hcp } = hand;
  const pBid = context.partnerBid ?? "";
  const myFirst = context.myFirstBid ?? "";
  const myPrev = context.myPreviousBid ?? "";
  const floor = highestBid([context.lhoBid, context.rhoBid, pBid]);
  const myFirstSuit = suitFromBid(myFirst);

  // Transfer, invitational 2NT, opener's 3M: a minimum with support — pass.
  // (only a Jacoby transfer over partner's 1NT opening)
  const tMajor =
    context.auctionOpeningBid === "1NT" ? transferTarget(myFirst) : undefined;
  if (
    situation === "responder-nt-rebid" &&
    tMajor &&
    myPrev === "2NT" &&
    pBid === `3${suitSymbol(tMajor)}` &&
    base.bid !== "Pass"
  )
    return rec(
      hand,
      "Pass",
      "Pass Opener's Decline (3 of Your Major)",
      `Your 2NT invited game; partner's ${pBid} shows support but a minimum — declining. Pass.`,
      "Accepting the partscore.",
    );

  // Partner super-accepted my transfer (jump to 3M): the 9-card fit is known.
  if (
    situation === "transfer-response" &&
    tMajor &&
    myPrev === myFirst &&
    pBid === `3${suitSymbol(tMajor)}` &&
    base.bid === "3NT"
  )
    return rec(
      hand,
      `4${suitSymbol(tMajor)}`,
      "Bid Game After Partner's Super-Accept",
      `Partner's jump to ${pBid} super-accepts: 4-card ${tMajor} support. The fit is known, so play the major game: 4${suitSymbol(tMajor)}.`,
      `Game in ${tMajor}.`,
    );

  // 1NT–2♠ (minor transfer)–3♣–3♦: responder's correction to diamonds.
  if (
    (situation === "stayman-opener-rebid" || situation === "rebid-after-nt") &&
    myFirst === "1NT" &&
    myPrev === "3♣" &&
    pBid === "3♦" &&
    base.bid !== "Pass"
  )
    return rec(
      hand,
      "Pass",
      "Pass Partner's Diamond Sign-Off",
      "Partner's 2♠ was a minor-suit transfer; 3♦ corrects to diamonds — a weak sign-off. Pass.",
      "Accepting the sign-off.",
    );

  // My long overcalled major, raised by partner: compete to the 4-level
  // (Law of Total Tricks — 7+ of mine plus partner's support).
  const ocSuit = myFirstSuit;
  if (
    situation === "overcaller-rebid" &&
    isMajor(ocSuit) &&
    hand[ocSuit] >= 7 &&
    suitFromBid(pBid) === ocSuit &&
    floor &&
    BID_ORDER.indexOf(`4${myFirst[1]}`) > BID_ORDER.indexOf(floor) &&
    base.bid !== `4${myFirst[1]}`
  )
    return rec(
      hand,
      `4${myFirst[1]}`,
      "Compete to the 4-Level With a Long Suit",
      `Partner raised your ${ocSuit}, and with ${hand[ocSuit]} of them your side holds 10+ trumps — the Law of Total Tricks says compete to the 4-level: 4${myFirst[1]}.`,
      `${hand[ocSuit]}+ ${ocSuit} — competing to game.`,
    );

  // My 1NT advance, the doubler's invitational 2NT: accept with 9+.
  if (
    situation === "advancer-rebid" &&
    myPrev === "1NT" &&
    pBid === "2NT" &&
    hcp >= 9 &&
    base.bid === "Pass"
  )
    return rec(
      hand,
      "3NT",
      "Accept the Doubler's 2NT Invitation",
      `Your 1NT advance showed about 6-10; partner's 2NT invites game. With ${hcp} HCP — the top of that range — bid 3NT.`,
      "Maximum — game.",
    );

  // After partner's 2-over-1, their overcall doesn't end the force: raise.
  const pFirst = context.partnerFirstBid ?? pBid;
  const pSuit = suitFromBid(pFirst);
  if (
    situation === "rebid-after-suit" &&
    base.bid === "Pass" &&
    isTwoOverOne(myFirst, pFirst) &&
    pBid === pFirst &&
    !context.partnerIsPassedHand &&
    pSuit &&
    hand[pSuit] >= 3
  ) {
    const raise = cheapestBidAbove(floor, pFirst[1]);
    if (raise && raise[0] === "3")
      return rec(
        hand,
        raise,
        "Raise Partner's 2-Over-1 Over Their Bid",
        `Partner's ${pFirst} promised 10+; their overcall doesn't end that. With ${hand[pSuit]}-card support, raise to ${raise}.`,
        `${pSuit} support.`,
      );
  }

  // Opener, their 2-level overcall passed round to me: with shortness in
  // their suit reopen with a double (partner may be sitting with a stack).
  const theirOC = context.lhoBid;
  if (
    situation === "protective-rebid" &&
    base.bid === "Pass" &&
    myFirst === context.auctionOpeningBid &&
    /^2[♣♦♥♠]$/.test(theirOC ?? "") &&
    !isRealBid(context.rhoBid) &&
    !isRealBid(pBid) &&
    hand[suitFromBid(theirOC)!] <= 1 &&
    hcp >= 11
  )
    return rec(
      hand,
      "Double",
      "Reopening Double (Short in Their Suit)",
      `Their ${theirOC} came back to you. With a singleton or void in it, reopen with a double — partner may have passed with length in their suit and can pass for penalty, or bid.`,
      "Reopening — short in their suit.",
    );

  // Strong balanced opener after they bid two suits: 2NT (18-19) with
  // their suits stopped, rather than pass.
  if (
    situation === "protective-rebid" &&
    base.bid === "Pass" &&
    myFirst === context.auctionOpeningBid &&
    hcp >= 18 &&
    isBalanced(hand) &&
    hand.hasStopperInOpponentSuit !== false
  ) {
    const nt = cheapestBidAbove(floor, "NT");
    if (nt === "1NT" || nt === "2NT")
      return rec(
        hand,
        "2NT",
        "2NT Rebid (18-19 Balanced, Their Suits Stopped)",
        `Balanced with ${hcp} HCP and their suits stopped: rebid 2NT (18-19) — too strong to pass.`,
        "18-19 balanced.",
      );
  }

  // Over a takeout double, show a 4-card major rather than raise a minor
  // on 3 cards.
  const pMinor = suitFromBid(pBid);
  if (
    situation === "responding-suit-after-double" &&
    /^2[♣♦]$/.test(base.bid) &&
    pMinor &&
    hand[pMinor] === 3
  ) {
    // 10+ redoubles first (showing values); weaker hands show the major
    if (hcp >= 10)
      return rec(
        hand,
        "Redouble",
        "Redouble (10+ HCP, No Real Fit)",
        `After their double, a redouble shows 10+ HCP. With only 3 ${pMinor} — not enough to raise — redouble first and show your hand next.`,
        "10+ HCP — our hand.",
      );
    const major = (["hearts", "spades"] as const).find((n) => hand[n] >= 4);
    if (major)
      return rec(
        hand,
        `1${suitSymbol(major)}`,
        "Show the 4-Card Major Over the Double",
        `With only 3 ${pMinor} and ${hand[major]} ${major}, bid 1${suitSymbol(major)} — showing the major beats a thin minor raise.`,
        `4+ ${major}, 6+ HCP.`,
      );
  }

  // After my negative-double answer, a strong opener (16+) with a 5-card
  // suit shows the extras instead of passing.
  if (
    situation === "rebid-after-negative-double" &&
    base.bid === "Pass" &&
    hcp >= 16
  ) {
    const mine = myFirstSuit;
    const again =
      mine && hand[mine] >= 5 ? cheapestBidAbove(floor, myFirst[1]) : undefined;
    if (again && again[0] === "3")
      return rec(
        hand,
        again,
        "Rebid Your Suit to Show Extras",
        `With ${hcp} HCP you have extras you haven't shown. Rebid your ${hand[mine!]}-card ${mine}: ${again}.`,
        `Extras, 5+ ${mine}.`,
      );
  }

  // Balancing over their 2-level fit (1x P 2x P P): don't sell out.
  const lhoOpen = context.auctionOpeningBid;
  if (
    situation === "overcalling" &&
    context.balancing &&
    base.bid === "Pass" &&
    /^1[♣♦♥♠]$/.test(lhoOpen ?? "") &&
    highestBid([context.lhoBid, context.rhoBid]) === `2${lhoOpen![1]}` &&
    hcp >= 8
  ) {
    const their = suitFromBid(lhoOpen)!;
    const unbid = SUIT_NAMES.filter((n) => n !== their);
    if (hand[their] <= 2 && unbid.every((n) => hand[n] >= 3))
      return rec(
        hand,
        "Double",
        "Balancing Double Over Their Fit",
        `They found a fit and stopped at the 2-level, so partner has values too. With shortness in ${their} and support for the other suits, double for takeout.`,
        "Takeout — balancing.",
      );
    const long = unbid
      .filter((n) => hand[n] >= 5)
      .sort((a, b) => hand[b] - hand[a])[0];
    const nat = long
      ? cheapestBidAbove(`2${lhoOpen![1]}`, suitSymbol(long))
      : undefined;
    if (nat && parseInt(nat[0]) <= 3)
      return rec(
        hand,
        nat,
        "Balance in Your Long Suit",
        `They stopped at the 2-level with a fit, so partner has values. With ${hand[long]} ${long}, compete: ${nat}.`,
        `5+ ${long} — competing.`,
      );
  }

  // After opener's jump to 2NT (18-19), show my 5-card major before 3NT.
  const mySuit = myFirstSuit;
  if (
    situation === "responder-rebid" &&
    base.bid === "3NT" &&
    pBid === "2NT" &&
    // an uncontested jump to 2NT (over interference 2NT is not 18-19)
    ![context.lhoBid, context.rhoBid].some((b) => isRealBid(b)) &&
    /^1[♣♦♥♠]$/.test(pFirst) &&
    /^1[♥♠]$/.test(myFirst) &&
    myPrev === myFirst &&
    mySuit &&
    hand[mySuit] >= 5
  )
    return rec(
      hand,
      `3${myFirst[1]}`,
      "Show the 5-Card Major Over the 2NT Rebid",
      `Partner's 2NT shows 18-19 balanced — maybe with 3 ${mySuit}. Bid 3${myFirst[1]} (forcing) to offer the 5-3 fit; partner picks 4${myFirst[1]} or 3NT.`,
      `5+ ${mySuit} — choose the game.`,
    );

  // Opener's 5 of a major partner never supported, after partner rebid a
  // suit of their own: play partner's suit (4 of it) instead.
  const oMajor = myFirstSuit;
  if (
    situation === "rebid-after-suit" &&
    isMajor(oMajor) &&
    base.bid === `5${myFirst[1]}` &&
    pSuit &&
    pSuit !== oMajor &&
    suitFromBid(pBid) === pSuit &&
    isMajor(pSuit) &&
    hand[pSuit] >= 2 &&
    floor &&
    BID_ORDER.indexOf(`4${pFirst[1]}`) > BID_ORDER.indexOf(floor)
  )
    return rec(
      hand,
      `4${pFirst[1]}`,
      "Game in Partner's Rebid Major",
      `Partner never supported your ${oMajor} and rebid ${pSuit} — a 6-card suit. With ${hand[pSuit]} of them, game in partner's major (4${pFirst[1]}) beats 5${myFirst[1]}.`,
      `${pSuit} tolerance — game.`,
    );

  // 2♣ opener, a POSITIVE response, then partner's 3NT: 23+ looks for slam.
  if (
    situation === "rebid-after-suit" &&
    myFirst === "2♣" &&
    context.partnerFirstBid !== "2♦" &&
    pBid === "3NT" &&
    base.bid === "Pass" &&
    hcp >= 23
  )
    return rec(
      hand,
      "4NT",
      "Quantitative 4NT After a Positive Response",
      `Partner's positive response showed 8+, so with ${hcp} HCP the partnership has 31+. Invite slam with a quantitative 4NT (no suit agreed).`,
      "Slam invitation — bid 6NT with a maximum.",
    );

  const oppHigh = highestBid([context.lhoBid, context.rhoBid]);
  const oppBid = [context.lhoBid, context.rhoBid].some(
    (b) => isRealBid(b) || b === "Double",
  );
  const longOwn = mySuit && hand[mySuit] >= 6 ? mySuit : undefined;
  const balanced = isBalanced(hand);

  // Responder with a 6+ card suit (7+, or 6 unbalanced) and no fit for
  // opener: rebid it rather than notrump, a preference or a side suit.
  if (
    situation === "responder-rebid" &&
    longOwn &&
    /^1[♣♦♥♠]$/.test(myFirst) &&
    myPrev === myFirst &&
    (hand[longOwn] >= 7 || !balanced) &&
    (/NT$/.test(base.bid) ||
      /^Preference/.test(base.category) ||
      /^Explore for the Best Game/.test(base.category)) &&
    !(pSuit && hand[pSuit] >= 4)
  ) {
    const cheap = cheapestBidAbove(floor, myFirst[1]);
    // With game values (base 3NT) a major goes to game; a minor keeps 3NT.
    const gameMajor =
      base.bid === "3NT" && isMajor(longOwn) ? `4${myFirst[1]}` : undefined;
    const jump =
      gameMajor ??
      (base.bid === "3NT"
        ? undefined
        : cheap && cheap[0] === "2" && hcp + hand[longOwn] - 4 >= 11
          ? `3${myFirst[1]}`
          : cheap);
    if (jump && parseInt(jump[0]) <= (gameMajor ? 4 : 3))
      return rec(
        hand,
        jump,
        "Rebid Your Long Suit",
        `With ${hand[longOwn]} ${longOwn} and no fit for partner, ${gameMax(jump, gameMajor, cheap)}.`,
        `${hand[longOwn]}+ ${longOwn}.`,
      );
  }

  // Responder: an unbid 4-card major still biddable at the 1-level comes
  // before notrump.
  if (
    situation === "responder-rebid" &&
    /NT$/.test(base.bid) &&
    !oppBid &&
    /^1/.test(pBid)
  ) {
    const shownSyms = [pFirst[1], pBid[1], myFirst[1]];
    const major = (["hearts", "spades"] as const).find(
      (n) =>
        hand[n] >= 4 &&
        !shownSyms.includes(suitSymbol(n)) &&
        cheapestBidAbove(floor, suitSymbol(n))?.[0] === "1",
    );
    if (major)
      return rec(
        hand,
        `1${suitSymbol(major)}`,
        "Show the Unbid 4-Card Major First",
        `Before notrump, bid your 4-card ${major} at the 1-level — partner may have four too.`,
        `4+ ${major}, still describing.`,
      );
  }

  // Weak-two 2NT ask: opener's new suit is a FEATURE (an A or K), not length.
  const wt = context.partnerFirstBid ?? "";
  if (
    (situation === "responder-nt-rebid" || situation === "responder-rebid") &&
    myPrev === "2NT" &&
    /^2[♦♥♠]$/.test(wt) &&
    /^3[♣♦♥♠]$/.test(pBid) &&
    pBid[1] !== wt[1] &&
    /^[45]/.test(base.bid)
  ) {
    const wSuit = suitFromBid(wt)!;
    const bid = isMajor(wSuit) && hand[wSuit] >= 2 ? `4${wt[1]}` : "3NT";
    return rec(
      hand,
      bid,
      "Place the Game After the Feature",
      `Partner's ${pBid} shows a feature (an ace or king) with a maximum weak two — not a second suit. Place the game: ${bid}.`,
      bid === "3NT" ? "Game in notrump." : `Game in your ${wSuit}.`,
    );
  }

  // Responder over their overcall: 10+ and a 6+ card suit is a forcing
  // free bid, not a pass.
  if (
    situation === "negative-double" &&
    base.bid === "Pass" &&
    hcp >= 10 &&
    !context.iAmPassedHand
  ) {
    const own = SUIT_NAMES.filter(
      (n) =>
        hand[n] >= 6 &&
        !(context.rhoBid ?? "").endsWith(suitSymbol(n)) &&
        !pFirst.endsWith(suitSymbol(n)),
    ).sort((a, b) => hand[b] - hand[a])[0];
    const nb = own ? cheapestBidAbove(floor, suitSymbol(own)) : undefined;
    if (nb && parseInt(nb[0]) <= 3)
      return rec(
        hand,
        nb,
        "Free Bid in Your Long Suit (10+)",
        `With ${hcp} HCP and ${hand[own]} ${own}, bid the suit (${nb}) — a free bid over their overcall shows 10+ and is forcing.`,
        `10+ HCP, ${hand[own]}+ ${own}.`,
      );
  }

  // Overcaller: partner bid a new suit and I hold 4 of it — compete.
  if (
    situation === "overcaller-rebid" &&
    base.bid === "Pass" &&
    pSuit &&
    pSuit !== suitFromBid(myFirst || myPrev) &&
    hand[pSuit] >= 4
  ) {
    const raise = cheapestBidAbove(floor, suitSymbol(pSuit));
    if (raise && parseInt(raise[0]) <= 3)
      return rec(
        hand,
        raise,
        "Raise Partner's Suit (4-Card Fit)",
        `With 4-card support for partner's ${pSuit}, compete: ${raise} (Law of Total Tricks).`,
        `${pSuit} support.`,
      );
  }

  // Opener after a passed partner's 2-over-1 (not forcing): a minimum with
  // only five passes.
  const oSuit = myFirstSuit;
  if (
    situation === "rebid-after-suit" &&
    context.partnerIsPassedHand &&
    /^1[♦♥♠]$/.test(myFirst) &&
    /^2[♣♦♥]$/.test(pBid) &&
    pBid === pFirst &&
    base.bid === `2${myFirst[1]}` &&
    oSuit &&
    hand[oSuit] === 5 &&
    hcp <= 14 &&
    pSuit &&
    hand[pSuit] >= 2
  )
    return rec(
      hand,
      "Pass",
      "Pass the Passed Hand's New Suit",
      `Partner is a passed hand, so ${pBid} is not forcing. With a minimum and only five ${oSuit}, pass — a rebid promises six.`,
      "Minimum — content.",
    );

  // Opener: a 6+ card major after partner's 3NT response — play the major.
  if (
    situation === "rebid-after-suit" &&
    isMajor(oSuit) &&
    hand[oSuit] >= 6 &&
    pBid === "3NT" &&
    pFirst === "3NT" &&
    base.bid === "Pass" &&
    // (not after a weak-two/preempt opening: partner placed the contract)
    /^1[♥♠]$/.test(myFirst ?? "")
  )
    return rec(
      hand,
      `4${myFirst[1]}`,
      "Correct 3NT to Your Long Major",
      `Partner's 3NT shows a balanced game hand with at least two ${oSuit}; with ${hand[oSuit]} of them, ${`4${myFirst[1]}`} is the safer game.`,
      `${hand[oSuit]}+ ${oSuit} — game.`,
    );

  // Responder after 1NT–3M–3NT (2-card support): with 6+ play the major.
  if (
    situation === "responder-rebid" &&
    pFirst === "1NT" &&
    /^3[♥♠]$/.test(myPrev) &&
    pBid === "3NT" &&
    hand[suitFromBid(myPrev)!] >= 6 &&
    base.bid === "Pass"
  )
    return rec(
      hand,
      `4${myPrev[1]}`,
      "Correct to the Major With Six",
      `Partner's 3NT denies 3-card support, but with ${hand[suitFromBid(myPrev)!]} ${suitFromBid(myPrev)} a 6-2 fit is still the better game: 4${myPrev[1]}.`,
      "6-card major — game.",
    );

  // Opener with 4-4 in the majors after a minor response: up the line.
  if (
    situation === "rebid-after-suit" &&
    base.bid === "1♠" &&
    /^1[♣♦]$/.test(myFirst) &&
    /^1[♣♦]$/.test(pBid) &&
    hand.hearts >= 4 &&
    hand.spades === 4
  )
    return rec(
      hand,
      "1♥",
      "Bid the Majors Up the Line (1♥)",
      "With four cards in both majors, bid hearts first (up the line) — partner can still show spades.",
      "4+ hearts (maybe 4 spades too).",
    );

  // Over a 2-over-1 or after partner's forcing new suit, responder with a
  // free 2-level bid over their overcall (10+) does not pass.
  if (
    situation === "responder-rebid" &&
    base.bid === "Pass" &&
    /^2[♣♦♥♠]$/.test(myFirst) &&
    myPrev === myFirst &&
    pSuit &&
    suitFromBid(pBid) !== suitFromBid(myFirst) &&
    suitFromBid(pBid) !== suitFromBid(pFirst) &&
    /^3[♣♦♥♠]$/.test(pBid)
  ) {
    const newS = suitFromBid(pBid)!;
    const bid =
      hand.hasStopperInOpponentSuit !== false
        ? "3NT"
        : hand[newS] >= 4
          ? cheapestBidAbove(floor, pBid[1])
          : cheapestBidAbove(floor, pFirst[1]);
    if (bid && BID_ORDER.indexOf(bid) > BID_ORDER.indexOf(floor ?? pBid))
      return rec(
        hand,
        bid,
        "Answer Opener's Forcing New Suit",
        `Partner's new suit (${pBid}) after your 10+ free bid is forcing — don't pass. Bid ${bid}.`,
        "Still describing — not passing a force.",
      );
  }

  // Strong opener (17+) short in their suit, passed round: reopen.
  if (
    (situation === "protective-rebid" || situation === "rebid-after-suit") &&
    base.bid === "Pass" &&
    myFirst === context.auctionOpeningBid &&
    hcp >= 17 &&
    isRealBid(oppHigh) &&
    context.lastCall === oppHigh &&
    /[♣♦♥♠]$/.test(oppHigh) &&
    hand[suitFromBid(oppHigh)!] <= 1 &&
    parseInt(oppHigh[0]) <= 3
  )
    return rec(
      hand,
      "Double",
      "Reopening Double (Extras, Short in Their Suit)",
      `With ${hcp} HCP and shortness in their suit, double — takeout, showing extras; partner may also pass for penalty.`,
      "Extras, short in their suit.",
    );

  // Opener's "medium" jump rebid of a minor never leaps past 3NT.
  if (
    situation === "rebid-after-suit" &&
    /^Jump Rebid \(/.test(base.category) &&
    /^4[♣♦]$/.test(base.bid) &&
    base.bid[1] === myFirst[1]
  ) {
    const cheap = cheapestBidAbove(floor, myFirst[1]);
    if (cheap && cheap[0] === "3")
      return rec(
        hand,
        cheap,
        "Rebid Your Long Minor (Below 3NT)",
        `A jump to ${base.bid} would bypass 3NT. Rebid the long suit at the cheapest level, ${cheap}, and keep 3NT in view — you can show the extra strength on the next round.`,
        `6+ ${oSuit}. The cheapest rebid promises no extras — partner reads it as a minimum (about 12-15) until you show more.`,
      );
  }

  // After their 1NT overcall partner's new suit is natural and NOT forcing:
  // a minimum opener doesn't introduce a new suit at the 3-level.
  if (
    situation === "rebid-after-suit" &&
    [context.lhoBid, context.rhoBid].includes("1NT") &&
    /^3[♣♦♥♠]$/.test(base.bid) &&
    base.bid[1] !== myFirst[1] &&
    base.bid[1] !== pBid[1] &&
    hcp <= 15
  ) {
    const own =
      oSuit && hand[oSuit] >= 6
        ? cheapestBidAbove(floor, myFirst[1])
        : undefined;
    return rec(
      hand,
      own && own[0] === "2" ? own : "Pass",
      own && own[0] === "2"
        ? "Rebid Your Six-Card Suit (Not Forcing Auction)"
        : "Pass Partner's Natural Bid Over Their 1NT",
      `Over their 1NT overcall partner's ${pBid} is natural and not forcing. With a minimum, ${own && own[0] === "2" ? `rebid your six-card suit: ${own}` : "pass"} rather than bid a new suit at the 3-level.`,
      "Minimum — no new suit.",
    );
  }

  // Opener facing responder's invitational jump rebid (3 of their suit,
  // 10-12): accept in 3NT with 13+ and a fitting honor, else pass.
  if (
    situation === "rebid-after-suit" &&
    base.category === INTENDED_BID_UNAVAILABLE &&
    /^3[♣♦♥♠]$/.test(pBid) &&
    pBid[1] === pFirst[1] &&
    pSuit &&
    hand[pSuit] >= 2 &&
    hcp >= 13 &&
    BID_ORDER.indexOf("3NT") > BID_ORDER.indexOf(floor ?? pBid)
  )
    return rec(
      hand,
      "3NT",
      "Accept the Invitation in 3NT",
      `Partner's ${pBid} invites game (about 10-12 with a long ${pSuit} suit). With ${hcp} HCP and ${hand[pSuit]} ${pSuit}, accept: 3NT.`,
      "Accepting — game.",
    );

  // "Double, then bid your suit" over their 1NT OPENING: a double of 1NT is
  // PENALTY, never takeout — the story must not call it a takeout double.
  if (
    situation === "after-own-double" &&
    /After the Strong Double/.test(base.category) &&
    (context.doubledBid === "1NT" ||
      (context.auctionOpeningBid === "1NT" &&
        !context.partnerOpened &&
        !context.doubleWasLeadDirecting))
  ) {
    const strongSuit = suitFromBid(base.bid);
    if (strongSuit) {
      const oppNow = highestBid([context.lhoBid, context.rhoBid]);
      return {
        ...base,
        reasoning: `Over their 1NT opening your double was for PENALTY, not takeout — it already showed the strength (${hcp} HCP). ${oppNow ? `The opponents have run to ${oppNow}, so ` : ""}now show your ${hand[strongSuit]}-card ${strongSuit} suit: bid ${base.bid}. Passing would hide the suit partner needs to know about.`,
        whatYourBidTellsPartner: `A strong hand (my penalty double) with a real ${hand[strongSuit]}-card ${strongSuit} suit. Raise with a fit and any values.`,
      };
    }
  }

  // Responder's pass after LHO's bid was passed round (LHO's bid is the
  // last non-pass call): this pass ENDS the auction, so "partner gets
  // another chance" is false — and a double now would be penalty, not
  // negative.
  const lhoLast = context.lhoBid;
  if (
    situation === "negative-double" &&
    base.bid === "Pass" &&
    lhoLast &&
    isRealBid(lhoLast) &&
    context.lastCall === lhoLast
  )
    return {
      ...base,
      category: `Pass — Let Them Play ${lhoLast}`,
      reasoning: `LHO's ${lhoLast} has been passed around to you, so your pass ENDS the auction — partner gets no further chance. A double now would be for penalty, not negative. ${hcp < 6 ? `With only ${hcp} HCP you have nothing to add` : `With ${hcp} HCP and no suit worth bidding at this level, you have no clearly profitable action`}: defend ${lhoLast}.`,
      whatYourBidTellsPartner: `Content to defend ${lhoLast} — the auction is over.`,
    };

  return base;
}

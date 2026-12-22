/**
 * Targeted SAYC refinements for responder's and advancer's later calls,
 * applied on top of the base handlers. Each rule recognises one auction
 * pattern the base logic misjudges; otherwise the base call stands.
 * Found with the saycbridge corpus.
 */
import { BID_ORDER, isRealBid } from "./bid-order";
import { analyzeHand, suitFromBid } from "./hand-evaluation";
import type { AuctionContext, BidRecommendation, Hand } from "./types";

const rec = (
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

const isGame = (b: string) =>
  (b[0] === "3" && b.endsWith("NT")) ||
  (b[0] === "4" && /[♥♠]$/.test(b)) ||
  parseInt(b[0]) >= 5;

export function refineResponderRebid(
  hand: Hand,
  context: AuctionContext,
  base: BidRecommendation,
): BidRecommendation {
  const pBid = context.partnerBid ?? "";
  const pFirst = context.partnerFirstBid ?? pBid;
  const myFirst = context.myFirstBid ?? "";
  const myPrev = context.myPreviousBid ?? "";
  const { hcp } = hand;
  if (!isRealBid(pBid)) return base;
  const floor = Math.max(
    BID_ORDER.indexOf(pBid),
    ...[context.lhoBid, context.rhoBid]
      .filter((b): b is string => isRealBid(b))
      .map((b) => BID_ORDER.indexOf(b)),
  );
  const above = (sym: string) =>
    BID_ORDER.find((b, i) => i > floor && b.endsWith(sym));
  const pSuit = suitFromBid(pBid);
  const mySuit1 = suitFromBid(myFirst);

  // 2♣–2♦–2M: with 3+ support, 4M is the weak raise, 3M shows values.
  if (
    pFirst === "2♣" &&
    myFirst === "2♦" &&
    /^2[♥♠]$/.test(pBid) &&
    pSuit &&
    hand[pSuit] >= 3
  ) {
    const bid = hcp <= 6 ? `4${pBid[1]}` : `3${pBid[1]}`;
    return rec(
      hand,
      bid,
      "Raise the Strong 2♣ Opener's Major",
      `Partner's ${pBid} after 2♣–2♦ is natural. With ${hand[pSuit]}-card support, ${bid[0] === "4" ? "jump to game: in SAYC the direct 4-level raise is the WEAK one" : "raise to the 3-level: it shows support and some values, leaving room for slam"}.`,
      `${hand[pSuit]}+ ${pSuit} support — ${bid[0] === "4" ? "weak" : "constructive"}.`,
    );
  }

  // After my fourth-suit-forcing bid the auction is GAME-FORCING: never pass
  // below game.
  if (context.iBidFourthSuit && !isGame(pBid)) {
    let bid: string | undefined;
    let why = "";
    if (
      pSuit &&
      pSuit === mySuit1 &&
      (pSuit === "hearts" || pSuit === "spades")
    ) {
      // game with real values or a 6-card suit; a minimum raises slowly
      bid = hcp >= 12 || hand[pSuit] >= 6 ? `4${pBid[1]}` : above(pBid[1]);
      why = `partner supported your ${pSuit}: ${bid?.[0] === "4" ? "bid the major game" : "confirm the fit at the 3-level (still forcing)"}`;
    } else if (mySuit1 && hand[mySuit1] >= 6) {
      bid = above(myFirst[1]);
      why = `rebid your ${hand[mySuit1]}-card ${mySuit1}`;
    } else if (pSuit && hand[pSuit] >= 3) {
      bid = above(pBid[1]);
      why = `raise partner's ${pSuit} with ${hand[pSuit]}-card support`;
    } else if (BID_ORDER.indexOf("3NT") > floor) {
      bid = "3NT";
      why = "bid 3NT";
    }
    if (bid) {
      return rec(
        hand,
        bid,
        "Continue After Fourth-Suit Forcing (Game Force)",
        `Your fourth-suit bid created a GAME FORCE, so you may not stop below game. Partner's ${pBid} described more of their hand: ${why} (${bid}).`,
        "Still forcing to game.",
      );
    }
  }

  // Partner's new suit at the 3-level is natural; with 4-card support in a
  // MAJOR, bid the game.
  if (
    pSuit &&
    (pSuit === "hearts" || pSuit === "spades") &&
    pBid[0] === "3" &&
    pBid !== pFirst &&
    suitFromBid(pFirst) !== pSuit &&
    pSuit !== mySuit1 &&
    pSuit !== suitFromBid(myPrev) &&
    hand[pSuit] >= 4 &&
    hcp >= 6 &&
    base.bid === "Pass"
  ) {
    return rec(
      hand,
      `4${pBid[1]}`,
      "Raise Partner's Major to Game (4-Card Fit)",
      `Partner's ${pBid} shows 4+ ${pSuit} in a game-forcing auction. With ${hand[pSuit]} of them, bid the major game.`,
      `4+ ${pSuit} — game.`,
    );
  }

  // After I RAISED partner's second suit, partner's new suit is a game try:
  // a minimum signs off in the agreed suit.
  const myPrevSuit = suitFromBid(myPrev);
  if (
    myPrevSuit &&
    mySuit1 &&
    myPrevSuit !== mySuit1 &&
    pSuit &&
    pSuit !== myPrevSuit &&
    /^2/.test(myPrev) &&
    !isGame(pBid) &&
    hcp <= 9
  ) {
    const bid = above(myPrev[1]);
    if (bid && bid[0] === "3") {
      return rec(
        hand,
        bid,
        "Decline the Game Try (Minimum Raise)",
        `You raised partner's ${myPrevSuit}; partner's ${pBid} is a game try. With a minimum (${hcp} HCP) sign off in the agreed suit: ${bid}.`,
        "Minimum raise — declining.",
      );
    }
  }

  // Slam zone (18+ HCP) with the fourth suit available: explore with
  // fourth-suit forcing rather than signing off in 3NT.
  if (/^Bid 3NT After Opener's Rebid/.test(base.category) && hcp >= 18) {
    const bidSuits = new Set(
      [pFirst, myFirst, pBid]
        .filter((b) => /[♣♦♥♠]$/.test(b))
        .map((b) => b.slice(1)),
    );
    const fourth = ["♣", "♦", "♥", "♠"].filter((x) => !bidSuits.has(x));
    if (fourth.length === 1) {
      const bid = above(fourth[0]);
      if (bid && parseInt(bid[0]) <= 3) {
        return rec(
          hand,
          bid,
          "Fourth-Suit Forcing With Slam Values",
          `With ${hcp} HCP slam is likely opposite an opening bid. Bid the fourth suit (${bid}) — game-forcing — to learn more before choosing the slam.`,
          "Game-forcing, slam interest.",
        );
      }
    }
  }

  // Partner's 5-of-the-agreed-major after my game raise asks about trump
  // quality / extras: accept with a sound positive.
  if (
    pSuit &&
    (pSuit === "hearts" || pSuit === "spades") &&
    pBid[0] === "5" &&
    myPrev === `4${pBid[1]}` &&
    hcp >= 10
  ) {
    return rec(
      hand,
      `6${pBid[1]}`,
      "Accept Partner's Slam Try",
      `Partner's ${pBid} invites slam. With ${hcp} HCP — more than your earlier bids promised — accept: 6${pBid[1]}.`,
      "Accepting the slam try.",
    );
  }

  return base;
}

/**
 * Advancer's second call after partner's takeout double or weak jump
 * overcall.
 */
export function refineAdvancerRebid(
  hand: Hand,
  context: AuctionContext,
  base: BidRecommendation,
): BidRecommendation {
  const pBid = context.partnerBid ?? "";
  const pFirst = context.partnerFirstBid ?? "";
  const myPrev = context.myPreviousBid ?? "";
  const { hcp } = hand;
  if (base.bid !== "Pass" || !isRealBid(pBid)) return base;

  // I asked with 2NT over partner's weak jump overcall; partner answered.
  // With a fit and real values, place the major game.
  const pFirstSuit = suitFromBid(pFirst);
  if (
    myPrev === "2NT" &&
    pFirstSuit &&
    (pFirstSuit === "hearts" || pFirstSuit === "spades") &&
    hand[pFirstSuit] >= 2 &&
    hcp >= 15 &&
    !isGame(pBid.endsWith("NT") ? "2NT" : pBid)
  ) {
    return rec(
      hand,
      `4${pFirst[1]}`,
      "Place the Game After the Feature Ask",
      `Partner answered your 2NT ask. With ${hcp} HCP and ${hand[pFirstSuit]}-card support for partner's ${pFirstSuit}, bid the major game: 4${pFirst[1]}.`,
      "Game in your suit.",
    );
  }

  // Partner DOUBLED, I made the forced answer, and partner bid a NEW suit:
  // that shows a strong hand (17+). Never pass with values.
  const pSuit = suitFromBid(pBid);
  const doubledFirst =
    !!context.partnerHasDoubled && (pFirst === "" || pFirst === pBid);
  if (pSuit && doubledFirst && !pBid.endsWith("NT")) {
    const oppSuitSym = [
      context.lhoBid,
      context.rhoBid,
      context.auctionOpeningBid,
    ]
      .filter((b): b is string => !!b && /^[1-3][♣♦♥♠]$/.test(b))
      .map((b) => b[1])[0];
    if (
      hand[pSuit] >= 3 &&
      hcp >= 8 &&
      (pSuit === "hearts" || pSuit === "spades")
    ) {
      return rec(
        hand,
        `4${pBid[1]}`,
        "Raise the Doubler's Strong Suit to Game",
        `Partner doubled and then bid ${pBid} — that shows a strong hand (about 17+). With ${hcp} HCP and ${hand[pSuit]} ${pSuit}, you have enough for game.`,
        `${hand[pSuit]}+ ${pSuit} support and useful values.`,
      );
    }
    if (hcp >= 11 && oppSuitSym) {
      const cue = BID_ORDER.find(
        (b, i) => i > BID_ORDER.indexOf(pBid) && b.endsWith(oppSuitSym),
      );
      if (cue && parseInt(cue[0]) <= 4) {
        return rec(
          hand,
          cue,
          "Cue-Bid Opposite the Doubler's Strong Suit",
          `Partner's double then ${pBid} shows about 17+. With ${hcp} HCP game (or more) is certain: cue-bid their suit (${cue}) — game-forcing — to find the best contract.`,
          "Game-forcing values.",
        );
      }
    }
  }
  return base;
}

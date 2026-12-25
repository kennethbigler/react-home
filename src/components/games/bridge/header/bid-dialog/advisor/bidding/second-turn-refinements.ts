/**
 * Targeted SAYC refinements for responder's and advancer's later calls,
 * applied on top of the base handlers. Each rule recognises one auction
 * pattern the base logic misjudges; otherwise the base call stands.
 * Found with the saycbridge corpus.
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
  hasShortness,
  calcTPWithFit,
  SUIT_NAMES,
  suitFromBid,
  suitSymbol,
} from "./hand-evaluation";
import type { AuctionContext, BidRecommendation, Hand } from "./types";
import { ACCEPT_PARTNERS_GAME, isGameOrMore, rec } from "./refinement-helpers";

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
  const pFirstSuit = suitFromBid(pFirst);

  const uncontested = ![context.lhoBid, context.rhoBid].some(
    (b) => isRealBid(b) || b === "Double",
  );

  // Opener JUMPED to game in my 1-level major (19-21): with 13+ slam is
  // likely (33+) — ask for aces.
  if (
    base.category.startsWith(ACCEPT_PARTNERS_GAME) &&
    uncontested &&
    /^1[♥♠]$/.test(myFirst) &&
    myPrev === myFirst &&
    /^1[♣♦♥♠]$/.test(pFirst) &&
    pBid === `4${myFirst[1]}` &&
    hcp >= 13
  ) {
    return rec(
      hand,
      "4NT",
      "Slam Try Opposite Opener's Game Jump (Blackwood)",
      `Partner's jump to ${pBid} shows about 19-21. With ${hcp} HCP the partnership has 33+ — slam is likely: ask for aces with 4NT.`,
      "Slam interest — how many aces?",
    );
  }

  // After a 2-over-1, a 2NT rebid is 11-12: with 13+ bid game.
  if (
    base.bid === "2NT" &&
    uncontested &&
    isTwoOverOne(pFirst, myFirst) &&
    hcp >= 13 &&
    BID_ORDER.indexOf("3NT") > floor
  )
    return rec(
      hand,
      "3NT",
      "3NT After Your 2-Over-1 (13+)",
      `Your 2-over-1 promised 10+, and 2NT now would show only 11-12. With ${hcp} HCP opposite an opener, bid game: 3NT.`,
      "Game values — to play.",
    );

  // Opener re-raised my major (1M–2M–3M asks for the top of the raise):
  // accept with 9+ HCP or 10+ support points.
  if (
    base.bid === "Pass" &&
    uncontested &&
    /^1[♥♠]$/.test(pFirst) &&
    myFirst === `2${pFirst[1]}` &&
    pBid === `3${pFirst[1]}` &&
    (hcp >= 9 || calcTPWithFit(hand) >= 10)
  )
    return rec(
      hand,
      `4${pFirst[1]}`,
      "Accept Opener's Game Try (Top of the Raise)",
      `Partner's 3${pFirst[1]} asks whether your raise is a minimum (6-7) or a maximum (8-10). With ${hcp} HCP you are at the top: bid 4${pFirst[1]}.`,
      "Maximum raise — game.",
    );

  // Opener rebid their minor at the 2-level: with 4+ support and 10-12,
  // invite with 3 of it.
  if (
    base.bid === "Pass" &&
    uncontested &&
    /^1[♣♦]$/.test(pFirst) &&
    pBid === `2${pFirst[1]}` &&
    /^1[♦♥♠]$/.test(myFirst) &&
    pFirstSuit &&
    hand[pFirstSuit] >= 4 &&
    hcp >= 10 &&
    hcp <= 12
  )
    return rec(
      hand,
      `3${pFirst[1]}`,
      "Invite With Support for Opener's Minor",
      `Partner rebid ${pBid}. With ${hand[pFirstSuit]}-card support and ${hcp} HCP, invite: 3${pFirst[1]}.`,
      `${pFirstSuit} support, 10-12 — invitational.`,
    );

  // Invitational 2NT is wrong with game values, or with shortness and a
  // long suit of my own.
  if (/^Invitational 2NT After Opener's Rebid/.test(base.category)) {
    const short = SUIT_NAMES.some((n) => hand[n] <= 1);
    if (short && mySuit1 && hand[mySuit1] >= 6) {
      const cheap = above(myFirst[1]);
      const bid =
        cheap && hcp >= 10 && cheap[0] === "2" ? `3${myFirst[1]}` : cheap;
      if (bid && parseInt(bid[0]) <= 3)
        return rec(
          hand,
          bid,
          "Rebid Your Long Suit (Not Balanced)",
          `2NT promises a balanced hand. With ${hand[mySuit1]} ${mySuit1} and shortness, rebid the suit: ${bid}${bid[0] === "3" && cheap !== bid ? " — the jump invites game" : ""}.`,
          `${hand[mySuit1]}+ ${mySuit1}, not balanced.`,
        );
    }
    if (hcp >= 13 && BID_ORDER.indexOf("3NT") > floor)
      return rec(
        hand,
        "3NT",
        "3NT With Game Values (Not an Invitation)",
        `With ${hcp} HCP opposite an opening bid game is certain — bid 3NT rather than invite with 2NT.`,
        "Game values — to play.",
      );
  }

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

  // Forced to bid again: with 3+ cards in opener's major, prefer it to
  // rebidding my own suit.
  if (
    /^Forced Rebid of Own Suit/.test(base.category) &&
    pFirstSuit &&
    isMajor(pFirstSuit) &&
    hand[pFirstSuit] >= 3
  ) {
    const pref = above(suitSymbol(pFirstSuit));
    if (pref && Number(pref[0]) <= 4)
      return rec(
        hand,
        pref,
        "Preference to Opener's Major (3-Card Support)",
        `Partner's ${pBid} must be answered. With ${hand[pFirstSuit]} ${pFirstSuit}, prefer partner's major: ${pref}.`,
        `${pFirstSuit} support.`,
      );
  }

  // 3NT without a stopper in the opponents' suit: show my long suit instead.
  if (
    /^Bid 3NT After Opener's Rebid/.test(base.category) &&
    hand.hasStopperInOpponentSuit === false &&
    // partner's own notrump over their suit already promised a stopper
    !pBid.endsWith("NT")
  ) {
    // a 6-card major: just bid its game; otherwise cue-bid their suit to
    // ask partner for a stopper (forcing).
    const longMajor = (["spades", "hearts"] as const).find((n) => hand[n] >= 6);
    const oppSym = [context.lhoBid, context.rhoBid, context.auctionOpeningBid]
      .filter((b): b is string => isRealBid(b) && /[♣♦♥♠]$/.test(b))
      .map((b) => b[1])
      .find((sym) => sym !== pFirst[1] && sym !== myFirst[1]);
    const cue = oppSym ? above(oppSym) : undefined;
    // (a stopper ask above 3NT makes no sense: settle for partner's major)
    const cueOk = !!cue && BID_ORDER.indexOf(cue) < BID_ORDER.indexOf("3NT");
    const pMajorNow =
      pSuit && isMajor(pSuit) && hand[pSuit] >= 2
        ? `4${suitSymbol(pSuit)}`
        : undefined;
    const bid = longMajor
      ? `4${suitSymbol(longMajor)}`
      : cueOk
        ? cue
        : pMajorNow;
    if (bid && BID_ORDER.indexOf(bid) > floor)
      return rec(
        hand,
        bid,
        longMajor
          ? "Bid Your Major Game (No Stopper for 3NT)"
          : bid === cue
            ? "Cue-Bid Their Suit: Asking for a Stopper"
            : "Game in Partner's Major (No Stopper for 3NT)",
        longMajor
          ? `Game values, but no stopper in the opponents' suit for 3NT. With ${hand[longMajor]} ${longMajor}, bid game in it: ${bid}.`
          : bid === cue
            ? `Game values, but no stopper in the opponents' suit for 3NT. Cue-bid their suit (${bid}) — forcing — asking partner to bid 3NT with a stopper.`
            : `Game values, but no stopper in their suit and no room to ask for one below 3NT. Partner rebid ${pBid}: play game there, ${bid}.`,
        longMajor
          ? `${hand[longMajor]}+ ${longMajor} — game.`
          : bid === cue
            ? "Game-forcing — do you have a stopper?"
            : "Game in your major.",
      );
  }

  // A 2NT invite with 4+ support for opener's FIRST suit and shortness:
  // jump-prefer it instead.
  if (
    /^Invitational 2NT After Opener's Rebid/.test(base.category) &&
    pFirstSuit &&
    hand[pFirstSuit] >= 4 &&
    hasShortness(hand)
  ) {
    const pref = above(suitSymbol(pFirstSuit));
    const jump = pref ? `${parseInt(pref[0]) + 1}${pref.slice(1)}` : undefined;
    if (jump && Number(jump[0]) <= 3)
      return rec(
        hand,
        jump,
        "Invitational Jump Preference (Fit and Shortness)",
        `With ${hand[pFirstSuit]} ${pFirstSuit} and shortness, show the fit: ${jump} invites game (2NT would promise a balanced hand).`,
        `${hand[pFirstSuit]}+ ${pFirstSuit}, invitational.`,
      );
  }

  // Partner reopened with a double and then bid notrump (18-19): with a
  // long major of my own, bid it — game with any values.
  if (
    context.partnerHasDoubled &&
    pBid.endsWith("NT") &&
    !isGameOrMore(pBid) &&
    mySuit1 &&
    isMajor(mySuit1) &&
    hand[mySuit1] >= 6 &&
    base.bid === "Pass"
  ) {
    const bid =
      hcp >= 4 ? `4${suitSymbol(mySuit1)}` : above(suitSymbol(mySuit1));
    if (bid)
      return rec(
        hand,
        bid,
        "Bid Your Long Major Opposite Partner's Strong Notrump",
        `Partner doubled and then bid ${pBid} — a strong balanced hand. With ${hand[mySuit1]} ${mySuit1}, ${bid[0] === "4" ? "bid the game" : "show the suit"}: ${bid}.`,
        `${hand[mySuit1]}+ ${mySuit1}.`,
      );
  }

  // 2♣–2♦–(suit): opener's suit rebid forces one more bid. With no fit,
  // show a 5-card suit, else raise a minor with 4+, else notrump.
  if (
    pFirst === "2♣" &&
    myFirst === "2♦" &&
    myPrev === "2♦" &&
    pSuit &&
    !isGameOrMore(pBid) &&
    base.bid === "Pass"
  ) {
    const own = SUIT_NAMES.find((n) => n !== pSuit && hand[n] >= 5);
    const bid = own
      ? above(suitSymbol(own))
      : (pSuit === "clubs" || pSuit === "diamonds") && hand[pSuit] >= 4
        ? `4${pBid[1]}`
        : above("NT");
    if (bid) {
      return rec(
        hand,
        bid,
        "Answer Partner's Forcing Rebid After 2♣",
        `After 2♣–2♦, partner's ${pBid} is forcing for one round, so you may not pass. ${own ? `Show your ${own}` : bid.endsWith("NT") ? "With no fit or long suit, bid notrump" : `Raise partner's ${pSuit}`}: ${bid}.`,
        "Weak, but answering your force.",
      );
    }
  }

  // After my fourth-suit-forcing bid the auction is GAME-FORCING: never pass
  // below game.
  if (
    context.iBidFourthSuit &&
    !isGameOrMore(pBid) &&
    // never downgrade a slam call to game
    !(
      isRealBid(base.bid) &&
      BID_ORDER.indexOf(base.bid) >= BID_ORDER.indexOf("4NT")
    )
  ) {
    let bid: string | undefined;
    let why = "";
    if (pSuit && pSuit === mySuit1 && isMajor(pSuit)) {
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

  // I made a simple raise of partner's major and partner bid a new suit:
  // a GAME TRY — minimum signs off at the 3-level, maximum bids game.
  if (
    mySuit1 &&
    mySuit1 === pFirstSuit &&
    isMajor(mySuit1) &&
    /^2/.test(myPrev) &&
    pSuit &&
    pSuit !== mySuit1 &&
    !isGameOrMore(pBid)
  ) {
    const max = hcp >= 9; // top of a 6-9 raise
    const signOff = above(suitSymbol(mySuit1));
    const game = `4${suitSymbol(mySuit1)}`;
    // A try that bypasses 3 of our suit leaves no sign-off: bid the game.
    const bypassed = signOff !== undefined && signOff[0] !== "3";
    const bid = max || bypassed ? game : signOff;
    if (bid) {
      return rec(
        hand,
        bid,
        max
          ? "Accept the Game Try (Maximum Raise)"
          : bypassed
            ? "Answer the Game Try (No Room to Sign Off)"
            : "Decline the Game Try (Minimum Raise)",
        bypassed && !max
          ? `You raised partner's ${mySuit1}; partner's ${pBid} is a game try that went past 3${suitSymbol(mySuit1)}, so there is no sign-off below game: bid ${bid}.`
          : `You raised partner's ${mySuit1}; partner's ${pBid} is a game try. With ${hcp} HCP you are at the ${max ? "top" : "bottom"} of your raise: ${bid}.`,
        max ? "Maximum raise — game." : "Minimum raise.",
      );
    }
  }

  // Partner gave a simple PREFERENCE to my first suit after I showed a
  // second suit: with a weak hand, pass.
  if (
    mySuit1 &&
    pSuit === mySuit1 &&
    pBid[0] === "2" &&
    suitFromBid(myPrev) !== mySuit1 &&
    hcp <= 9 &&
    base.bid !== "Pass"
  ) {
    return rec(
      hand,
      "Pass",
      "Pass Partner's Preference",
      `Partner's ${pBid} is a simple preference to your ${mySuit1}, not extra values. With ${hcp} HCP you have nothing more to say: pass.`,
      "Content with the partscore.",
    );
  }

  // Partner opened a major and raised my 2/1 suit to the 3-level: limited
  // (12-15), not forcing — with 12+ go to game: partner's major with 3+,
  // else 3NT.
  if (
    pFirstSuit &&
    mySuit1 &&
    mySuit1 !== pFirstSuit &&
    /^2[♣♦♥]$/.test(myFirst) &&
    myPrev === myFirst &&
    pBid === `3${myFirst[1]}` &&
    !context.iAmPassedHand &&
    hcp >= 12 &&
    base.bid === "Pass"
  ) {
    const pMajor = isMajor(pFirstSuit);
    const bid =
      pMajor && hand[pFirstSuit] >= 3 ? `4${suitSymbol(pFirstSuit)}` : "3NT";
    return rec(
      hand,
      bid,
      "Bid Game Over Opener's Raise of Your 2/1",
      `Partner's raise of your ${mySuit1} shows a minimum opener with support (12-15). With ${hcp} HCP game is on. ${bid === "3NT" ? "With no fit for partner's major, bid 3NT." : `With ${hand[pFirstSuit]} ${pFirstSuit}, bid game in partner's major: ${bid}.`}`,
      bid === "3NT" ? "Game in notrump." : `${pFirstSuit} support — game.`,
    );
  }

  // Partner jumped to 5 of the major I raised — above game, so a SLAM TRY
  // (bid six with good trumps / a maximum), not a contract.
  if (
    base.category === ACCEPT_PARTNERS_GAME &&
    // in competition 5M may be competitive or a control ask
    !isRealBid(context.lhoBid) &&
    !isRealBid(context.rhoBid) &&
    mySuit1 &&
    mySuit1 === pFirstSuit &&
    isMajor(mySuit1) &&
    pBid === `5${suitSymbol(mySuit1)}`
  ) {
    // top of the raise: 9 for a simple raise, 12 for a limit raise
    const max = hcp >= (myFirst[0] === "3" ? 12 : 9);
    return rec(
      hand,
      max ? `6${suitSymbol(mySuit1)}` : "Pass",
      max ? "Accept the Slam Try (Maximum Raise)" : "Decline the Slam Try",
      `Partner's ${pBid} is above game, so it is a SLAM TRY asking you to bid six with a good hand for your raise. With ${hcp} HCP you are at the ${max ? "top — bid six" : "bottom — pass"}.`,
      max ? "Maximum raise — slam." : "Minimum raise — stop in five.",
    );
  }

  // Partner's new suit at the 3-level is natural; with 4-card support in a
  // MAJOR, bid the game.
  if (
    pSuit &&
    isMajor(pSuit) &&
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
    pSuit !== mySuit1 && // a preference to my first suit is no game try
    /^2/.test(myPrev) &&
    !isGameOrMore(pBid) &&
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
    isMajor(pSuit) &&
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
  if (
    myPrev === "2NT" &&
    context.lastCall === "Double" &&
    isRealBid(pBid) &&
    BID_ORDER.indexOf(pBid) < BID_ORDER.indexOf(myPrev) &&
    highestBid([myPrev, context.lhoBid, context.rhoBid]) === myPrev
  ) {
    return rec(
      hand,
      "Pass",
      "Stand the Double of 2NT",
      "Partner has passed your 2NT. The double does not promise a better fit in partner’s earlier suit. Pass and let partner decide whether to run.",
      "Willing to play 2NT doubled.",
    );
  }
  if (base.bid !== "Pass" || !isRealBid(pBid)) return base;
  // every new call must clear RHO's bid too, not just partner's
  const floorA = highestBid([pBid, context.lhoBid, context.rhoBid]) ?? pBid;

  // I asked with 2NT over partner's weak jump overcall; partner answered.
  // With a fit and real values, place the major game.
  const pFirstSuit = suitFromBid(pFirst);
  if (
    myPrev === "2NT" &&
    // (only over partner's weak jump overcall — not a 1-level answer to my
    // takeout double, whose 3NT places the game)
    /^2[♥♠]$/.test(pFirst) &&
    pFirstSuit &&
    isMajor(pFirstSuit) &&
    hand[pFirstSuit] >= 2 &&
    hcp >= 15 &&
    !isGameOrMore(pBid.endsWith("NT") ? "2NT" : pBid)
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
    // Partner's last natural bid can predate both the double and my answer.
    BID_ORDER.indexOf(pBid) > BID_ORDER.indexOf(myPrev) &&
    !!context.partnerHasDoubled &&
    (pFirst === "" || pFirst === pBid) &&
    // (not partner's reopening double of their own opening)
    pFirst !== context.auctionOpeningBid &&
    pBid !== context.auctionOpeningBid;
  const mySuitNow = suitFromBid(myPrev);
  // Every suit an opponent has bid: the doubler bidding one is a CUE-BID.
  const oppSyms = new Set(
    [context.auctionOpeningBid, context.lhoBid, context.rhoBid]
      .filter((b): b is string => !!b && /^[1-7][♣♦♥♠]$/.test(b))
      .map((b) => b[1]),
  );

  // The doubler bid NOTRUMP: 15-18 after a balancing double; otherwise
  // 19-21 at the cheapest level, 22 with a jump. Raise to game or invite.
  // (Not when the doubler RAISED my own notrump advance.)
  if (
    doubledFirst &&
    pBid.endsWith("NT") &&
    !myPrev.endsWith("NT") &&
    !isGameOrMore(pBid)
  ) {
    const floorBeforeNT = highestBid(
      [myPrev, context.lhoBid, context.rhoBid].filter(
        (b): b is string =>
          isRealBid(b) && BID_ORDER.indexOf(b) < BID_ORDER.indexOf(pBid),
      ),
    );
    const cheapestNT = cheapestBidAbove(floorBeforeNT, "NT");
    // Over the opponents' new bid, a jump in NT is just competitive (19+).
    const contestedNT = floorBeforeNT !== myPrev;
    const partnerMin = context.partnerDoubleWasBalancing
      ? 15
      : pBid === cheapestNT || contestedNT
        ? 19
        : 22;
    const bid =
      partnerMin + hcp >= 25
        ? "3NT"
        : pBid === "1NT" && partnerMin + hcp >= 23
          ? "2NT"
          : undefined;
    if (bid) {
      return rec(
        hand,
        bid,
        bid === "3NT"
          ? "Raise the Doubler's Notrump to Game"
          : "Invite Opposite the Doubler's Notrump",
        `Partner's double then ${pBid} shows about ${partnerMin}+ balanced. With ${hcp} HCP ${bid === "3NT" ? "game is on: 3NT" : "invite with 2NT"}.`,
        bid === "3NT" ? "Enough for game." : "Inviting game.",
      );
    }
  }

  // The doubler CUE-BID opener's suit: strong and forcing — never pass.
  if (doubledFirst && pSuit && oppSyms.has(pBid[1])) {
    // an unbid 4-card suit first, then notrump with a stopper
    const four = SUIT_NAMES.filter(
      (n) => !oppSyms.has(suitSymbol(n)) && n !== mySuitNow && hand[n] >= 4,
    )[0];
    const bid = four
      ? cheapestBidAbove(floorA, suitSymbol(four))
      : hand.hasStopperInOpponentSuit === true || !mySuitNow
        ? cheapestBidAbove(floorA, "NT")
        : cheapestBidAbove(floorA, suitSymbol(mySuitNow));
    if (bid) {
      return rec(
        hand,
        bid,
        "Answer the Doubler's Cue-Bid (Forcing)",
        `Partner's double then cue-bid of their ${pBid.slice(1)} shows a strong hand and forces you to bid. ${bid.endsWith("NT") ? "Bid notrump" : `Show your ${bid.slice(1)}`}: ${bid}.`,
        "Describing my hand — not passing your force.",
      );
    }
  }

  // The doubler RAISED my answer: extra values (a jump raise invites game
  // strongly). Accept with useful values or a 4th trump.
  if (
    doubledFirst &&
    pSuit &&
    pSuit === mySuitNow &&
    isMajor(pSuit) &&
    !isGameOrMore(pBid)
  ) {
    const jumped = isJumpOver(pBid, [myPrev, context.lhoBid, context.rhoBid]);
    const accept = jumped ? hcp >= 5 || hand[pSuit] >= 5 : hcp >= 8;
    if (accept) {
      return rec(
        hand,
        `4${pBid[1]}`,
        "Accept the Doubler's Raise",
        `Partner doubled and then ${jumped ? "jump-" : ""}raised your ${pSuit} — extra values. With ${hcp} HCP and ${hand[pSuit]} ${pSuit}, bid the game.`,
        "Accepting — game.",
      );
    }
  }

  if (
    pSuit &&
    doubledFirst &&
    !pBid.endsWith("NT") &&
    pSuit !== mySuitNow && // a declined raise of my suit stays a pass
    !oppSyms.has(pBid[1])
  ) {
    const oppSuitSym = [
      context.lhoBid,
      context.rhoBid,
      context.auctionOpeningBid,
    ]
      .filter((b): b is string => !!b && /^[1-3][♣♦♥♠]$/.test(b))
      .map((b) => b[1])[0];
    if (hand[pSuit] >= 3 && hcp >= 8 && isMajor(pSuit)) {
      return rec(
        hand,
        `4${pBid[1]}`,
        "Raise the Doubler's Strong Suit to Game",
        `Partner doubled and then bid ${pBid} — that shows a strong hand (about 17+). With ${hcp} HCP and ${hand[pSuit]} ${pSuit}, you have enough for game.`,
        `${hand[pSuit]}+ ${pSuit} support and useful values.`,
      );
    }
    // With 3+ support and a few values, raise one level.
    const raise = cheapestBidAbove(floorA, pBid[1]);
    if (
      hand[pSuit] >= 3 &&
      hcp >= 5 &&
      hcp < 8 &&
      raise &&
      Number(raise[0]) <= 3
    ) {
      return rec(
        hand,
        raise,
        "Raise the Doubler's Strong Suit",
        `Partner doubled and then bid ${pBid} — about 17+ with a good suit. With ${hcp} HCP and ${hand[pSuit]} ${pSuit}, raise to ${raise}.`,
        `${hand[pSuit]}+ ${pSuit} support, modest values.`,
      );
    }
    if (hcp >= 11 && oppSuitSym) {
      const cue = BID_ORDER.find(
        (b, i) => i > BID_ORDER.indexOf(floorA) && b.endsWith(oppSuitSym),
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

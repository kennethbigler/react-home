import {
  BID_ORDER,
  cheapestBidAbove,
  isRealBid,
  isTwoOverOne,
} from "./bid-order";
import {
  SUIT_NAMES,
  SUIT_RANK,
  suitFromBid,
  suitSymbol,
} from "./hand-evaluation";

export interface BidMeaningContext {
  /** Most recent non-pass bid before this one */
  prevHighBid?: string;
  /** Bidder's own previous real bid in this auction */
  bidderPreviousBid?: string;
  /** Bidder's partner's previous real bid (`"none"` when partner made no real bid) */
  bidderPartnerPreviousBid?: string;
  /** First real bid of the whole auction */
  auctionOpeningBid?: string;
  /** Partner's first real bid when it differs from their latest */
  bidderPartnerFirstBid?: string;
  /** The bidder's own first real bid (tells an opener's later double from a
   *  takeout double) */
  bidderFirstBid?: string;
  /** True when the call immediately before this bid was an opponent's double */
  oppDoubledJustBefore?: boolean;
  /** True when this call is in the pass-out (balancing) seat: the two calls
   *  just before it were passes, after a real bid */
  inBalancingSeat?: boolean;
  /** True when the bidder's partner made their latest real bid in the
   *  balancing seat (e.g. a balancing 1NT of 11-14) */
  partnerBalanced?: boolean;
  /** True when the bidder's partner's latest real bid was a cue-bid of a
   *  suit an opponent had bid */
  partnerCuedOpponents?: boolean;
  /** Suit symbols the opponents have bid (natural or not) */
  opponentSuits?: readonly string[];
}

/** Level of the cheapest notrump bid available over `prevHighBid`. */
function cheapestNTLevel(prevHighBid: string | undefined): number {
  if (!prevHighBid || !/^[1-7]/.test(prevHighBid)) return 1;
  return parseInt(prevHighBid[0]) + (prevHighBid.endsWith("NT") ? 1 : 0);
}

// ─── Bid meaning lookup ───────────────────────────────────────────────────────

/**
 * Returns a short plain-English interpretation of what `bid` likely means,
 * given who made it relative to the user.
 *
 * Pass contextual fields via `context` to unlock context-aware interpretations
 * for conventional bids (e.g. Stayman, Jacoby Transfers).
 */
/**
 * A 2-over-1 responder's preference to opener's first suit: forcing only
 * when opener's new suit came at the 3-level (that made the auction
 * game-forcing); after a 2-level rebid the one-round force is over.
 */
function twoOverOnePreference(
  bid: string,
  isPartner: boolean,
  openerSecond: string | undefined,
): string {
  const forcing = openerSecond?.[0] === "3";
  return isPartner
    ? `${bid}: a PREFERENCE back to your FIRST suit after their 2-over-1 response (10+) — 2-3+ card support, ${forcing ? "and still FORCING: your 3-level new suit made the auction game-forcing." : "about 10-12 — not forcing; pass with a minimum."}`
    : `${bid} from opponent: a preference to their partner's first suit after a 2-over-1 response — 10+ pts, ${forcing ? "forcing" : "not forcing"}.`;
}

export function getBidMeaning(
  bid: string,
  relationship: "partner" | "lho" | "rho",
  {
    prevHighBid,
    bidderPreviousBid,
    bidderPartnerPreviousBid,
    auctionOpeningBid,
    bidderPartnerFirstBid,
    bidderFirstBid,
    oppDoubledJustBefore = false,
    inBalancingSeat = false,
    partnerBalanced = false,
    partnerCuedOpponents = false,
    opponentSuits = [],
  }: BidMeaningContext = {},
): string {
  const isPartner = relationship === "partner";
  const isOpponent = relationship === "lho" || relationship === "rho";
  // The bidder's first real bid (falls back to their previous call when the
  // caller does not pass it) — equal to the auction's opening only for the
  // player who opened.
  const bidderFirst = bidderFirstBid ?? bidderPreviousBid;
  // The bidder's first bid was a 2-over-1 response to partner's opening
  // (a new, lower-ranking suit at the 2-level: 10+, forcing).
  // The bidder's partner JUMP-SHIFTED (a new suit two levels above the
  // bidder's 1-level bid): game-forcing.
  const partnerJumpShifted =
    !!bidderPreviousBid &&
    /^1[♣♦♥♠]$/.test(bidderPreviousBid) &&
    !!bidderPartnerPreviousBid &&
    /^[23][♣♦♥♠]$/.test(bidderPartnerPreviousBid) &&
    bidderPartnerPreviousBid.slice(1) !== bidderPreviousBid.slice(1) &&
    bidderPartnerFirstBid === auctionOpeningBid &&
    bidderPartnerFirstBid?.slice(1) !== bidderPartnerPreviousBid.slice(1) &&
    prevHighBid === bidderPartnerPreviousBid &&
    // a level higher than the cheapest call in that suit
    cheapestBidAbove(bidderPreviousBid, bidderPartnerPreviousBid.slice(1)) !==
      bidderPartnerPreviousBid;
  const bidderMadeTwoOverOne =
    auctionOpeningBid === bidderPartnerFirstBid &&
    isTwoOverOne(auctionOpeningBid, bidderFirst);

  // ── Advancing/completing a CAPPELLETTI call over the opponents' 1NT ────────
  // If the bidder's OWN partner's first (or only) real call was Cappelletti
  // (2♣/2♦/2♥/2♠/2NT directly over the auction's opening 1NT — i.e. NOT the
  // bidder's side's own NT), this bidder's suit call is choosing/advancing
  // that convention — not a natural rebid, preempt, Gerber, or anything the
  // generic level-based tables below would otherwise guess.
  {
    const partnerCapp = bidderPartnerFirstBid ?? bidderPartnerPreviousBid;
    const partnerMadeCappelletti =
      auctionOpeningBid === "1NT" &&
      !!partnerCapp &&
      /^2[♣♦♥♠]$|^2NT$/.test(partnerCapp) &&
      partnerCapp !== auctionOpeningBid &&
      // Cappelletti is a DEFENSE to the 1NT opening — it exists only on the
      // side OPPOSING the opener. If the bidder's own earlier call was the
      // opening 1NT itself (or the bidder is otherwise that side), partner's
      // "2-level call" is a natural escape/rebid on the 1NT-opening side, not
      // Cappelletti.
      bidderPreviousBid !== "1NT" &&
      bidderPreviousBid !== auctionOpeningBid &&
      // If the BIDDER's own previous call was itself a Cappelletti-qualifying
      // call, partner's "2X" is answering/relaying to THEM, not making a new
      // Cappelletti call for the bidder to advance — e.g. I bid 2♣
      // (Cappelletti one-suiter), partner relays 2♦, and I now name my real
      // suit. That is "completing my own convention," not "advancing
      // partner's" — the generic wording below would have it backwards.
      !/^2[♣♦♥♠]$|^2NT$/.test(bidderPreviousBid ?? "");
    if (
      partnerMadeCappelletti &&
      /^[2-4][♠♥♦♣]$/.test(bid) &&
      bid !== partnerCapp
    ) {
      const suitNameCA = suitFromBid(bid) ?? "clubs";
      // A 2♦ reply to partner's Cappelletti 2♣ (one-suiter, suit unknown) is
      // the artificial RELAY asking opener to reveal their real suit — it is
      // never a natural pick of diamonds, unlike advances of the two-suited
      // Cappelletti calls (2♥/2♠/2NT), which genuinely do choose a suit.
      if (partnerCapp === "2♣" && bid === "2♦") {
        return isPartner
          ? "2♦: the Cappelletti RELAY asking partner to reveal their real one-suiter. Artificial — says nothing about diamonds."
          : "2♦ from opponent: the Cappelletti relay asking their partner to reveal their real suit. Artificial — not natural diamonds.";
      }
      // A JUMP to a major over partner's 2♦ (both majors) invites game; the
      // cheapest 3-level bid over their interference is just competitive.
      if (
        partnerCapp === "2♦" &&
        (bid === "3♥" || bid === "3♠") &&
        cheapestBidAbove(prevHighBid, bid[1]) !== bid
      ) {
        return isPartner
          ? `${bid}: a JUMP in ${suitNameCA} over your Cappelletti 2♦ (both majors) — INVITATIONAL, about 10+ pts with a 4-card fit. Bid game with a maximum.`
          : `${bid} from opponent: a jump over their partner's Cappelletti 2♦ — invitational, 10+ pts with a 4-card fit in ${suitNameCA}.`;
      }
      return isPartner
        ? `${bid}: choosing/advancing your Cappelletti ${partnerCapp} — naming or picking ${suitNameCA} as the suit to play. Says nothing about extra strength; the level reflects competition, not values.`
        : `${bid} from opponent: choosing/advancing their partner's Cappelletti ${partnerCapp} — naming or picking ${suitNameCA} to play, not extra strength.`;
    }
  }

  // ── Completing MY OWN Cappelletti 2♣ (one-suiter) after partner's 2♦ relay
  // ── The bidder made the original Cappelletti 2♣ call over the opponents'
  // 1NT, partner replied with the artificial 2♦ relay asking for the real
  // suit, and this bid names it. This is the mirror image of the branch
  // above (there, PARTNER made Cappelletti; here, the BIDDER did) — it is
  // never a natural competitive rebid and promises no extra strength.
  if (
    auctionOpeningBid === "1NT" &&
    bidderPreviousBid === "2♣" &&
    bidderPartnerPreviousBid === "2♦" &&
    // The real suit can be named as cheaply as 2♥/2♠ (still 2-level — only
    // clubs needs to jump to 3♣, since 2♣ was already used for Cappelletti).
    /^[23][♠♥♦♣]$/.test(bid) &&
    bid !== "2♦"
  ) {
    const suitNameCC = suitFromBid(bid) ?? "clubs";
    return isPartner
      ? `${bid}: naming your real suit over partner's Cappelletti relay (2♦) — your earlier 2♣ was a concealed one-suiter, and this reveals it as ${suitNameCC}. Says nothing about extra strength; the level is forced by the relay, not a promise of values.`
      : `${bid} from opponent: naming their real suit over their partner's Cappelletti relay (2♦) — their earlier 2♣ was a concealed one-suiter. Says nothing about extra strength.`;
  }

  // ── The Cappelletti RELAYER's later new suit: partner's 2♣ was artificial
  // and partner has since named their real suit, so a new suit now is
  // natural (the relayer's own long suit) — never a "preference" to clubs.
  if (
    auctionOpeningBid === "1NT" &&
    bidderPartnerFirstBid === "2♣" &&
    bidderFirst === "2♦" &&
    bidderPreviousBid === "2♦" &&
    !!bidderPartnerPreviousBid &&
    /^[2-4][♠♥♦♣]$/.test(bidderPartnerPreviousBid) &&
    bidderPartnerPreviousBid !== "2♣" &&
    /^[3-4][♠♥♦♣]$/.test(bid) &&
    bid.slice(1) !== bidderPartnerPreviousBid.slice(1)
  ) {
    const suitNameCR = suitFromBid(bid) ?? "clubs";
    return isPartner
      ? `${bid}: natural ${suitNameCR} — a long suit of their own and no fit for your ${bidderPartnerPreviousBid}. Your 2♣ was artificial (Cappelletti) and their 2♦ only the relay, so this is NOT a preference.`
      : `${bid} from opponent: natural ${suitNameCR} after the Cappelletti relay — their own long suit, no fit for their partner's ${bidderPartnerPreviousBid}. Not a preference.`;
  }

  // ── Escapes after a DOUBLE of partner's NT. SAYC booklet: over a doubled
  // 1NT/2NT OPENING "all conventions are on" (Stayman and transfers still
  // apply), so only other suit bids — or doubled NT overcalls — are escapes.
  const conventionsStayOn =
    auctionOpeningBid === prevHighBid &&
    // 2♠ is the minor-suit transfer over 1NT (partner bids 3♣).
    ((prevHighBid === "1NT" && /^2[♣♦♥♠]$/.test(bid)) ||
      (prevHighBid === "2NT" && /^3[♣♦♥]$/.test(bid)));
  if (
    oppDoubledJustBefore &&
    prevHighBid?.endsWith("NT") &&
    bidderPartnerPreviousBid === prevHighBid &&
    /^[23][♠♥♦♣]$/.test(bid) &&
    !conventionsStayOn
  ) {
    const escSuitName = suitFromBid(bid) ?? "clubs";
    return isPartner
      ? `${bid} after the opponents' DOUBLE of your ${prevHighBid}: a natural ESCAPE (the conventional calls stay on, so this bid is natural). It shows a weak hand with a 5+ card ${escSuitName} suit, removing the double. Normally pass.`
      : `${bid} from opponent after the double of their partner's ${prevHighBid}: a natural escape — weak with 5+ ${escSuitName}.`;
  }

  // ── Blackwood / kings responses (recognizable from the previous high bid) ──
  if (prevHighBid === "4NT" && /^5[♣♦♥♠]$/.test(bid)) {
    const aceMap: Record<string, string> = {
      "5♣": "0 or 4 aces",
      "5♦": "1 ace",
      "5♥": "2 aces",
      "5♠": "3 aces",
    };
    return `Blackwood response to 4NT: ${aceMap[bid]}.`;
  }
  // Partner's 5NT with NO 4NT before it (the bidder did not just answer
  // aces at the 5-level) is the GRAND SLAM FORCE, not a king ask.
  if (
    prevHighBid === "5NT" &&
    bidderPartnerPreviousBid === "5NT" &&
    !!bidderPreviousBid &&
    isRealBid(bidderPreviousBid) &&
    !/^5[♣♦♥♠]$/.test(bidderPreviousBid) &&
    /^[67][♣♦♥♠]$/.test(bid)
  ) {
    return bid[0] === "7"
      ? `${bid}: answering the Grand Slam Force (5NT) — holds TWO of the top three trump honors (A/K/Q), so bids the grand slam.`
      : `${bid}: answering the Grand Slam Force (5NT) — FEWER than two of the top three trump honors (A/K/Q), so signs off in the small slam. Not a king count.`;
  }
  if (prevHighBid === "5NT" && /^6[♣♦♥♠]$/.test(bid)) {
    const kingMap: Record<string, string> = {
      "6♣": "0 or 4 kings",
      "6♦": "1 king",
      "6♥": "2 kings",
      "6♠": "3 kings",
    };
    return `Blackwood kings response to 5NT: ${kingMap[bid]}.`;
  }

  // ── Jacoby 2NT completion: the bidder's OWN 2NT (game-forcing raise of
  // partner's opened major) was answered by partner's shortness/range reply,
  // and this bid returns to the agreed major.  It is a SIGNOFF or slam
  // decision within an already-forced auction — never a generic competitive
  // "raise to game" (which could be a preempt) or a fresh limit/jump raise.
  if (
    bidderPreviousBid === "2NT" &&
    bidderPartnerFirstBid &&
    /^1[♥♠]$/.test(bidderPartnerFirstBid) &&
    /^[3-4][♥♠]$/.test(bid) &&
    bid.slice(1) === bidderPartnerFirstBid.slice(1)
  ) {
    const jacobyMajor =
      bidderPartnerFirstBid.slice(1) === "♥" ? "hearts" : "spades";
    const isGameSignoff = bid[0] === "4";
    return isPartner
      ? `${bid}: completing the Jacoby 2NT auction (your earlier 2NT was a game-forcing raise of ${jacobyMajor}) — ${isGameSignoff ? "a SIGNOFF at game, declining slam after partner's shortness/range reply" : "a slam try below game, describing more of the hand"}. Not a natural bid or a fresh raise; the game force was set by the 2NT.`
      : `${bid} from opponent: completing their Jacoby 2NT auction — ${isGameSignoff ? "a signoff at game" : "a slam try"} after their partner's shortness/range reply, not a fresh raise.`;
  }

  // ── Jacoby 2NT completion, OPENER's side: the bidder OPENED 1♥/1♠, partner
  // answered with a game-forcing Jacoby 2NT raise, and this bid returns to
  // (or stays in) the agreed major. Same "signoff or slam try" logic as
  // above, mirrored for the opener's perspective.
  if (
    !!bidderPreviousBid &&
    /^1[♥♠]$/.test(bidderPreviousBid) &&
    // the bidder OPENED the major and 2NT was partner's FIRST response
    bidderPreviousBid === auctionOpeningBid &&
    bidderPartnerFirstBid === "2NT" &&
    bidderPartnerPreviousBid === "2NT" &&
    /^[3-4][♥♠]$/.test(bid) &&
    bid.slice(1) === bidderPreviousBid.slice(1)
  ) {
    const jacobyMajorO =
      bidderPreviousBid.slice(1) === "♥" ? "hearts" : "spades";
    const isGameSignoffO = bid[0] === "4";
    return isPartner
      ? `${bid}: your rebid after partner's 2NT raise of your ${jacobyMajorO} (Jacoby, game-forcing — or Jordan, a limit raise, after their double) — ${isGameSignoffO ? "a MINIMUM: game and no more" : "below game: a slam try after Jacoby, a sign-off after Jordan"}.`
      : `${bid} from opponent: their rebid after their partner's 2NT raise (Jacoby or Jordan) — ${isGameSignoffO ? "a minimum at game" : "below game"}.`;
  }

  // ── Raises: bidding the suit the bidder's PARTNER already showed ───────────
  const partnerShownSuit =
    bidderPartnerPreviousBid && !bidderPartnerPreviousBid.endsWith("NT")
      ? bidderPartnerPreviousBid.slice(1)
      : undefined;
  // Opener's NEW suit below game after partner's uncontested single raise
  // of the opened major: a GAME TRY (help-suit), not a reverse/jump shift.
  if (
    /^[23][♣♦♥♠]$/.test(bid) &&
    !!bidderPreviousBid &&
    /^1[♥♠]$/.test(bidderPreviousBid) &&
    bidderPreviousBid === auctionOpeningBid &&
    bidderPartnerPreviousBid === `2${bidderPreviousBid[1]}` &&
    prevHighBid === bidderPartnerPreviousBid &&
    bid.slice(1) !== bidderPreviousBid.slice(1)
  ) {
    const major = suitFromBid(bidderPreviousBid) ?? "hearts";
    return isPartner
      ? `${bid}: a GAME TRY after your raise of ${major} — about 16-18, asking for help in ${suitFromBid(bid) ?? "clubs"}. Bid game with a maximum raise (or help there); sign off in 3${bidderPreviousBid[1]} with a minimum.`
      : `${bid} from opponent: a game try after their partner's raise — asking whether to bid game.`;
  }
  // Partner's FIRST suit also counts as "shown" — a jump back to it after
  // partner introduced a second suit is a (delayed) RAISE, not a new suit.
  // An ARTIFICIAL first call never showed its strain, so a later bid there
  // is natural, not a preference: Cappelletti 2♣/2♦ over the opponents' 1NT,
  // or Stayman / a transfer over the bidder's own 1NT/2NT.
  const partnerFirstArtificial =
    !!bidderPartnerFirstBid &&
    ((auctionOpeningBid === "1NT" &&
      bidderFirst !== "1NT" &&
      bidderPartnerFirstBid !== "1NT" &&
      /^2[♣♦]$/.test(bidderPartnerFirstBid)) ||
      (bidderFirst === "1NT" && /^2[♣♦♥♠]$/.test(bidderPartnerFirstBid)) ||
      (bidderFirst === "2NT" && /^3[♣♦♥]$/.test(bidderPartnerFirstBid)));
  const partnerFirstSuit =
    bidderPartnerFirstBid &&
    /^[1-7][♠♥♦♣]$/.test(bidderPartnerFirstBid) &&
    !partnerFirstArtificial
      ? bidderPartnerFirstBid.slice(1)
      : undefined;
  if (
    /^[2-5][♠♥♦♣]$/.test(bid) &&
    ((partnerShownSuit && bid.slice(1) === partnerShownSuit) ||
      (partnerFirstSuit && bid.slice(1) === partnerFirstSuit))
  ) {
    // The partner bid this raise actually supports (latest match wins).
    const matchedPartnerSuitBid =
      partnerShownSuit && bid.slice(1) === partnerShownSuit
        ? bidderPartnerPreviousBid!
        : bidderPartnerFirstBid!;
    // Five of the major the bidder opened, after partner's uncontested
    // raise: a SLAM TRY ("bid six with good trumps"), not a game bid.
    if (
      /^5[♥♠]$/.test(bid) &&
      !!bidderPreviousBid &&
      /^1[♥♠]$/.test(bidderPreviousBid) &&
      bidderPreviousBid === auctionOpeningBid &&
      bidderPreviousBid.slice(1) === partnerShownSuit &&
      prevHighBid === bidderPartnerPreviousBid
    ) {
      return isPartner
        ? `${bid}: a SLAM TRY after your raise — skipping game asks you to bid six with good trumps (or a maximum raise) and pass with poor ones. Not a sign-off at game.`
        : `${bid} from opponent: a slam try after their partner's raise — asking for six with good trumps.`;
    }
    // The bidder had shown this suit THEMSELVES and partner raised it — the
    // re-raise is a GAME TRY by the suit-shower (16-18), not a limited raise.
    // (Also the OPENER's first suit after partner's preference back to it,
    // e.g. 1♦–1♥–1♠–2♦–3♦.)
    const bidderShowedSuit = (b: string | undefined) =>
      !!b && /^[1-7][♠♥♦♣]$/.test(b) && b.slice(1) === partnerShownSuit;
    if (
      partnerShownSuit &&
      (bidderShowedSuit(bidderPreviousBid) ||
        (bidderShowedSuit(bidderFirst) && bidderFirst === auctionOpeningBid)) &&
      parseInt(bid[0]) < (["♣", "♦"].includes(partnerShownSuit) ? 5 : 4)
    ) {
      // If the last bid before this one was the partnership's own raise, it is
      // USUALLY a true GAME TRY; if the opponents have intervened with a bid
      // in another suit, the cheapest re-raise is COMPETITIVE instead.  Note:
      // an opponent's DOUBLE further back in the auction (e.g. a takeout
      // double of the opening, before partner's raise) is a form of
      // interference too, but it doesn't register as a "different suit" here
      // and this function has no view of the full auction timeline to detect
      // it — so the story hedges rather than asserting game-try with
      // certainty.
      const uncontestedTry =
        !!prevHighBid &&
        !prevHighBid.endsWith("NT") &&
        prevHighBid.slice(1) === partnerShownSuit;
      // The RESPONDER re-raising their own suit after opener's raise:
      // invitational (opener's raise showed a minimum).
      if (
        uncontestedTry &&
        bidderFirst !== auctionOpeningBid &&
        bidderPartnerFirstBid === auctionOpeningBid
      ) {
        return isPartner
          ? `${bid}: the RESPONDER re-raising their own suit after your raise — INVITATIONAL (about 10-12), asking you to bid game with a maximum and pass with a minimum.`
          : `${bid} from opponent: the responder's invitational re-raise of their own suit after their partner's raise.`;
      }
      if (uncontestedTry) {
        // An OVERCALLER's re-raise try shows ~14-15 (a maximum overcall);
        // an opener's shows 16-18.  The bidder's side overcalled if neither
        // hand made the auction's opening bid.
        const sideOvercalledGT =
          !!auctionOpeningBid &&
          bidderPreviousBid !== auctionOpeningBid &&
          bidderFirst !== auctionOpeningBid &&
          bidderPartnerFirstBid !== auctionOpeningBid;
        const gtRange = sideOvercalledGT ? "14-15" : "16-18";
        return isPartner
          ? `${bid}: after partner raised the suit the bidder had shown, this re-raise is USUALLY a GAME TRY — about ${gtRange} support points${sideOvercalledGT ? " (a maximum overcall)" : ""}, asking partner to bid game with a maximum raise and pass with a minimum. (If an opponent doubled earlier in the auction, this re-raise is COMPETITIVE instead, promising no extra strength.)`
          : `${bid} from opponent: usually a game-try re-raise of their own suit after their partner's raise — about ${gtRange} support points (competitive instead if an opponent doubled earlier in the auction).`;
      }
      return isPartner
        ? `${bid}: re-bidding the suit partner raised, over the opponents' interference — COMPETITIVE, fighting for the partscore, not a promise of extra strength.`
        : `${bid} from opponent: a competitive re-bid of the raised suit over the interference — no extra strength promised.`;
    }
    const lvl = parseInt(bid[0]);
    // measured over the auction so far: 3♥ over their 2♦ is no jump
    const jumped = cheapestBidAbove(prevHighBid, bid.slice(1)) !== bid;
    const raiseIsMinor = bid.slice(1) === "♣" || bid.slice(1) === "♦";
    const raiseAtGame = lvl >= (raiseIsMinor ? 5 : 4);
    const who = isPartner ? "Partner" : "The opponent";
    // The Stayman asker raising the NT bidder's major answer to the 3-level
    // (1NT–2♣–2♥–3♥): INVITATIONAL, not a 6-9 single raise.
    if (
      bidderPartnerFirstBid === "1NT" &&
      bidderPreviousBid === "2♣" &&
      bidderFirst === "2♣" &&
      /^2[♥♠]$/.test(bidderPartnerPreviousBid ?? "") &&
      bid === `3${bidderPartnerPreviousBid![1]}`
    ) {
      return isPartner
        ? `${bid}: raising your Stayman answer — a 4-card fit with INVITATIONAL values (about 8-9 pts). Bid game with a maximum; pass with a minimum.`
        : `${bid} from opponent: an invitational raise of their partner's Stayman answer — 4-card fit, about 8-9 pts.`;
    }
    // A 1NT OPENER raising responder's natural suit bid (systems off over
    // interference): support + a maximum — competitive/invitational, NOT the
    // near-game-forcing 2-over-1 story (responder may be very weak).
    if (
      bidderPreviousBid === "1NT" &&
      auctionOpeningBid === "1NT" &&
      /^2[♠♥♦♣]$/.test(bidderPartnerPreviousBid!) &&
      !jumped &&
      !raiseAtGame
    ) {
      return isPartner
        ? `${bid}: the 1NT opener raising the natural suit you bid over the interference — good support (usually 4 cards) with a maximum. Competitive/invitational, NOT forcing: your suit bid could have been very weak, so pass with nothing extra.`
        : `${bid} from opponent: the 1NT opener raising their partner's natural suit bid (systems were off over the interference) — 4-card support, maximum NT opening. Not forcing.`;
    }
    // A 1NT OVERCALLER raising partner's later suit: competitive support —
    // the strength was shown by the 1NT itself, so this is not the "top of a
    // 6-10 NT response" story.
    if (
      bidderPreviousBid === "1NT" &&
      bidderFirst === "1NT" &&
      bidderFirst !== auctionOpeningBid &&
      bidderPartnerFirstBid !== auctionOpeningBid &&
      !jumped &&
      !raiseAtGame
    ) {
      return isPartner
        ? `${bid}: the 1NT bidder raising your ${matchedPartnerSuitBid} — support (usually 3-4 cards). Their strength was already shown by the 1NT; this raise is COMPETITIVE, not a new invitation.`
        : `${bid} from opponent: the 1NT bidder raising their partner's ${matchedPartnerSuitBid} — competitive support; the strength was shown by the 1NT.`;
    }
    // The OPENER raising responder's 1-LEVEL suit (also after the opener's
    // own second suit): 4-card support with a minimum-range opener (about
    // 12-15 support points) — NOT the responder's limited 6-9 single raise.
    // A raise to the 3-level skips the 2-level raise: invitational 16-18,
    // even when interference made it the cheapest bid in the suit (8 trumps
    // do not justify a free 3-level raise with a minimum).
    const openerRaisesOneLevel =
      !!bidderFirst &&
      bidderFirst === auctionOpeningBid &&
      /^1[♠♥♦♣]$/.test(bidderFirst) &&
      /^1[♠♥♦♣]$/.test(bidderPartnerPreviousBid ?? "") &&
      matchedPartnerSuitBid === bidderPartnerPreviousBid &&
      !raiseAtGame;
    if (openerRaisesOneLevel && lvl === 3) {
      return isPartner
        ? `${bid}: the OPENER's JUMP raise of your 1-level response — 4-card support with 16-18 support points, INVITATIONAL. Bid game with about 9+ HCP; pass with a minimum.`
        : `${bid} from opponent: the opener's jump raise of their partner's response — 4-card support, 16-18 support points, invitational.`;
    }
    if (openerRaisesOneLevel && !jumped) {
      return isPartner
        ? `${bid}: the OPENER raising your 1-level response — usually 4-card support with a minimum opener (about 12-15 support points). Not forcing; invite with ~11+, bid game with ~13+.`
        : `${bid} from opponent: the opener raising their partner's response — 4-card support, minimum opener (about 12-15).`;
    }
    // Responder returning to partner's FIRST suit after partner showed a
    // SECOND suit is a simple PREFERENCE — picking the better of partner's
    // two suits, often with only 2-3 cards. Not a constructive raise.
    if (
      !jumped &&
      !raiseAtGame &&
      partnerShownSuit &&
      bid.slice(1) !== partnerShownSuit &&
      partnerFirstSuit &&
      bid.slice(1) === partnerFirstSuit &&
      bidderPreviousBid &&
      /^[1-7][♠♥♦♣]$/.test(bidderPreviousBid) &&
      bidderPreviousBid.slice(1) !== bid.slice(1)
    ) {
      if (partnerJumpShifted)
        return isPartner
          ? `${bid}: a PREFERENCE back to your FIRST suit after your JUMP SHIFT — 2-3+ card support. Your jump shift forced to game, so this is still FORCING (no extra strength promised).`
          : `${bid} from opponent: a preference after their partner's jump shift — still game-forcing.`;
      if (bidderMadeTwoOverOne)
        return twoOverOnePreference(bid, isPartner, bidderPartnerPreviousBid);
      return isPartner
        ? `${bid}: a simple PREFERENCE back to your FIRST suit after you showed two suits — just picking the better of your suits, often with only 2-3 card support. About 6-10 pts; NOT a constructive raise, not forcing.`
        : `${bid} from opponent: a preference back to their partner's first suit after two suits were shown — 2-3 card support is enough, about 6-10 pts, not forcing.`;
    }
    // The same preference at the 3-level, pushed up by partner's second
    // suit (e.g. a reverse) — still the cheapest bid: a minimum, not a
    // 10-12 jump raise.
    if (
      !jumped &&
      !raiseAtGame &&
      lvl >= 3 &&
      partnerShownSuit &&
      bid.slice(1) !== partnerShownSuit &&
      bid.slice(1) === partnerFirstSuit &&
      !!prevHighBid &&
      prevHighBid === bidderPartnerPreviousBid
    ) {
      if (partnerJumpShifted)
        return isPartner
          ? `${bid}: a PREFERENCE back to your FIRST suit after your JUMP SHIFT — still FORCING to game (no extra strength promised).`
          : `${bid} from opponent: a preference after their partner's jump shift — still game-forcing.`;
      if (bidderMadeTwoOverOne)
        return twoOverOnePreference(bid, isPartner, bidderPartnerPreviousBid);
      return isPartner
        ? `${bid}: a simple PREFERENCE back to your FIRST suit at the cheapest level — a minimum, often with only 2-3 card support. The level was forced by your second suit; NOT a jump raise.`
        : `${bid} from opponent: a preference back to their partner's first suit at the cheapest level — a minimum, not a jump raise.`;
    }
    // Responder raising opener's REBID minor to the 3-level (1♣–1♠–2♣–3♣):
    // INVITATIONAL 10-12 — with less they would pass the 2-level rebid.
    if (
      !jumped &&
      lvl === 3 &&
      !!bidderPartnerFirstBid &&
      /^1[♣♦]$/.test(bidderPartnerFirstBid) &&
      bidderPartnerFirstBid === auctionOpeningBid &&
      bidderPartnerPreviousBid === `2${bidderPartnerFirstBid[1]}` &&
      bid === `3${bidderPartnerFirstBid[1]}` &&
      prevHighBid === bidderPartnerPreviousBid &&
      /^[12][♠♥♦♣]$/.test(bidderFirst ?? "") &&
      bidderFirst?.slice(1) !== bidderPartnerFirstBid.slice(1) &&
      bidderPreviousBid === bidderFirst
    ) {
      return isPartner
        ? `${bid}: raising your REBID ${suitFromBid(bid) ?? "clubs"} to the 3-level — INVITATIONAL, about 10-12 pts with a fit. Bid 3NT or game with extras; pass with a minimum.`
        : `${bid} from opponent: the responder's invitational raise of their partner's rebid minor — about 10-12 pts with a fit.`;
    }
    // Responder raising opener's lower SECOND suit to the 3-level (e.g.
    // 1♦–1♥–2♣–3♣): invitational 10-12 — with less they would give a
    // preference or pass.
    if (
      !jumped &&
      !raiseAtGame &&
      lvl === 3 &&
      partnerShownSuit &&
      bid.slice(1) === partnerShownSuit &&
      partnerFirstSuit &&
      partnerFirstSuit !== partnerShownSuit &&
      SUIT_RANK[partnerShownSuit] < SUIT_RANK[partnerFirstSuit] &&
      bidderPartnerFirstBid === auctionOpeningBid &&
      /^1[♠♥♦♣]$/.test(bidderPartnerFirstBid ?? "") &&
      /^1[♠♥♦♣]$/.test(bidderPreviousBid ?? "")
    ) {
      // (over their bid the 3-level may be just competitive)
      if (prevHighBid !== bidderPartnerPreviousBid)
        return isPartner
          ? `${bid}: raising your SECOND suit over their interference — 4+ card support, about 6-12 pts (competitive or invitational; the level was forced).`
          : `${bid} from opponent: raising their partner's second suit over interference — competitive or invitational.`;
      return isPartner
        ? `${bid}: raising your SECOND suit to the 3-level — INVITATIONAL, about 10-12 pts with 4+ card support. Bid game with extras, pass with a minimum.`
        : `${bid} from opponent: raising their partner's second suit — invitational, about 10-12 pts.`;
    }
    // The OPENER raising responder's 2-over-1 (10+) is a constructive raise
    // in a near-game-forcing auction — not the limited 6-9 single raise.
    if (
      bidderPreviousBid &&
      auctionOpeningBid === bidderPreviousBid &&
      !auctionOpeningBid.endsWith("NT") &&
      /^2[♠♥♦♣]$/.test(bidderPartnerPreviousBid!) &&
      !jumped &&
      !raiseAtGame
    ) {
      return isPartner
        ? `${bid}: the OPENER raising your two-over-one response — support (4+, or 3 cards when your bid promised a 5-card suit in competition) in an auction your 10+ points made near-game-forcing. Constructive: pick the best game (3NT, a major, or the minor) next.`
        : `${bid} from opponent: the opener raising their partner's two-over-one response — 3-4+ card support, game-bound auction.`;
    }
    // The raiser's previous call was a (negative/takeout) DOUBLE and they now
    // raise the suit partner answered with: INVITATIONAL — real extras beyond
    // the 6+ points the double itself promised.  NOTE: do not gate on
    // `!jumped` — partner's advance was forced (0+ points, often at the
    // cheapest level), so a "big jump" in level terms is still just an
    // ordinary invitational raise here, not a preemptive jump raise.
    if (
      bidderPreviousBid === "Double" &&
      !raiseAtGame &&
      bidderFirst === "2♣" &&
      auctionOpeningBid === "2♣"
    ) {
      return isPartner
        ? `${bid}: the 2♣ OPENER raising your answer to their double — agreeing ${bid.slice(1)} in a game-forcing auction (the 2♣ opening forced to game). Not passable below game.`
        : `${bid} from opponent: the 2♣ opener raising their partner's answer — game-forcing.`;
    }
    if (bidderPreviousBid === "Double" && !raiseAtGame) {
      // The double hit a 1NT opening → it was PENALTY; raising partner's
      // scramble afterwards shows a strong doubling hand with a real fit.
      if (auctionOpeningBid?.endsWith("NT")) {
        return isPartner
          ? `${bid}: raising your escape suit after doubling the opponents' NT — a strong doubling hand (16+) with a good fit for your suit, inviting. You showed a bust, so pass with nothing extra.`
          : `${bid} from opponent: raising their partner's escape suit after the penalty double — strong hand with a fit.`;
      }
      // A TAKEOUT double (partner did not open; a suit was opened): raising
      // the advance shows extra values; a jump raise is a strong invitation.
      if (
        !!auctionOpeningBid &&
        /^[1-7][♠♥♦♣]$/.test(auctionOpeningBid) &&
        bidderFirstBid !== auctionOpeningBid &&
        bidderPartnerFirstBid !== undefined &&
        bidderPartnerFirstBid !== auctionOpeningBid
      ) {
        return isPartner
          ? `${bid}: the takeout DOUBLER raising your advance — ${jumped ? "a JUMP raise: a strong hand (about 19-21), INVITATIONAL to game" : "extra values (about 16-18) with 4-card support, inviting game"}. Your advance was forced, so pass with a bare minimum.`
          : `${bid} from opponent: the takeout doubler raising their partner's advance — extra values${jumped ? " (jump raise: strong, invitational)" : ""}.`;
      }
      // The exact point threshold differs by double type — a negative
      // double's own invite fires around 13+ support points, a takeout
      // double's around 19+ (it can also make the promised NT rebid
      // instead) — so describe the shape without pinning one range.
      return isPartner
        ? `${bid}: raising the suit partner answered your double with — INVITATIONAL, showing real extras beyond what the double alone promised. Bid game with a sound hand, pass with a bare minimum.`
        : `${bid} from opponent: raising the suit their partner answered the double with — invitational, more extras than the double alone promised.`;
    }
    // RESPONDER's single raise directly over a takeout DOUBLE of partner's
    // opening: competitive and often lighter than a normal raise (strong
    // hands redouble or bid Jordan 2NT), so it covers the weak end too.
    if (
      oppDoubledJustBefore &&
      !jumped &&
      !raiseAtGame &&
      bidderPreviousBid === undefined &&
      !!bidderPartnerFirstBid &&
      /^1[♠♥♦♣]$/.test(bidderPartnerFirstBid) &&
      bidderPartnerFirstBid === auctionOpeningBid &&
      matchedPartnerSuitBid === bidderPartnerFirstBid
    ) {
      return isPartner
        ? `${bid}: a RAISE of your ${bidderPartnerFirstBid} over the opponents' takeout double — 3+ card support with a weak-to-moderate hand (about 0-9 support points), competing to take away their bidding room. With 10+ they would redouble or bid Jordan 2NT. Not invitational.`
        : `${bid} from opponent: a competitive raise of their partner's ${bidderPartnerFirstBid} over the double — 3+ support, about 0-9 support points.`;
    }
    // A raiser who already LIMITED their hand with a natural NT RESPONSE is
    // showing the TOP of that range, not the generic 6-9 single raise. This
    // must NOT fire when the earlier "1NT"/"2NT" was instead a strong
    // OVERCALL (15-18) or the auction's own opening 1NT/2NT (15-17 / 20-21) —
    // those show a completely different range than a 6-12 NT response.
    const raiserLimitedWithNT =
      (bidderPreviousBid === "1NT" || bidderPreviousBid === "2NT") &&
      auctionOpeningBid !== undefined &&
      !auctionOpeningBid.endsWith("NT") &&
      bidderPreviousBid !== auctionOpeningBid &&
      // a RESPONSE: partner opened (not a direct 1NT overcall)
      bidderPartnerFirstBid === auctionOpeningBid;
    // The OPENER raising partner's suit at a later turn: it agrees the
    // suit; the strength was shown by opener's earlier bids.
    if (
      !raiseAtGame &&
      !!bidderFirstBid &&
      bidderFirstBid === auctionOpeningBid &&
      bidderPreviousBid !== bidderFirstBid
    ) {
      return isPartner
        ? `${bid}: the OPENER raising your ${matchedPartnerSuitBid} — 4-card support (or 3 with a ruffing value); strength as opener's earlier bids showed. It agrees the suit.`
        : `${bid} from opponent: the opener raising their partner's ${matchedPartnerSuitBid} — agreeing the suit.`;
    }
    // The OPENER raising partner's JUMP-SHIFT response (17+, game-forcing):
    // agreement only — a minimum opener may raise, slam is in the air.
    if (
      !raiseAtGame &&
      !!bidderFirst &&
      bidderFirst === auctionOpeningBid &&
      bidderPreviousBid === bidderFirst &&
      matchedPartnerSuitBid === bidderPartnerFirstBid &&
      prevHighBid === matchedPartnerSuitBid &&
      cheapestBidAbove(auctionOpeningBid, matchedPartnerSuitBid.slice(1)) !==
        matchedPartnerSuitBid
    ) {
      return isPartner
        ? `${bid}: the OPENER raising your JUMP SHIFT — agreeing ${matchedPartnerSuitBid.slice(1)} as trumps in a game-forcing auction. No extra strength promised (a minimum is possible); you are captain for slam.`
        : `${bid} from opponent: the opener raising their partner's jump shift — agreeing the suit in a game-forcing auction.`;
    }
    const partnerOvercalled =
      bidderPartnerFirstBid !== undefined &&
      bidderPartnerFirstBid !== auctionOpeningBid;
    const jumpText = partnerOvercalled
      ? `a PREEMPTIVE jump raise of an overcall${oppDoubledJustBefore ? " (over their negative double)" : ""} — weak with 4+ trumps (a cuebid shows a real raise)`
      : oppDoubledJustBefore
        ? "a PREEMPTIVE jump raise over the takeout double — weak with 4+ trumps (Jordan 2NT or a redouble would show values)"
        : "a LIMIT raise — 10-12 support points with 4+ trumps, invitational (also after an overcall)";
    const ntTopText = `support for the suit at the TOP of the range their earlier ${bidderPreviousBid} response showed${bidderPreviousBid === "1NT" ? " (about 9-10 of its 6-10)" : ""} — invitational`;
    return `${bid}: a RAISE of ${isPartner ? "your" : "their partner's"} ${matchedPartnerSuitBid} — ${raiseAtGame ? "to GAME: to play, based on fit and playing strength (could be strong, or extending a preempt in competition)" : jumped ? jumpText : raiserLimitedWithNT ? ntTopText : "support for the suit with a limited hand (single raise ≈ 6-9 support points; raising an overcall in competition can be 0-9 with 4 trumps)"}. ${who} is showing a fit, not a new suit.`;
  }

  // ── The TAKEOUT DOUBLER's next call (their previous call was a double of
  // a suit opening and partner has since advanced): a doubler rebid, never
  // an advance of an overcall.
  if (
    bidderPreviousBid === "Double" &&
    !!auctionOpeningBid &&
    /^[1-7][♠♥♦♣]$/.test(auctionOpeningBid) &&
    // the bidder did not open (an opener's later double is not takeout)
    bidderFirstBid !== auctionOpeningBid &&
    bidderPartnerFirstBid !== undefined &&
    bidderPartnerFirstBid !== auctionOpeningBid &&
    // partner's advance was natural (not a cue-bid of the opener's suit)
    bidderPartnerPreviousBid?.slice(1) !== auctionOpeningBid.slice(1) &&
    /^[1-7]([♠♥♦♣]|NT)$/.test(bid)
  ) {
    const oppSuitsD = [auctionOpeningBid.slice(1)];
    if (
      prevHighBid &&
      /^[1-7][♠♥♦♣]$/.test(prevHighBid) &&
      prevHighBid !== bidderPartnerPreviousBid
    )
      oppSuitsD.push(prevHighBid.slice(1));
    if (bid.endsWith("NT") && bidderPartnerPreviousBid?.endsWith("NT")) {
      return isPartner
        ? `${bid}: the takeout DOUBLER raising your notrump advance — an INVITATION with extra values. Bid game at the top of your range.`
        : `${bid} from opponent: the takeout doubler raising their partner's notrump — invitational.`;
    }
    if (bid.endsWith("NT")) {
      if (/^[12]NT$/.test(bid)) {
        return isPartner
          ? `${bid}: the takeout DOUBLER bidding notrump — too strong for a 1NT overcall: balanced, about 19-21 (15-18 after a balancing double), with the opponents' suit stopped.`
          : `${bid} from opponent: the takeout doubler's notrump rebid — balanced, about 19-21 (15-18 after a balancing double).`;
      }
    } else if (oppSuitsD.includes(bid.slice(1))) {
      return isPartner
        ? `${bid}: the takeout DOUBLER cue-bidding the opponents' suit — a very STRONG hand, FORCING. Not natural; keep describing your hand.`
        : `${bid} from opponent: the takeout doubler's cue-bid — strong and forcing, not natural.`;
    } else if (bid.slice(1) !== bidderPartnerPreviousBid?.slice(1)) {
      return isPartner
        ? `${bid}: the takeout DOUBLER bidding a new suit — too strong to overcall directly: about 17+ pts with a good 5+ ${suitFromBid(bid) ?? "clubs"}.`
        : `${bid} from opponent: the takeout doubler's new suit — about 17+ pts with a good 5+ card suit.`;
    }
  }

  // ── Overcalls: a 1-level suit bid AFTER someone else already bid is an
  //    overcall (8-15ish), not an opening ─────────────────────────────────────
  const prevIsRealBid =
    !!prevHighBid &&
    prevHighBid !== "Pass" &&
    prevHighBid !== "Double" &&
    prevHighBid !== "Redouble";
  const bidderIsFirstAction =
    !bidderPreviousBid ||
    bidderPreviousBid === "Pass" ||
    bidderPreviousBid === "Double" ||
    bidderPreviousBid === "Redouble";
  // The bidder's PARTNER is known to have been silent (so the side has shown
  // nothing — a first bid over the opponents is an OVERCALL, not a response).
  const partnerKnownSilent = bidderPartnerPreviousBid === "none";
  // Partner is known to have made a real bid → the bidder is RESPONDING.
  const partnerKnownBid =
    !!bidderPartnerPreviousBid &&
    bidderPartnerPreviousBid !== "none" &&
    bidderPartnerPreviousBid !== "Pass" &&
    bidderPartnerPreviousBid !== "Double" &&
    bidderPartnerPreviousBid !== "Redouble";

  // ── Advances of partner's takeout DOUBLE ────────────────────────────────────
  if (
    prevIsRealBid &&
    bidderIsFirstAction &&
    bidderPartnerPreviousBid === "Double"
  ) {
    if (/^[1-5][♠♥♦♣]$/.test(bid)) {
      // Partner doubled the opponents' NT: penalty — a suit bid pulls it,
      // showing a bust with a long suit, never a forced takeout advance.
      if (prevHighBid.endsWith("NT")) {
        return isPartner
          ? `${bid}: pulling your PENALTY double of ${prevHighBid} — a BUST (about 0-5) with a long ${bid.slice(1)} suit, scrambling to safety. With any real values they would have passed for penalties. Do not raise.`
          : `${bid} from opponent: pulling their partner's penalty double of ${prevHighBid} — a bust with a long suit, not a constructive bid.`;
      }
      // Partner doubled a HIGH bid (4-level+): that double was OPTIONAL, so a
      // suit bid here is a PULL — offense over defense, not a forced advance.
      if (parseInt(prevHighBid[0]) >= 4) {
        return isPartner
          ? `${bid}: PULLING your double of ${prevHighBid} — a long suit with shortness in their suit, choosing offense over defense. Not forced: a pass would have converted your double to penalty.`
          : `${bid} from opponent: pulling their partner's double of ${prevHighBid} to a long suit — no defensive interest.`;
      }
      const minIdxD = BID_ORDER.findIndex(
        (b, i) =>
          i > BID_ORDER.indexOf(prevHighBid) && b.endsWith(bid.slice(1)),
      );
      const jumpedD = minIdxD >= 0 && BID_ORDER[minIdxD] !== bid;
      return jumpedD
        ? isPartner
          ? `${bid} JUMP advance of your takeout double: invitational — about 9-12 pts with a decent 4+ card suit.`
          : `${bid} from opponent: jump advance of their partner's takeout double — about 9-12 pts.`
        : isPartner
          ? `${bid} advance of your takeout double: their best unbid suit at the cheapest level. This bid is FORCED — it can be made on 0+ pts, so do not raise without extras.`
          : `${bid} from opponent: forced advance of their partner's takeout double — best suit, can be very weak (0+ pts).`;
    }
    if (/^[1-3]NT$/.test(bid)) {
      const ntRangeD =
        bid === "1NT" ? "6-10 pts" : bid === "2NT" ? "11-12 pts" : "13+ pts";
      return isPartner
        ? `${bid} advance of your takeout double: natural — ${ntRangeD} with at least one stopper in their suit (an NT advance is NOT forced, so it promises real values).`
        : `${bid} from opponent advancing the double: natural, ${ntRangeD} with a stopper.`;
    }
  }

  // ── Responses: bidder's first action when PARTNER already bid ──────────────
  if (prevIsRealBid && bidderIsFirstAction && partnerKnownBid) {
    const partnerBidIsNT = bidderPartnerPreviousBid.endsWith("NT");
    // Partner's bid was a CUEBID of the opening suit (Michaels): 2NT asks for
    // the minor, raises of the shown major are preference.
    const partnerCuebidMichaels =
      !partnerBidIsNT &&
      auctionOpeningBid !== undefined &&
      !auctionOpeningBid.endsWith("NT") &&
      bidderPartnerPreviousBid !== auctionOpeningBid &&
      bidderPartnerPreviousBid.slice(1) === auctionOpeningBid.slice(1);
    // 2NT over partner's WEAK TWO opening: the forcing feature-ask inquiry
    if (
      bid === "2NT" &&
      bidderPartnerPreviousBid === auctionOpeningBid &&
      ["2♦", "2♥", "2♠"].includes(bidderPartnerPreviousBid)
    ) {
      return isPartner
        ? "2NT over your weak two: ARTIFICIAL forcing inquiry (feature ask) — game interest (about 13+ pts), asking you to show an outside ace/king (or rebid the suit with a minimum). If an opponent doubled in between, it is Jordan-style instead: 10-12 pts with a fit."
        : "2NT from opponent over their partner's weak two: artificial forcing inquiry (about 13+ pts; 10-12 pts Jordan-style if doubled).";
    }
    if (partnerCuebidMichaels && /^[2-4][♠♥♦♣]$/.test(bid)) {
      const michaelsGameJump =
        (bid[1] === "♥" || bid[1] === "♠") && bid[0] === "4";
      if (michaelsGameJump) {
        return isPartner
          ? `${bid} after your Michaels cuebid: TO PLAY — a jump to game in one of your suits. It can be values-based (about 11+ support points with 4+ trumps) or purely preemptive with a big fit; either way it is not forcing and you should pass.`
          : `${bid} from opponent after their partner's Michaels cuebid: to play — a game jump in a shown suit, values-based or preemptive with a big fit.`;
      }
      // Over a 3-level Michaels cue of a weak-two MAJOR, the minor is
      // unknown: 4♣ is pass-or-correct to partner's minor.
      if (bid === "4♣" && /^3[♥♠]$/.test(bidderPartnerPreviousBid)) {
        return isPartner
          ? "4♣ after your Michaels cuebid of their weak two: PASS-OR-CORRECT — pass with clubs, correct to 4♦ with diamonds. Asks for your minor; promises no extra strength."
          : "4♣ from opponent after their partner's Michaels cuebid: pass-or-correct to their partner's minor.";
      }
      return isPartner
        ? `${bid} after your Michaels cuebid: PREFERENCE for one of the two suits you showed — promises no strength (jumps below game are preemptive; only a cuebid suggests slam-going strength).`
        : `${bid} from opponent after their partner's Michaels cuebid: simple preference for one of the shown suits — can be very weak (0+ pts).`;
    }
    if (partnerCuebidMichaels && bid === "2NT") {
      return isPartner
        ? "2NT after your Michaels cuebid: ARTIFICIAL — asks you to name your minor (3♣/3♦). Promises no particular strength."
        : "2NT from opponent after their partner's Michaels cuebid: artificial — asking for the minor, no strength promised.";
    }
    if (partnerBidIsNT) {
      // Uncontested responses to partner's NT are conventions — handled by
      // the cases below (Stayman, transfers).  Over interference, systems are
      // off and suit bids are natural weak escapes.
      const uncontested = prevHighBid === bidderPartnerPreviousBid;
      // Unusual 2NT by partner (their 2NT was NOT the opening): 3♣/3♦ is a
      // forced preference, promising nothing.
      // Over a minor opening Unusual 2NT shows the other minor + hearts.
      const unusualShowsHearts =
        auctionOpeningBid === "1♣" || auctionOpeningBid === "1♦";
      if (
        bidderPartnerPreviousBid === "2NT" &&
        auctionOpeningBid !== undefined &&
        auctionOpeningBid !== "2NT" &&
        (bid === "3♣" || bid === "3♦" || (bid === "3♥" && unusualShowsHearts))
      ) {
        return isPartner
          ? `${bid}: a forced PREFERENCE between the two suits your Unusual 2NT showed — says nothing about strength (can be 0 points).`
          : `${bid} from opponent: forced preference for one of the two suits shown by their partner's Unusual 2NT — no strength implied.`;
      }
      // Over a 2NT opening, transfers live at the 3-level (3♣ Stayman, 3♦→♥,
      // 3♥→♠), so a 3-level suit bid is conventional, NOT a natural slam try.
      if (uncontested && bidderPartnerPreviousBid === "2NT") {
        if (bid === "3♣") {
          return isPartner
            ? "3♣ over your 2NT: STAYMAN — asks for a 4-card major (game-forcing values). Not natural clubs."
            : "3♣ from opponent over their partner's 2NT: Stayman, asking for a 4-card major.";
        }
        if (bid === "3♦") {
          return isPartner
            ? "3♦ over your 2NT: JACOBY TRANSFER to hearts — shows 5+ hearts. Partner bids 3♥; you then clarify strength. Not natural diamonds."
            : "3♦ from opponent over their partner's 2NT: Jacoby transfer to hearts (5+ hearts).";
        }
        if (bid === "3♥") {
          return isPartner
            ? "3♥ over your 2NT: JACOBY TRANSFER to spades — shows 5+ spades. Partner bids 3♠. Not natural hearts."
            : "3♥ from opponent over their partner's 2NT: Jacoby transfer to spades (5+ spades).";
        }
        // 3♠ has no standard transfer/Stayman meaning over 2NT — leave it to
        // the natural reading below.
      }
      if (uncontested && /^3[♠♥♦♣]$/.test(bid)) {
        return isPartner
          ? `${bid} over your NT: natural and FORCING — a 6+ card suit with slam interest (game-forcing). Raise with 3-card support, otherwise bid 3NT.`
          : `${bid} from opponent over their partner's NT: natural 6+ suit, forcing with slam interest.`;
      }
      if (uncontested && bid === "2NT") {
        if (partnerBalanced && bidderPartnerPreviousBid === "1NT") {
          return isPartner
            ? "2NT facing your BALANCING 1NT (11-14): natural INVITATION to 3NT — about 11-12 pts, no 4-card major worth showing. Pass with 11-12; bid 3NT with 13-14."
            : "2NT from opponent facing their partner's balancing 1NT: natural invitation, about 11-12 pts.";
        }
        return isPartner
          ? "2NT facing your 1NT: natural INVITATION to 3NT — about 8-9 pts, no 4-card major worth showing. (Facing a BALANCING 1NT of 11-14, the invite shows more: about 11-12.)"
          : "2NT from opponent facing their partner's NT: natural invitation, about 8-9 pts (11-12 facing a balancing 1NT).";
      }
      if (!uncontested && /^[23][♠♥♦♣]$/.test(bid)) {
        return isPartner
          ? `${bid} over interference with partner's ${bidderPartnerPreviousBid}: NATURAL escape — a 5+ card suit, usually weak (systems like Stayman/transfers are off in competition).`
          : `${bid} from opponent: natural 5+ card suit over the interference with their partner's ${bidderPartnerPreviousBid} — usually weak.`;
      }
      if (bid === "3NT") {
        const facingRange =
          bidderPartnerPreviousBid === "2NT" ? "4-11 pts" : "10-15 pts";
        return isPartner
          ? `3NT facing partner's ${bidderPartnerPreviousBid}: to play — enough combined strength for game (about ${facingRange} opposite that range).`
          : `3NT from opponent: to play, facing their partner's ${bidderPartnerPreviousBid} (about ${facingRange}).`;
      }
      // fall through to the convention cases in the switch below
    } else if (
      bidderPartnerPreviousBid === "2♣" &&
      auctionOpeningBid === "2♣"
    ) {
      // Responses to the strong artificial 2♣ opening
      if (bid === "2♦")
        return "2♦ response to the strong 2♣: artificial WAITING bid (0-7 pts, or no clear positive) — says nothing about diamonds.";
      if (bid === "2NT")
        return "2NT response to the strong 2♣: positive, balanced, 8+ HCP. Game-forcing.";
      if (/^[23][♠♥♦♣]$/.test(bid))
        return `${bid} response to the strong 2♣: a POSITIVE — natural 5+ card suit with 8+ pts. Game-forcing.`;
    }
    if (
      bid === "2NT" &&
      (bidderPartnerPreviousBid === "1♥" ||
        bidderPartnerPreviousBid === "1♠") &&
      auctionOpeningBid === bidderPartnerPreviousBid
    ) {
      return isPartner
        ? `2NT over your ${bidderPartnerPreviousBid} opening: with 4+ trump support it is JACOBY — a game-forcing raise (13+ pts; reply with shortness/side-suit/range). Without support it is a natural, balanced response of about 11-12 pts (invitational). Ask which applies from the rest of their bidding.`
        : `2NT from opponent over their partner's ${bidderPartnerPreviousBid}: Jacoby game-forcing raise (4+ trumps, 13+ pts) or a natural balanced 11-12 pts.`;
    }
    if (
      !partnerBidIsNT &&
      /^[1-3][♠♥♦♣]$/.test(bid) &&
      bid.slice(1) !== bidderPartnerPreviousBid.slice(1)
    ) {
      // CUEBID of the opponents' suit (the bid matches the last enemy bid's
      // suit, which is NOT partner's): the forcing raise in competition.
      if (
        prevHighBid &&
        !prevHighBid.endsWith("NT") &&
        /^[1-7][♠♥♦♣]$/.test(prevHighBid) &&
        bid.slice(1) === prevHighBid.slice(1)
      ) {
        return isPartner
          ? `${bid}: a CUEBID of the opponents' suit — the LIMIT-RAISE-OR-BETTER of your ${bidderPartnerPreviousBid} in competition (about 10+ support points — limit raise or better; a direct raise would have been weak/competitive). It says nothing about ${bid.slice(1)}.`
          : `${bid} from opponent: a cuebid of their opponents' suit — a limit-raise-or-better of their partner's ${bidderPartnerPreviousBid} (10+ support points), not natural.`;
      }
      const lvlR = bid[0];
      // The NEGATIVE DOUBLER cue-bidding the opponents' suit: extra values,
      // forcing.
      if (
        opponentSuits.includes(bid[1]) &&
        bidderPreviousBid === "Double" &&
        auctionOpeningBid === bidderPartnerFirstBid
      ) {
        return isPartner
          ? `${bid}: a CUE-BID of the opponents' suit after their negative double — artificial and FORCING: extra values (game interest), asking you to describe further (notrump with a stopper, or support).`
          : `${bid} from opponent: a cue-bid of their opponents' suit after a negative double — extra values, forcing.`;
      }
      // Answering partner's CUE-BID of the opponents' suit: natural,
      // describing the hand in a forcing auction.
      if (
        partnerCuedOpponents &&
        (bidderPreviousBid === "Double" ||
          auctionOpeningBid === bidderPartnerFirstBid)
      ) {
        return isPartner
          ? `${bid}: answering your CUE-BID of the opponents' suit — natural, showing ${bid.slice(1)} (usually 4+ cards). The cue-bid made the auction forcing, so this just describes the hand; keep bidding toward game.`
          : `${bid} from opponent: answering their partner's cue-bid — natural, in a forcing auction.`;
      }
      // Was the bidder's partner the OPENER, or an overcaller?  A new suit
      // facing an OVERCALL is an ADVANCE (constructive, non-forcing) — not the
      // forcing response structure.
      const partnerWasOpener =
        auctionOpeningBid === undefined ||
        auctionOpeningBid === bidderPartnerPreviousBid;
      // Is this the CHEAPEST available level for the suit?  Measure against
      // the LAST bid before it (prevHighBid — interference may have raised the
      // floor), not merely against partner's bid.  If not cheapest, it is a
      // JUMP.
      const jumpFloor = prevHighBid ?? bidderPartnerPreviousBid;
      const cheapestNewSuit = BID_ORDER.find(
        (b, i) => i > BID_ORDER.indexOf(jumpFloor) && b.endsWith(bid.slice(1)),
      );
      const isJumpShiftResp = !!cheapestNewSuit && cheapestNewSuit !== bid;
      if (!partnerWasOpener) {
        // The advancer bidding the OPENER's suit is a CUEBID — the
        // limit-raise-or-better of partner's overcall, never natural.
        if (
          auctionOpeningBid &&
          /^[1-7][♠♥♦♣]$/.test(auctionOpeningBid) &&
          bid.slice(1) === auctionOpeningBid.slice(1)
        ) {
          return isPartner
            ? `${bid}: a CUEBID of the opener's suit — the limit-raise-or-better of your overcall (about 10+ support points with a fit). It says nothing about ${bid.slice(1)}; a direct raise instead would have been merely competitive.`
            : `${bid} from opponent: a cuebid of the opening suit — a limit-raise-or-better of their partner's overcall (10+ support points), not natural.`;
        }
        return isPartner
          ? `${bid} ADVANCE of your overcall in a new suit: natural and constructive, NOT forcing — ${isJumpShiftResp ? "the JUMP shows a good suit with invitational values (about 9-12 pts)" : `a decent 5+ card suit with ${lvlR === "1" ? "about 6+" : "about 10+"} pts`} and no fit for your suit.`
          : `${bid} from opponent: a new-suit advance of their partner's overcall — natural, ${isJumpShiftResp ? "jump = invitational (9-12 pts)" : lvlR === "1" ? "6+ pts" : "10+ pts"}, non-forcing.`;
      }
      // An OPPONENT'S DOUBLE sat between partner's opening and this bid: the
      // classic jump-shift theory (economize space, force to game) does not
      // apply once RHO has already shown their hand via the double — a
      // REDOUBLE is the strength-showing call here instead. A new suit
      // (jumped or not) after the double is natural and competitive/
      // non-forcing, not a 17+ game force.
      if (oppDoubledJustBefore) {
        return isPartner
          ? `${bid} after the opponents' DOUBLE of your partner's ${bidderPartnerPreviousBid}: natural, competing to find a fit — NOT a jump-shift game force (redouble is the strength-showing call once RHO has doubled). About 6-9 pts with a decent 5+ card suit (with 10+ they would usually redouble first).`
          : `${bid} from opponent after the double of their partner's ${bidderPartnerPreviousBid}: natural new suit competing after the double (about 6-9 pts), not a forcing jump-shift.`;
      }
      // An opponent's 1NT OVERCALL sits between partner's opening and this
      // bid: a new suit here is natural and COMPETITIVE (about 6-9, not
      // forcing) — the 10+ new-suit response structure is off once RHO has
      // shown a strong balanced hand.
      if (
        prevHighBid === "1NT" &&
        bidderPartnerPreviousBid &&
        !bidderPartnerPreviousBid.endsWith("NT")
      ) {
        return isPartner
          ? `${bid} after the opponents' 1NT overcall of your partner's ${bidderPartnerPreviousBid}: a natural 5+ card suit, COMPETITIVE (about 6-9 pts) and not forcing — with 10+ they would double the 1NT for penalty instead.`
          : `${bid} from opponent after their partner's ${bidderPartnerPreviousBid} was overcalled with 1NT: natural 5+ card suit, competitive (about 6-9 pts), non-forcing.`;
      }
      if (isJumpShiftResp) {
        // A DOUBLE jump (two levels above the cheapest available call in the
        // suit) is a SPLINTER — a game-forcing raise of partner's opening
        // suit with shortness here — not a strong jump shift.
        const jumpSizeResp = cheapestNewSuit
          ? parseInt(bid[0]) - parseInt(cheapestNewSuit[0])
          : 0;
        if (
          jumpSizeResp >= 2 &&
          bidderPartnerPreviousBid &&
          /^1[♠♥♦♣]$/.test(bidderPartnerPreviousBid)
        ) {
          const agreedSuitSp = suitFromBid(bidderPartnerPreviousBid) ?? "clubs";
          return isPartner
            ? `${bid}: a SPLINTER — a DOUBLE jump agreeing your ${bidderPartnerPreviousBid} opening as trumps (4+ support, game-forcing) and showing a singleton or void in ${bid.slice(1)}. NOT a natural ${bid.slice(1)} suit; judge slam by how well your honors fit opposite the shortness.`
            : `${bid} from opponent: a splinter — a game-forcing raise of their partner's ${agreedSuitSp} with a singleton/void in ${bid.slice(1)}, not a natural suit.`;
        }
        return isPartner
          ? `${bid} JUMP SHIFT response to their partner's ${bidderPartnerPreviousBid}: a strong, game-forcing new suit — about 17+ pts with a good 5+ card suit. (A non-jump new suit would have been available cheaper.)`
          : `${bid} from opponent: jump-shift response — strong (17+ pts), game-forcing, good 5+ card suit.`;
      }
      return isPartner
        ? `${bid} RESPONSE to their partner's ${bidderPartnerPreviousBid}: a natural new suit (4+ cards) with ${lvlR === "1" ? "6+ pts (forcing one round)" : "about 10+ pts (new suit at the cheapest level above 1)"}. Not an opening or overcall.`
        : `${bid} from opponent: a natural new-suit response to their partner's ${bidderPartnerPreviousBid} — 4+ cards, ${lvlR === "1" ? "6+" : "10+"} pts.`;
    }
    if (bid === "1NT") {
      const partnerOpenedIt =
        auctionOpeningBid === undefined ||
        auctionOpeningBid === bidderPartnerPreviousBid;
      if (!partnerOpenedIt) {
        return isPartner
          ? "1NT ADVANCE of your overcall: natural — about 8-12 pts, balanced, with a stopper in the opener's suit. (Stronger than the 6-10 response to an opening.)"
          : "1NT from opponent advancing their partner's overcall: about 8-12 pts with a stopper.";
      }
      const overMajor = /^1[♥♠]$/.test(bidderPartnerPreviousBid ?? "");
      const range = overMajor ? "6-9" : "6-10";
      return isPartner
        ? `1NT RESPONSE to your ${bidderPartnerPreviousBid} opening: ${range} pts, no fit and no 4-card major to show at the 1-level. NOT forcing — pass with a balanced minimum.`
        : `1NT response from opponent: ${range} pts, balanced-ish, no fit for their partner's suit. Not forcing.`;
    }
    if (bid === "2NT" || bid === "3NT") {
      const partnerOpenedIt2 =
        auctionOpeningBid === undefined ||
        auctionOpeningBid === bidderPartnerPreviousBid;
      // Partner's opening was DOUBLED by an opponent immediately before this
      // 2NT: that is JORDAN, a conventional limit raise of partner's suit
      // (10+ pts, 3+ card support) — never a natural balanced NT response,
      // and 2NT is never the final contract here.
      if (
        bid === "2NT" &&
        partnerOpenedIt2 &&
        oppDoubledJustBefore &&
        bidderPartnerPreviousBid &&
        /^1[♠♥♦♣]$/.test(bidderPartnerPreviousBid)
      ) {
        return isPartner
          ? `2NT after the opponents' DOUBLE of your partner's ${bidderPartnerPreviousBid}: JORDAN convention — a limit raise of their suit (10+ pts, 3+ card support), NOT a natural NT bid. 2NT is never the final contract; partner signs off in the suit with a minimum or bids game with extras.`
          : `2NT from opponent after the double of their partner's ${bidderPartnerPreviousBid}: Jordan convention — a limit raise of their partner's suit (10+ pts, 3+ card support), not natural NT.`;
      }
      // The takeout DOUBLER's own notrump: strong and balanced.
      if (bidderPreviousBid === "Double" && !partnerOpenedIt2) {
        return isPartner
          ? `${bid}: the takeout DOUBLER bidding notrump — a strong balanced hand (about 18-21) with a stopper in their suit, too strong to have overcalled 1NT. ${bid === "3NT" ? "To play." : "Invitational."}`
          : `${bid} from opponent: the takeout doubler's notrump — strong and balanced (18-21) with a stopper.`;
      }
      if (!partnerOpenedIt2) {
        return isPartner
          ? `${bid} ADVANCE of your overcall: natural — ${bid === "2NT" ? "invitational, about 13-14 pts" : "to play, about 11+ pts counting on your long suit for tricks"}, with the opener's suit stopped.`
          : `${bid} from opponent advancing the overcall: natural, ${bid === "2NT" ? "about 13-14 pts" : "about 11+ pts"} with a stopper.`;
      }
      // A raise of partner's NOTRUMP opening is quantitative, keyed to the
      // opening's range — not the 11-15 response to a suit opening.
      if (bidderPartnerPreviousBid === "1NT") {
        return bid === "2NT"
          ? isPartner
            ? "2NT RAISE of your 1NT opening: a natural, INVITATIONAL raise — about 8-9 HCP, balanced, no 4-card major worth showing. Pass with 15, bid 3NT with 16-17."
            : "2NT from opponent: an invitational raise of their partner's 1NT — about 8-9 HCP, balanced."
          : isPartner
            ? "3NT RAISE of your 1NT opening: to play — about 10-15 HCP, balanced, no 4-card major worth showing. Not forcing; pass."
            : "3NT from opponent: raising their partner's 1NT to game — about 10-15 HCP, balanced.";
      }
      if (bidderPartnerPreviousBid === "2NT") {
        return isPartner
          ? `${bid === "3NT" ? "3NT RAISE of your 2NT opening: to play — about 4-10 HCP, balanced." : `${bid} over your 2NT opening: natural, quantitative.`}`
          : `${bid} from opponent: a natural raise of their partner's 2NT opening.`;
      }
      return isPartner
        ? `${bid} RESPONSE to partner's opening: balanced with ${bid === "2NT" ? "game-interest values (typically 11-15 pts — invitational to game-forcing by agreement)" : "game values (13+ pts, typically 13-18)"}. Not an opening NT range.`
        : `${bid} from opponent: a natural NT response — balanced, ${bid === "2NT" ? "roughly 11-15 pts" : "13+ pts"}.`;
    }
  }

  if (
    prevIsRealBid &&
    bidderIsFirstAction &&
    partnerKnownSilent &&
    /^1[♠♥♦♣]$/.test(bid)
  ) {
    const suitName = suitFromBid(bid) ?? "clubs";
    return isPartner
      ? `${bid} OVERCALL (someone had already opened): a good 5+ card ${suitName} suit with roughly 8-16 HCP. This is NOT an opening bid — it is competing over the opponents' opening.`
      : `${bid} overcall from opponent: good 5+ card ${suitName} suit, roughly 8-16 HCP.`;
  }
  if (
    prevIsRealBid &&
    bidderIsFirstAction &&
    partnerKnownSilent &&
    bid === "2NT"
  ) {
    if (prevHighBid === "1NT") {
      // Direct 2NT over the opponents' 1NT OPENING is Cappelletti (SAYC
      // standard defense) — both minors (5-4 or 5-5), NOT natural notrump.
      return isPartner
        ? "2NT directly over their 1NT opening: CAPPELLETTI — shows both minors (5-4 or 5-5), NOT natural notrump. Pick the better minor (or ask further); says nothing about balanced strength."
        : "2NT from opponent over their partner's 1NT: Cappelletti — both minors (5-4 or 5-5), not natural notrump.";
    }
    const overOneLevel = prevHighBid[0] === "1" && !prevHighBid.endsWith("NT");
    if (overOneLevel) {
      return isPartner
        ? "2NT directly over a 1-level opening: the UNUSUAL 2NT — a 5-5 two-suiter in the two lowest unbid suits. Strength is UNLIMITED (5+ pts): often weak and obstructive, occasionally very strong. (Some pairs play natural 20-21 instead — confirm the agreement; the engine bids it as Unusual.)"
        : "2NT from opponent: Unusual 2NT overcall — 5-5 in the two lowest unbid suits (usually both minors), unlimited strength (5+ pts, often weak).";
    }
    return isPartner
      ? "2NT over their higher opening (e.g. a weak two): NATURAL — about 15-18 HCP, balanced, with a stopper in their suit. Systems (Stayman/transfers one level up) usually apply."
      : "2NT from opponent over the preempt: natural, about 15-18 HCP with a stopper.";
  }
  if (
    prevIsRealBid &&
    bidderIsFirstAction &&
    partnerKnownSilent &&
    bid === "3NT"
  ) {
    return isPartner
      ? "3NT OVERCALL: to play — a strong hand (roughly 16-21 pts) with the opponents' suit stopped, often built on a long running minor."
      : "3NT overcall from opponent: to play — roughly 16-21 pts with a stopper, often a long running suit.";
  }
  if (
    prevIsRealBid &&
    bidderIsFirstAction &&
    partnerKnownSilent &&
    bid === "1NT"
  ) {
    if (inBalancingSeat) {
      return isPartner
        ? "BALANCING 1NT (in the pass-out seat): balanced 11-14 HCP with a stopper in their suit — about a king lighter than a direct 1NT overcall, because you may hold the values partner could not show. Stayman and transfers apply."
        : "Balancing 1NT from opponent (pass-out seat): balanced 11-14 HCP with a stopper — lighter than a direct 1NT overcall.";
    }
    return isPartner
      ? "1NT OVERCALL: balanced 15-18 HCP with a stopper in the opener's suit (slightly stronger than a 1NT opening). Stayman and transfers usually still apply. (In the BALANCING/pass-out seat it is about a king lighter: 11-14 HCP.)"
      : "1NT overcall from opponent: balanced 15-18 HCP with a stopper in partner's suit (11-14 if made in the balancing/pass-out seat).";
  }
  // 2/3-level first actions in competition: cuebid, weak jump overcall, or
  // simple overcall — but NOT a weak-two/preempt OPENING.  (2-level calls
  // over the opponents' 1NT — Cappelletti, or a natural overcall of a 1NT
  // response — are handled by the cases below instead.)
  // The bidder's own earlier double was of the OPPONENTS' 1NT opening
  // (penalty) and partner has stayed silent: a suit now shows that strong
  // doubling hand with a long suit — not a plain 10-17 overcall.
  if (
    prevIsRealBid &&
    bidderPreviousBid === "Double" &&
    bidderFirstBid === undefined &&
    auctionOpeningBid === "1NT" &&
    partnerKnownSilent &&
    !prevHighBid.endsWith("NT") &&
    prevHighBid.slice(1) !== bid.slice(1) &&
    /^[2-4][♠♥♦♣]$/.test(bid)
  ) {
    const suitNamePD = suitFromBid(bid) ?? "clubs";
    return isPartner
      ? `${bid}: bidding their own suit after their PENALTY double of the 1NT opening — a strong hand (15+) with long ${suitNamePD}, now that the opponents have run. Not a plain overcall; raise with a fit.`
      : `${bid} from opponent: their own suit after their penalty double of the 1NT opening — a strong hand (15+) with long ${suitNamePD}.`;
  }
  const twoLevelOverNT =
    !!prevHighBid && prevHighBid.endsWith("NT") && bid[0] === "2";
  if (
    prevIsRealBid &&
    bidderIsFirstAction &&
    partnerKnownSilent &&
    !twoLevelOverNT &&
    !(
      prevHighBid === "2♣" &&
      bid === "2♦" &&
      bidderPreviousBid === undefined
    ) &&
    /^[2-4][♠♥♦♣]$/.test(bid)
  ) {
    const suitSym2 = bid.slice(1);
    if (!prevHighBid.endsWith("NT") && prevHighBid.slice(1) === suitSym2) {
      // Name the exact two-suiter Michaels shows for the cued suit:
      //   cue a MINOR → both majors (5-5); cue a MAJOR → the OTHER major + an
      //   unspecified 5+ card minor.
      const michaelsShows =
        suitSym2 === "♣" || suitSym2 === "♦"
          ? "BOTH MAJORS — at least 5 hearts and 5 spades"
          : suitSym2 === "♥"
            ? "5+ spades and 5+ of an unspecified minor (clubs or diamonds)"
            : "5+ hearts and 5+ of an unspecified minor (clubs or diamonds)";
      const advanceTip =
        suitSym2 === "♣" || suitSym2 === "♦"
          ? "Pick the major you prefer; jump with a fit and extra values."
          : `Bid ${suitSym2 === "♥" ? "spades" : "hearts"} with a fit, or bid 2NT to ask which minor they hold.`;
      return isPartner
        ? `${bid}: a MICHAELS CUEBID of the opponents' suit — artificial, NOT natural in ${suitSym2}. It shows a two-suiter: ${michaelsShows}. Strength is either weak-competitive (~6-11 pts) or strong (16+) — rarely in between. ${advanceTip} (Later in the auction a cuebid instead shows a strong raise.)`
        : `${bid} from opponent: a Michaels cuebid — artificial two-suiter showing ${michaelsShows}, not natural.`;
    }
    if (prevHighBid.endsWith("NT")) {
      return isPartner
        ? `${bid} over the opponents' NT: natural — a good suit (usually 5-6+ cards) with a WIDE range, roughly 5-17 pts: anything from a weak obstructive hand to a strong hand that preferred its suit to a penalty double. Judge by the auction's development.`
        : `${bid} from opponent over the NT: natural good suit (5-6+ cards), wide range (roughly 5-17 pts).`;
    }
    const minIdx2 = BID_ORDER.findIndex(
      (b, i) => i > BID_ORDER.indexOf(prevHighBid) && b.endsWith(suitSym2),
    );
    const isJump2 = minIdx2 >= 0 && BID_ORDER[minIdx2] !== bid;
    if (isJump2) {
      // Suit length scales with the size of the jump: a single jump shows a
      // good 6-card suit, a double jump 7, a triple jump 8.
      const jumpDist = Math.max(
        1,
        parseInt(bid[0]) - parseInt(BID_ORDER[minIdx2][0]),
      );
      // Single jump → 6-card suit, double jump → 7, triple → 8.
      const wjoLvlTT = parseInt(bid[0]) || 2;
      const wjoLen = Math.min(
        Math.max(wjoLvlTT + 4, Math.min(5 + jumpDist, 8)),
        8,
      );
      return isPartner
        ? `${bid} WEAK JUMP OVERCALL: preemptive — about 5-10 HCP with a good ${wjoLen}-card suit. Not an opening bid; it jumps ${jumpDist === 1 ? "a level" : `${jumpDist} levels`} to crowd the opponents.`
        : `${bid} from opponent: weak jump overcall — 5-10 HCP, ${wjoLen}-card suit, preemptive.`;
    }
    return isPartner
      ? `${bid} OVERCALL in competition: natural, good 5+ card suit (often 6 at the 3-level) with roughly ${bid[0] === "2" ? "10-17" : "11-17"} HCP directly (can be lighter — roughly 7+ — with a good 6+ card suit, or 6+ HCP in the balancing/pass-out seat). This is NOT a weak-two or preempt opening — someone had already bid.`
      : `${bid} overcall from opponent: natural 5+ card suit, roughly ${bid[0] === "2" ? "10-17" : "11-17"} HCP (lighter with a good 6+ card suit or when balancing).`;
  }

  // ── Rebids: the bidder has already made a real bid, so this CANNOT be an
  //    opening (weak two, preempt, strong 2♣, 15-17 1NT, …) ──────────────────
  const bidderHasBidBefore =
    !!bidderPreviousBid &&
    bidderPreviousBid !== "Pass" &&
    bidderPreviousBid !== "Double" &&
    bidderPreviousBid !== "Redouble";

  if (bidderHasBidBefore && /^[1-7](?:[♠♥♦♣]|NT)$/.test(bid)) {
    // Conventional continuations that stay meaningful on a second bid:
    // The OPENER of 1♥/1♠ answering partner's Jacoby 2NT with a 3-level new
    // suit: SHORTNESS (singleton/void), a slam try — never a natural suit.
    if (
      bidderPartnerPreviousBid === "2NT" &&
      (bidderPreviousBid === "1♥" || bidderPreviousBid === "1♠") &&
      auctionOpeningBid === bidderPreviousBid &&
      /^3[♠♥♦♣]$/.test(bid) &&
      bid.slice(1) !== bidderPreviousBid.slice(1)
    ) {
      return isPartner
        ? `${bid}: answering your Jacoby 2NT — a SINGLETON OR VOID in ${bid.slice(1)} (slam try). Not a natural second suit; evaluate your holdings opposite the shortness.`
        : `${bid} from opponent: answering their partner's Jacoby 2NT — shows a singleton or void in ${bid.slice(1)}, not a natural suit.`;
    }
    // The OPENER rebidding the AGREED MAJOR ITSELF at the 3-level after
    // partner's Jacoby 2NT: a general slam try (16+ TP, no shortness/side
    // suit to show) — NOT a plain competitive rebid of the suit.
    if (
      bidderPartnerPreviousBid === "2NT" &&
      (bidderPreviousBid === "1♥" || bidderPreviousBid === "1♠") &&
      auctionOpeningBid === bidderPreviousBid &&
      bid === `3${bidderPreviousBid.slice(1)}`
    ) {
      return isPartner
        ? `${bid}: your Jacoby 2NT set a game force in ${bid.slice(1) === "♥" ? "hearts" : "spades"} — this REBID of the agreed suit shows 16+ TP with no shortness or 5-card side suit to show, a general slam try. NOT a competitive/minimum rebid (the game force is already locked in).`
        : `${bid} from opponent: rebidding the suit their partner's Jacoby 2NT agreed — 16+ TP, a general slam try, not a competitive minimum.`;
    }
    // The bidder's 1NT was a RESPONSE to partner's 1-level suit opening, not
    // an opening/overcall — Stayman/transfer replies don't apply to it.
    const bidderNTWasResponse =
      bidderPreviousBid === "1NT" &&
      !!auctionOpeningBid &&
      /^1[♠♥♦♣]$/.test(auctionOpeningBid) &&
      bidderPartnerFirstBid === auctionOpeningBid;
    // The 1NT RESPONDER's new suit at the 2-level over opener's rebid: a weak
    // natural sign-off with a long suit (raises were handled above).
    if (
      bidderNTWasResponse &&
      prevHighBid === bidderPartnerPreviousBid &&
      /^2[♠♥♦♣]$/.test(bid)
    ) {
      return isPartner
        ? `${bid}: the 1NT RESPONDER's new suit — a weak natural SIGN-OFF with 6+ ${suitFromBid(bid) ?? "clubs"} and no fit for your suits. Not Stayman or a transfer reply; pass.`
        : `${bid} from opponent: the 1NT responder's weak natural sign-off — a 6+ card suit, no fit.`;
    }
    // The 1NT OPENER answering partner's Stayman over the opponents' 2♦/2♥
    // interference: still a Stayman answer (4-card major), not a natural suit.
    if (
      bidderPreviousBid === "1NT" &&
      auctionOpeningBid === "1NT" &&
      bidderPartnerPreviousBid === "2♣" &&
      (prevHighBid === "2♦" || prevHighBid === "2♥") &&
      ((bid === "2♥" && prevHighBid === "2♦") || bid === "2♠")
    ) {
      return `Stayman answer from the 1NT opener over the interference: ${bid === "2♥" ? "4+ hearts" : "4+ spades"}. Not a natural 5-card suit.`;
    }
    // Responder's 3♦ after their minor-suit transfer (2♠) was completed with
    // 3♣: a SIGN-OFF in diamonds (pass-or-correct), never a second suit.
    if (
      bidderPreviousBid === "2♠" &&
      bidderPartnerPreviousBid === "3♣" &&
      bidderPartnerFirstBid === "1NT" &&
      auctionOpeningBid === "1NT" &&
      bid === "3♦"
    ) {
      return isPartner
        ? "3♦ after your 3♣ completed their minor-suit transfer: a SIGN-OFF in diamonds — 6+ diamonds, weak. Correcting from clubs; pass."
        : "3♦ from opponent: a sign-off in diamonds after their minor-suit transfer — 6+ diamonds, weak.";
    }
    // Responder's NEW suit at the 3-level after partner completed their
    // Jacoby transfer: a second (5-card) suit, game-forcing.
    if (
      (bidderPreviousBid === "2♦" || bidderPreviousBid === "2♥") &&
      bidderPartnerPreviousBid === (bidderPreviousBid === "2♦" ? "2♥" : "2♠") &&
      bidderPartnerFirstBid === "1NT" &&
      auctionOpeningBid === "1NT" &&
      prevHighBid === bidderPartnerPreviousBid &&
      /^3[♠♥♦♣]$/.test(bid) &&
      bid.slice(1) !== bidderPartnerPreviousBid.slice(1)
    ) {
      const majorT = bidderPreviousBid === "2♦" ? "hearts" : "spades";
      return isPartner
        ? `${bid} after your transfer completion: a SECOND 5-card suit (${suitFromBid(bid) ?? "clubs"}) alongside 5+ ${majorT} — natural and GAME-FORCING. Raise a fit or pick the game.`
        : `${bid} from opponent: a second 5-card suit after their transfer to ${majorT} — natural, game-forcing.`;
    }
    if (
      !bidderNTWasResponse &&
      bidderPreviousBid === "1NT" &&
      prevHighBid === "2♣" &&
      (bid === "2♥" || bid === "2♠")
    ) {
      return `Stayman reply from the 1NT opener: ${bid === "2♥" ? "4+ hearts" : "4+ spades (and fewer than 4 hearts)"}.`;
    }
    if (
      !bidderNTWasResponse &&
      bidderPreviousBid === "1NT" &&
      prevHighBid === "2♣" &&
      bid === "2♦"
    ) {
      return "Stayman denial from the 1NT opener — no 4-card major. Artificial; says nothing about diamonds.";
    }
    // Responder's major after the Stayman 2♦ denial: a natural 5-card suit
    // (Stayman with 5-4 majors), invitational at the 2-level, GF at the 3-level.
    if (
      bidderPreviousBid === "2♣" &&
      bidderPartnerPreviousBid === "2♦" &&
      auctionOpeningBid === "1NT" &&
      /^[23][♥♠]$/.test(bid)
    ) {
      return `${bid} after the Stayman 2♦ denial: a natural 5-card ${bid.includes("♥") ? "heart" : "spade"} suit (Stayman was chosen with 5-4 majors) — ${bid[0] === "2" ? "INVITATIONAL; the NT opener passes with a minimum, raises or bids game with a maximum" : "game-forcing"}.`;
    }
    // The same conventions sit one level higher over a 2NT opening/rebid.
    if (
      bidderPreviousBid === "2NT" &&
      prevHighBid === "3♣" &&
      (bid === "3♥" || bid === "3♠")
    ) {
      return `Stayman reply from the 2NT bidder: ${bid === "3♥" ? "4+ hearts" : "4+ spades (and fewer than 4 hearts)"}.`;
    }
    if (bidderPreviousBid === "2NT" && prevHighBid === "3♣" && bid === "3♦") {
      return "Stayman denial from the 2NT bidder — no 4-card major. Artificial; says nothing about diamonds.";
    }
    if (
      bidderPreviousBid === "3♣" &&
      auctionOpeningBid !== "3♣" &&
      (bid === "3NT" || bid === "4NT")
    ) {
      return bid === "3NT"
        ? "3NT after their Stayman 3♣ (over 2NT): to play — no major fit found."
        : "4NT after their Stayman 3♣: QUANTITATIVE slam invite — no major fit.";
    }
    if (
      bidderPreviousBid === "2♣" &&
      (auctionOpeningBid === "1NT" || auctionOpeningBid === "2NT") &&
      (bid === "2NT" || bid === "3NT")
    ) {
      return bid === "2NT"
        ? "2NT after their Stayman 2♣: INVITATIONAL — about 8-9 pts, no major fit found. The NT bidder passes with a minimum, bids 3NT with a maximum."
        : "3NT after their Stayman 2♣: to play — game values (about 10-15 pts), no major fit found.";
    }
    if (
      !bidderNTWasResponse &&
      bidderPreviousBid === "1NT" &&
      ((prevHighBid === "2♦" && bid === "2♥") ||
        (prevHighBid === "2♥" && bid === "2♠"))
    ) {
      return "Completing the Jacoby transfer — says nothing extra about the 1NT opener's hand.";
    }
    // Responder's NT continuation after their OWN transfer: exactly 5 of the
    // transferred major with an invitational (2NT) or game-going (3NT) hand.
    if (
      (bidderPreviousBid === "2♦" || bidderPreviousBid === "2♥") &&
      // partner completed the transfer — or passed when an opponent's
      // interference took the completion away (partner's last call is still
      // the 1NT itself)
      (bidderPartnerPreviousBid ===
        (bidderPreviousBid === "2♦" ? "2♥" : "2♠") ||
        bidderPartnerPreviousBid === "1NT") &&
      // partner's 1NT: the opening or a (systems-on) 1NT overcall
      (auctionOpeningBid === "1NT" || bidderPartnerFirstBid === "1NT") &&
      (bid === "2NT" || bid === "3NT")
    ) {
      const transferMajorTT = bidderPreviousBid === "2♦" ? "hearts" : "spades";
      return bid === "2NT"
        ? `2NT after your transfer completion: INVITATIONAL — exactly 5 ${transferMajorTT} with 8-9 points. Pass or 3${transferMajorTT === "hearts" ? "♥" : "♠"} with a minimum; 3NT or 4 of the major with a maximum.`
        : `3NT after your transfer completion: GAME values with exactly 5 ${transferMajorTT} — a choice of games. Pass with a doubleton; correct to 4 of the major with 3+ support.`;
    }
    // The 1NT opener ACCEPTING partner's 2NT invitation (direct, after
    // Stayman, or after a transfer): a maximum, not an 18-19 NT rebid.
    if (
      bid === "3NT" &&
      !bidderNTWasResponse &&
      bidderPreviousBid === "1NT" &&
      bidderFirst === "1NT" &&
      bidderPartnerPreviousBid === "2NT"
    ) {
      return isPartner
        ? "3NT accepting your 2NT invitation: a MAXIMUM 1NT (about 16-17 HCP) — to play."
        : "3NT from opponent: the 1NT bidder accepting their partner's 2NT invitation — a maximum (about 16-17 HCP).";
    }
    if (
      bidderPreviousBid === "2NT" &&
      ((prevHighBid === "3♦" && bid === "3♥") ||
        (prevHighBid === "3♥" && bid === "3♠"))
    ) {
      return "Completing the Jacoby transfer (over 2NT) — says nothing extra about the 2NT bidder's hand.";
    }
    if (
      bidderPreviousBid === "2♣" &&
      (auctionOpeningBid === undefined || auctionOpeningBid === "2♣")
    ) {
      if (bid.endsWith("NT")) {
        // Cheapest NT = 22-24, one level higher = 25-27 — unless the
        // response (or interference) already pushed the cheapest NT to 3NT+,
        // where both balanced ranges land on the same bid.
        const ntLvl2c = parseInt(bid[0]);
        const cheapestNT2c = cheapestNTLevel(prevHighBid);
        const ntRange2c =
          cheapestNT2c >= 3
            ? `balanced 22-27 HCP — the response${prevHighBid === bidderPartnerPreviousBid ? "" : " or the interference"} pushed the cheapest notrump to ${cheapestNT2c}NT, so it covers both the 22-24 and the 25-27 hand`
            : ntLvl2c === cheapestNT2c
              ? `balanced 22-24 HCP (a jump to ${cheapestNT2c + 1}NT would show 25-27).${bid === "2NT" ? " Stayman and transfers apply one level up." : ""}`
              : "balanced 25-27 HCP — a jump past the cheapest notrump.";
        return `${bid} after the artificial 2♣ opening: ${ntRange2c}`;
      }
      return `${bid} after the artificial 2♣ opening: their REAL suit (5+ cards), forcing to game.`;
    }
    // A REBID by the RESPONDER in a strong-2♣ auction (their own previous
    // bid was the positive response, e.g. 3♦, not 2♣ itself) — the whole
    // auction is game-forcing already, so their NT/suit rebid is simply
    // continuing to describe values, never an "opening NT range" story.
    // Over the strong 2♣–2♦–3NT (25-27 balanced) systems are on: 4♦/4♥
    // are Jacoby transfers one level up.
    if (
      auctionOpeningBid === "2♣" &&
      bidderPreviousBid === "2♦" &&
      bidderPartnerPreviousBid === "3NT" &&
      prevHighBid === "3NT" &&
      (bid === "4♦" || bid === "4♥")
    ) {
      const toT = bid === "4♦" ? "hearts" : "spades";
      return isPartner
        ? `${bid} over your 2♣–2♦–3NT (25-27): a JACOBY TRANSFER to ${toT} — 5+ ${toT}; you complete with 4${bid === "4♦" ? "♥" : "♠"}. Not natural ${bid === "4♦" ? "diamonds" : "hearts"}.`
        : `${bid} from opponent: a transfer to ${toT} over their partner's 2♣–2♦–3NT.`;
    }
    if (
      auctionOpeningBid === "2♣" &&
      bidderPreviousBid !== "2♣" &&
      bidderPreviousBid !== undefined &&
      // a Blackwood asker's next call is a placement, handled below
      bidderPreviousBid !== "4NT"
    ) {
      // (4NT and 5♥/5♠/5NT may be slam tries, not placements)
      const placeLevel = /^[67]/.test(bid)
        ? "SLAM"
        : /^(3NT|4[♥♠]|5[♣♦])$/.test(bid)
          ? "GAME"
          : undefined;
      if (placeLevel)
        return `${bid} after the strong 2♣ opening: placing the contract at ${placeLevel} — to play, based on the combined strength shown so far.`;
      return bid.endsWith("NT")
        ? `${bid} after the strong 2♣ opening: the auction is already game-forcing — this places or explores the contract based on the combined strength shown so far, not a standalone opening NT range.`
        : `${bid} after the strong 2♣ opening: continuing to describe values in a game-forcing auction — not a fresh opening bid.`;
    }
    // 5NT directly after the bidder's own 4NT is the KING ASK (grand-slam
    // try, promising all four aces) — not a placement.
    if (bid === "5NT" && bidderPreviousBid === "4NT") {
      return "5NT after their own 4NT ace ask: the Blackwood KING ASK — promises the partnership holds ALL FOUR ACES and invites a grand slam. Responses: 6♣=0/4 kings, 6♦=1, 6♥=2, 6♠=3.";
    }
    if (bidderPreviousBid === "4NT" || bidderPreviousBid === "5NT") {
      return `${bid}: placing the contract after the ${bidderPreviousBid === "4NT" ? "Blackwood ace ask" : "king ask"} — a sign-off based on the response.`;
    }
    if (bid.endsWith("NT")) {
      // The OPENER's first rebid in notrump after partner's suit response
      // (or negative double): the cheapest NT is a balanced minimum, a jump
      // shows 18-19 (15-17 would have opened 1NT).
      const ntLvlR = parseInt(bid[0]);
      const cheapestNTR = cheapestNTLevel(prevHighBid);
      const openerFirstRebidNT =
        !!bidderFirst &&
        bidderFirst === auctionOpeningBid &&
        /^1[♠♥♦♣]$/.test(bidderFirst) &&
        // still unlimited: only 1-level suits so far
        /^1[♠♥♦♣]$/.test(bidderPreviousBid) &&
        !!bidderPartnerPreviousBid &&
        // a new-suit response (not a raise) or a negative double
        (bidderPartnerPreviousBid === "Double" ||
          (/^[12][♠♥♦♣]$/.test(bidderPartnerPreviousBid) &&
            bidderPartnerPreviousBid.slice(1) !== bidderFirst.slice(1))) &&
        ntLvlR <= 3;
      // Jacoby 2NT reply: 3NT = 15-17 with no shortness.
      if (
        bid === "3NT" &&
        /^1[♥♠]$/.test(bidderPreviousBid) &&
        bidderPreviousBid === auctionOpeningBid &&
        bidderPartnerPreviousBid === "2NT" &&
        prevHighBid === "2NT"
      ) {
        return isPartner
          ? `3NT reply to your Jacoby 2NT: 15-17 HCP with no singleton or void and no good 5-card side suit — between the 4${bidderPreviousBid[1]} minimum and the 3${bidderPreviousBid[1]} 18+ slam try.`
          : "3NT from opponent answering their partner's Jacoby 2NT: 15-17 HCP, no shortness.";
      }
      if (openerFirstRebidNT) {
        const contested = prevHighBid !== bidderPartnerPreviousBid;
        const openerNTText =
          ntLvlR > cheapestNTR
            ? `a JUMP in notrump — balanced 18-19 HCP, too strong for a 1NT opening. Not forcing: ${ntLvlR === 3 ? "you pass or look for slam" : "raise to 3NT with about 7+"}.`
            : cheapestNTR >= 3 && contested
              ? "balanced 12-19 HCP (12-14 or 18-19; 15-17 would have opened 1NT) with their suit stopped — the interference pushed the cheapest notrump to game, taking away the jump a strong hand would make."
              : `the cheapest notrump — a balanced minimum, 12-14 HCP${contested ? ", with their suit stopped" : ""} (a jump would show 18-19).`;
        return isPartner
          ? `${bid} REBID by the opener (they opened ${bidderFirst}): ${openerNTText}`
          : `${bid} from opponent: the opener's notrump rebid after their ${bidderFirst} opening — ${openerNTText}`;
      }
      // The suit OPENER accepting responder's 2NT invitation after opener's
      // own rebid (1♣–1♠–2♣–2NT–3NT): the top of the range already shown,
      // not the 18-19 jump rebid.
      if (
        bid === "3NT" &&
        !!bidderFirst &&
        bidderFirst === auctionOpeningBid &&
        /^1[♠♥♦♣]$/.test(bidderFirst) &&
        bidderPreviousBid !== bidderFirst &&
        bidderPartnerPreviousBid === "2NT" &&
        bidderPartnerFirstBid !== "2NT" &&
        prevHighBid === "2NT"
      ) {
        return isPartner
          ? `3NT ACCEPTING your 2NT invitation: the opener has the TOP of the range their earlier bids showed (after a minimum rebid, about 14-15) — to play. Not the 18-19 jump-rebid range.`
          : "3NT from opponent: the opener accepting their partner's 2NT invitation — a maximum for what they already showed (about 14-15 after a minimum rebid).";
      }
      if (bid === "3NT") {
        return isPartner
          ? `3NT REBID (they bid ${bidderPreviousBid} earlier): choosing game in notrump — an opener shows 18-19 HCP; a responder simply has enough for game opposite what you showed (0+ pts facing a strong 2♣ or 2NT sequence, up to ~16 facing a minimum). Not an opening NT range.`
          : "3NT from opponent: an NT rebid placing the game — opener 18-19 HCP, or a responder with enough for game opposite their partner (0+ pts facing strong sequences).";
      }
      if (/^[4-7]NT$/.test(bid)) {
        return isPartner
          ? `${bid} REBID: a slam-zone notrump bid — quantitative or a placement based on combined strength (a responder typically holds 17+ pts opposite an opening for 6NT). Check the agreed conventions: 4NT directly after NT bids is quantitative, after suit agreement it is Blackwood.`
          : `${bid} from opponent: slam-zone NT — quantitative invite or placement (typically 17+ pts opposite an opening hand).`;
      }
      // Opener RAISING the 1NT response (1x-1NT-2NT): 18-19 balanced invite —
      // a 12-14 balanced opener would simply PASS 1NT, so "cheapest = 12-14"
      // does not apply here. Only when the bidder IS the opener: a RESPONDER
      // bidding 2NT over the opener's 1NT rebid is a normal 11-12 invite.
      if (
        bid === "2NT" &&
        /^1[♠♥♦♣]$/.test(bidderPreviousBid) &&
        bidderPartnerPreviousBid === "1NT"
      ) {
        const bidderWasOpener2NT =
          auctionOpeningBid === undefined ||
          auctionOpeningBid === bidderPreviousBid;
        if (bidderWasOpener2NT) {
          return isPartner
            ? `2NT RAISE of your 1NT response (they opened ${bidderPreviousBid}): 18-19 balanced, INVITATIONAL — too strong for a 1NT opening. Pass with 6-7; bid 3NT with 8-10. (A 12-14 balanced opener would have passed 1NT.)`
            : "2NT from opponent raising their partner's 1NT response: 18-19 balanced, invitational (a 12-14 opener would pass 1NT).";
        }
        return isPartner
          ? `2NT by the RESPONDER over your 1NT rebid (they responded ${bidderPreviousBid} to your opening): a natural INVITATION — about 11-12 pts, balanced. Pass with a bare 12-13; bid 3NT with more.`
          : "2NT from opponent: the responder inviting over their partner's 1NT rebid — about 11-12 pts, balanced, non-forcing.";
      }
      return isPartner
        ? `${bid} REBID (they bid ${bidderPreviousBid} earlier): natural and balanced — NOT an opening NT range. By an opener the cheapest NT shows 12-14 HCP (a jump shows 18-19 HCP); by a responder it is invitational, about 10-12 pts.`
        : `${bid} from opponent: an NT REBID after their earlier ${bidderPreviousBid} — balanced; opener 12-14 HCP (jump 18-19 HCP) or responder 10-12 pts invitational. Not an opening NT range.`;
    }
    const bidSuitSym = bid.slice(1);
    const prevSuitSym = bidderPreviousBid.endsWith("NT")
      ? null
      : bidderPreviousBid.slice(1);
    // The bidder's PARTNER doubled: a new suit now is the ANSWER to that
    // (negative/takeout) double — bidding the implied suit, with the level
    // showing the range.
    if (
      bidderPartnerPreviousBid === "Double" &&
      prevSuitSym !== bidSuitSym &&
      /^[1-7][♠♥♦♣]$/.test(bid)
    ) {
      const cheapestAnswerT = prevHighBid
        ? BID_ORDER.find(
            (b, i) =>
              i > BID_ORDER.indexOf(prevHighBid) && b.endsWith(bidSuitSym),
          )
        : undefined;
      const answerJumpedT = !!cheapestAnswerT && cheapestAnswerT !== bid;
      // The OPENER cue-bidding the overcaller's suit after partner's negative
      // double: 19+, game-forcing — not an answer to the double.
      if (
        bidderPreviousBid === auctionOpeningBid &&
        !!prevHighBid &&
        /^[1-7][♠♥♦♣]$/.test(prevHighBid) &&
        prevHighBid !== bidderPreviousBid &&
        prevHighBid.slice(1) === bidSuitSym
      ) {
        return isPartner
          ? `${bid}: a CUE-BID of the overcaller's suit after your negative double — 19+ pts, GAME-FORCING. Not natural ${suitFromBid(bid) ?? "clubs"}; describe your hand further.`
          : `${bid} from opponent: the opener's cue-bid of the overcall after their partner's negative double — 19+ pts, game-forcing.`;
      }
      // The cheapest level USUALLY shows a minimum (11-14), but a 3-CARD
      // answer holds this same level even with real extras — showing the
      // exact support length takes priority over jumping to show strength,
      // so the bid alone can't rule out a stronger hand stuck here.
      const rangeT = answerJumpedT
        ? "a JUMP — a maximum (about 16-18)"
        : "the cheapest level — usually a minimum (about 11-14), though a 3-card answer can hold extras there too (showing the exact support took priority over a jump)";
      return isPartner
        ? `${bid}: ANSWERING your double — bidding the suit your double implied, at ${rangeT}. Raise with the values your double did not already promise.`
        : `${bid} from opponent: answering their partner's double in the implied suit — ${answerJumpedT ? "jump shows about 16-18" : "cheapest level usually shows about 11-14, though extras with 3-card support are possible"}.`;
    }
    if (prevSuitSym === bidSuitSym) {
      // Partner's last bid CUED the enemy suit (it matches the last enemy
      // bid's suit, not the bidder's own): this same-suit rebid answers that
      // limit-raise-or-better — a minimum signs off at the cheapest level.
      if (
        bidderPartnerPreviousBid &&
        /^[1-7][♠♥♦♣]$/.test(bidderPartnerPreviousBid) &&
        bidderPartnerPreviousBid.slice(1) !== bidSuitSym &&
        // Partner's bid was a CUE only if that suit belongs to the OPPONENTS:
        // either the auction's opening (not made by this side) or the last
        // high bid (not partner's own call).
        (() => {
          const cueSuitT = bidderPartnerPreviousBid.slice(1);
          const viaOpening =
            !!auctionOpeningBid &&
            /^[1-7][♠♥♦♣]$/.test(auctionOpeningBid) &&
            auctionOpeningBid.slice(1) === cueSuitT &&
            auctionOpeningBid !== bidderPreviousBid &&
            auctionOpeningBid !== bidderPartnerPreviousBid &&
            // our side's own opening is no cue
            auctionOpeningBid !== bidderPartnerFirstBid &&
            auctionOpeningBid !== bidderFirstBid;
          const viaPrevHigh =
            !!prevHighBid &&
            /^[1-7][♠♥♦♣]$/.test(prevHighBid) &&
            prevHighBid.slice(1) === cueSuitT &&
            prevHighBid !== bidderPartnerPreviousBid &&
            prevHighBid !== bidderPreviousBid;
          return viaOpening || viaPrevHigh || partnerCuedOpponents;
        })()
      ) {
        const cueAnsAtGame =
          parseInt(bid[0]) >=
          (bidSuitSym === "♥" || bidSuitSym === "♠" ? 4 : 5);
        // A cuebid raise is LIMIT-RAISE-OR-BETTER (not game-forcing): game
        // shows extras unless the cheapest bid in the suit was already game.
        const cheapestCueAns = prevHighBid
          ? cheapestBidAbove(prevHighBid, bidSuitSym)
          : undefined;
        const gameForcedByLevel = cheapestCueAns === bid;
        const overcallSideC =
          bidderFirst !== auctionOpeningBid &&
          bidderPartnerFirstBid !== auctionOpeningBid;
        const extrasC = overcallSideC
          ? "a SOUND overcall (a maximum or a good 6-card suit)"
          : "an opener with extras beyond a minimum";
        if (cueAnsAtGame) {
          return gameForcedByLevel
            ? isPartner
              ? `${bid}: answering your CUEBID raise (limit raise or better) at the cheapest level the interference left — that level is already game, so it shows no extra strength.`
              : `${bid} from opponent: answering their partner's cuebid raise at the cheapest level, which is already game — no extra strength shown.`
            : isPartner
              ? `${bid}: ACCEPTING your CUEBID raise (limit raise or better, about 10+) — bidding game shows ${extrasC}; a minimum would sign off at the cheapest level.`
              : `${bid} from opponent: accepting their partner's cuebid raise (limit raise or better) — game shows ${extrasC}.`;
        }
        return isPartner
          ? `${bid}: the MINIMUM answer to your cuebid raise — nothing extra beyond the original bid. Pass with just a limit raise (10-12); bid on with more.`
          : `${bid} from opponent: the minimum answer to their partner's cuebid raise — no extra strength shown.`;
      }
      // Same-suit bid PULLING partner's 3NT signoff: a correction to play in
      // the long suit (extreme shape), NOT a strength-showing jump.
      if (
        bidderPartnerPreviousBid === "3NT" &&
        /^[45][♣♦]$/.test(bid) &&
        bid.slice(1) === bidderPreviousBid.slice(1)
      ) {
        return isPartner
          ? `${bid}: PULLING your 3NT to their long ${bid.includes("♦") ? "diamond" : "club"} suit — a wildly distributional hand (void or two singletons) where notrump is at risk. To play; no extra strength shown.`
          : `${bid} from opponent: pulling their partner's 3NT to the long minor — extreme shape, to play.`;
      }
      // 4M in the suit the bidder COMPLETED A TRANSFER to, over partner's
      // choice-of-games 3NT: a correction showing 3+ card support, no extras.
      if (
        bidderPartnerPreviousBid === "3NT" &&
        /^4[♥♠]$/.test(bid) &&
        bid.slice(1) === bidderPreviousBid.slice(1) &&
        /^[23][♥♠]$/.test(bidderPreviousBid) &&
        // the bidder opened notrump and completed partner's transfer
        !!auctionOpeningBid?.endsWith("NT") &&
        bidderFirst === auctionOpeningBid
      ) {
        return isPartner
          ? `${bid}: CORRECTING your choice-of-games 3NT to the major — 3+ card support for the suit you transferred to. The level shows a fit, not extra strength.`
          : `${bid} from opponent: correcting their partner's choice-of-games 3NT to the major with 3+ card support — no extra strength.`;
      }
      // Grade the rebid by its jump size: simple = minimum (≤15), single jump
      // = 16-18 invitational, jump to game+ = 19-21.
      const cheapestRebid = prevHighBid
        ? BID_ORDER.find(
            (b, i) =>
              i > BID_ORDER.indexOf(prevHighBid) && b.endsWith(bidSuitSym),
          )
        : undefined;
      const rebidJump =
        !!cheapestRebid && parseInt(bid[0]) - parseInt(cheapestRebid[0]) >= 1;
      const bidLvl = parseInt(bid[0]);
      const isMinorSuitR = bidSuitSym === "♣" || bidSuitSym === "♦";
      const atGame = bidLvl >= (isMinorSuitR ? 5 : 4);
      // A RESPONDER (partner opened a 1-level suit) jump-rebidding their own
      // suit is invitational, 10-12 — not opener's 16-18.
      const responderJumpR =
        rebidJump &&
        !atGame &&
        !!auctionOpeningBid &&
        /^1[♠♥♦♣]$/.test(auctionOpeningBid) &&
        bidderPartnerFirstBid === auctionOpeningBid;
      if (responderJumpR) {
        return isPartner
          ? `${bid}: the RESPONDER's JUMP rebid of their own suit — a good 6+ card suit with INVITATIONAL values (about 10-12 pts). Not forcing: pass with a minimum, bid game with extras.`
          : `${bid} from opponent: the responder's jump rebid of their suit — invitational, about 10-12 pts with a good 6+ card suit.`;
      }
      // The OPENER's partner already promised 10+ with a 2-level (or
      // higher) new suit: a jump to game needs less — about 16-18.
      const partnerNewSuitTwoPlus =
        !!bidderFirst &&
        bidderFirst === auctionOpeningBid &&
        !!bidderPartnerPreviousBid &&
        /^[2-3][♠♥♦♣]$/.test(bidderPartnerPreviousBid) &&
        bidderPartnerPreviousBid === bidderPartnerFirstBid &&
        bidderPartnerPreviousBid.slice(1) !== bidSuitSym;
      // The suit was already REBID (its strength shown): game now places
      // the contract.
      const suitAlreadyRebid =
        bidderPreviousBid !== bidderFirst &&
        bidderFirst?.slice(1) === bidSuitSym;
      // Only the OPENER's rebid carries the opener ranges below; a
      // responder, an overcaller, or a weak-two opener rebid on their own scale.
      const bidderOpenedR = !!bidderFirst && bidderFirst === auctionOpeningBid;
      const bidderRespondedR =
        !bidderOpenedR &&
        !!auctionOpeningBid &&
        bidderPartnerFirstBid === auctionOpeningBid;
      const sideOvercalledR =
        !!auctionOpeningBid && !bidderOpenedR && !bidderRespondedR;
      if (
        atGame &&
        rebidJump &&
        !suitAlreadyRebid &&
        (bidderRespondedR || sideOvercalledR)
      ) {
        const whoR = bidderRespondedR ? "the RESPONDER" : "the OVERCALLER";
        return isPartner
          ? `${bid}: ${whoR}'s JUMP TO GAME in their own suit — to play: a long, strong suit (6+) with enough for game opposite what ${bidderRespondedR ? "your opening and rebid showed" : "you have shown"}. Not the opener's 19-21 jump; pass.`
          : `${bid} from opponent: ${whoR.toLowerCase()}'s jump to game in their own suit — to play, a long strong suit with game values opposite their partner.`;
      }
      if (!atGame && !rebidJump) {
        // A WEAK-TWO opener answering partner's 2NT feature ask by rebidding
        // the suit: a minimum weak two with no outside feature.
        if (
          bidderOpenedR &&
          /^2[♦♥♠]$/.test(bidderFirst ?? "") &&
          bidderPreviousBid === bidderFirst &&
          bidderPartnerPreviousBid === "2NT" &&
          bid === `3${bidSuitSym}`
        ) {
          return isPartner
            ? `${bid}: answering your 2NT feature ask with a MINIMUM weak two (about 5-8 HCP) — no outside ace or king to show. Not forcing; pass unless you hold game values on your own.`
            : `${bid} from opponent: a minimum weak two answering their partner's 2NT ask — about 5-8 HCP, no feature.`;
        }
        if (bidderOpenedR && /^2[♦♥♠]$|^[34][♠♥♦♣]$/.test(bidderFirst ?? "")) {
          return isPartner
            ? `${bid}: the PREEMPTOR bidding their suit again — extra length/shape, still a weak hand (about 5-10 HCP). Not extra strength.`
            : `${bid} from opponent: the preemptor bidding their suit again — extra length, still weak (5-10 HCP).`;
        }
        if (sideOvercalledR) {
          return isPartner
            ? `${bid}: the OVERCALLER bidding their suit again — competing with extra length (usually 6+), within the overcall range (about 8-16). Not a promise of extra strength.`
            : `${bid} from opponent: the overcaller competing again in their suit — extra length, overcall range (about 8-16).`;
        }
        // Repeating a cue-bid of the OPPONENTS' suit: still a forcing cue
        // (asking for a stopper / showing values), never a natural rebid.
        if (opponentSuits.includes(bid.slice(1))) {
          return isPartner
            ? `${bid}: a CUE-BID of the opponents' suit again — artificial and forcing, usually asking you for a stopper there (bid 3NT with one) or showing a strong hand. Not natural ${suitFromBid(bid) ?? ""}.`
            : `${bid} from opponent: a repeated cue-bid of their opponents' suit — artificial, forcing (asking for a stopper).`;
        }
        if (bidderRespondedR && !partnerJumpShifted) {
          const pRebid = bidderPartnerPreviousBid ?? "";
          const partnerStrongRebid =
            /^[23]NT$/.test(pRebid) ||
            (/^2[♠♥♦♣]$/.test(pRebid) &&
              /^1[♠♥♦♣]$/.test(auctionOpeningBid ?? "") &&
              (SUIT_RANK[pRebid.slice(1)] ?? 0) >
                (SUIT_RANK[auctionOpeningBid.slice(1)] ?? 0));
          if (bidderMadeTwoOverOne)
            return isPartner
              ? `${bid}: the 2-over-1 RESPONDER rebidding their suit — 6+ cards with about 10-12 pts (the 2-over-1 promised 10+). Not forcing.`
              : `${bid} from opponent: the 2-over-1 responder rebidding their 6+ card suit — about 10-12, not forcing.`;
          if (!partnerStrongRebid)
            return isPartner
              ? `${bid}: the RESPONDER rebidding their own suit — a 6+ card suit with a minimum response (about 6-10). A SIGN-OFF: not forcing; pass.`
              : `${bid} from opponent: the responder's sign-off rebid of their suit — 6+ cards, about 6-10, not forcing.`;
        }
      }
      const strengthText = atGame
        ? !rebidJump || suitAlreadyRebid
          ? `GAME at ${rebidJump ? "a jump" : "the cheapest level the auction allows"} — ${suitAlreadyRebid ? "placing the contract; their strength was already shown by the earlier rebid of this suit" : "competing or accepting a forcing auction; the level itself shows no extra strength (a minimum is possible)"}`
          : partnerNewSuitTwoPlus
            ? `a JUMP TO GAME in their own suit opposite your ${bidderPartnerPreviousBid} (10+) — about 16-21 pts with a self-sufficient 6-7 card suit: game on combined values (slam is possible only at the top of the range)`
            : "a JUMP TO GAME in their own suit — about 19-21 pts with a self-sufficient 6-7 card suit (or, if partner's last bid was a cuebid of an enemy suit, simply accepting that forcing raise with no extra strength)"
        : rebidJump
          ? partnerNewSuitTwoPlus
            ? `a JUMP rebid after your ${bidderPartnerPreviousBid} response (10+) — a good 6+ card suit with extra values (about 15+), FORCING to game`
            : "a JUMP rebid — 16-18 pts with a good 6+ card suit, invitational (non-forcing)"
          : // A non-jumped rebid USUALLY shows a minimum (about 12-15), but
            // occasionally a stronger hand (16+) is stuck here too — no fit for
            // partner's suit, no stopper for NT, and a jump blocked by suit
            // length (5 cards can't safely jump to game). Don't over-promise a
            // specific range; the level alone can't rule out undisclosed extras.
            "usually minimum/competitive values (about 12-15) with extra length (a 6+ card suit, occasionally a good 5) — but if no other safe call exists (no fit, no NT stopper, jump blocked by length), a stronger hand can be stuck here too, planning to bid again";
      return isPartner
        ? `${bid} REBID of the same suit (they bid ${bidderPreviousBid} earlier): natural — ${strengthText}. NOT a weak-two or preempt opening.`
        : `${bid} from opponent: a REBID of the suit they already bid (${bidderPreviousBid}) — natural, ${atGame ? (!rebidJump || suitAlreadyRebid ? "game placed, no extra strength shown by the level" : partnerNewSuitTwoPlus ? "16-21 pts, self-sufficient suit (game opposite a 10+ response)" : "19-21 pts, self-sufficient suit") : rebidJump ? (partnerNewSuitTwoPlus ? "good 6+ suit, extras, forcing after the 2-level response" : "16-18 pts, good 6+ suit (invitational)") : "usually extra length with minimum values, though a stronger hand stuck without a safe alternative is possible too"}. Not an opening bid.`;
    }
    if (bidderPreviousBid.endsWith("NT")) {
      return isPartner
        ? `${bid}: a natural suit shown AFTER their earlier ${bidderPreviousBid} — a 5+ card suit offered as a strain (running from notrump or competing). Not an opening bid.`
        : `${bid} from opponent: a natural 5+ card suit shown after their earlier ${bidderPreviousBid} — offering the suit as the strain.`;
    }
    // FOURTH-SUIT FORCING: responder bids the one suit their side has not yet
    // shown (partner opened and rebid a new suit), uncontested and without a
    // jump — artificial and game-forcing.
    const partnerRebidFSF =
      prevHighBid === bidderPartnerPreviousBid ? prevHighBid : undefined;
    if (
      !!auctionOpeningBid &&
      /^1[♠♥♦♣]$/.test(auctionOpeningBid) &&
      bidderPartnerFirstBid === auctionOpeningBid &&
      !!partnerRebidFSF &&
      /^[1-3][♠♥♦♣]$/.test(partnerRebidFSF) &&
      // the fourth suit at the 1-level (1♣–1♦–1♥–1♠) is natural
      bid[0] !== "1" &&
      new Set([
        auctionOpeningBid.slice(1),
        partnerRebidFSF.slice(1),
        bidderPreviousBid.slice(1),
        bidSuitSym,
      ]).size === 4 &&
      cheapestBidAbove(partnerRebidFSF, bidSuitSym) === bid
    ) {
      return isPartner
        ? `${bid}: FOURTH-SUIT FORCING — artificial and GAME-FORCING. Does not promise ${suitFromBid(bid) ?? "clubs"}; asks you to describe further (NT with a stopper in this suit, support for their suit, or extra length).`
        : `${bid} from opponent: fourth-suit forcing — artificial and game-forcing, not natural.`;
    }
    // An opener's second suit may carry a strength message in its LEVEL:
    // skipping a still-available cheaper call in the suit = JUMP SHIFT
    // (19-21, game-forcing); a non-jump 2-level call in a suit ranking above
    // the opening = REVERSE (17+, forcing one round).
    {
      const bidderIsOpener =
        !!auctionOpeningBid &&
        bidderPreviousBid === auctionOpeningBid &&
        // A bid in a suit someone else has already shown is a CUEBID, not a
        // natural second suit — leave that to the generic text below.
        (!prevHighBid || prevHighBid.slice(1) !== bidSuitSym);
      const cheapestNewSuitT = prevHighBid
        ? BID_ORDER.find(
            (b, i) =>
              i > BID_ORDER.indexOf(prevHighBid) && b.endsWith(bidSuitSym),
          )
        : undefined;
      const isJumpShiftT =
        !!cheapestNewSuitT &&
        BID_ORDER.indexOf(bid) > BID_ORDER.indexOf(cheapestNewSuitT);
      const isReverseT =
        !isJumpShiftT &&
        /^2[♠♥♦♣]$/.test(bid) &&
        /^1[♠♥♦♣]$/.test(bidderPreviousBid) &&
        (SUIT_RANK[bidSuitSym] ?? 0) >
          (SUIT_RANK[bidderPreviousBid.slice(1)] ?? 0);
      if (bidderIsOpener && isJumpShiftT) {
        return isPartner
          ? `${bid}: a JUMP SHIFT (they skipped a cheaper available bid in this suit after opening ${bidderPreviousBid}) — a natural second suit with 19-21 pts, GAME-FORCING. Neither partner may pass below game.`
          : `${bid} from opponent: a JUMP SHIFT — a second suit alongside their ${bidderPreviousBid} opening, 19-21 pts and game-forcing for their side.`;
      }
      if (bidderIsOpener && isReverseT) {
        return isPartner
          ? `${bid}: a REVERSE (a 2-level second suit ranking above their ${bidderPreviousBid} opening) — natural, 17+ pts, forcing for one round. The first suit is longer than the second.`
          : `${bid} from opponent: a REVERSE — a second suit above their ${bidderPreviousBid} opening, showing 17+ pts, forcing one round for their side.`;
      }
    }
    return isPartner
      ? `${bid}: a SECOND suit (they bid ${bidderPreviousBid} earlier) — natural, usually 4+ cards here with the first suit at least as long. Not an opening bid. (If this is a suit the opponents bid, it is a cuebid showing a strong raise instead.)`
      : `${bid} from opponent: a second suit alongside their earlier ${bidderPreviousBid} — natural, not an opening bid.`;
  }

  switch (bid) {
    case "Pass":
      return "No bid — shows either a weak hand or a desire to defend.";

    case "1♣":
      return isPartner
        ? "Opening 1♣: typically 12–21 pts, often 3+ clubs or a balanced hand with no 5-card major."
        : "Opening 1♣ from opponent: 12–21 pts, natural clubs or balanced.";
    case "1♦":
      return isPartner
        ? "Opening 1♦: 12–21 pts, no 5-card major. Usually 4+ diamonds (3 only with exactly 4-4-3-2 shape)."
        : "Opening 1♦ from opponent: 12–21 pts, natural diamonds (usually 4+).";
    case "1♥":
      return isPartner
        ? "Opening 1♥: 12–21 pts, exactly 5+ hearts (SAYC 5-card major)."
        : "Opening 1♥ from opponent: 12–21 pts, 5+ hearts.";
    case "1♠":
      return isPartner
        ? "Opening 1♠: 12–21 pts, exactly 5+ spades (SAYC 5-card major)."
        : "Opening 1♠ from opponent: 12–21 pts, 5+ spades.";
    case "1NT": {
      // This is only an OVERCALL when a real bid preceded it; with nothing
      // before it, 1NT is an OPENING and the overcall range/stopper language
      // does not apply (it also can't be an overcall if partner opened it —
      // bidderPartnerPreviousBid would then be a real bid too).
      const wasOpening = !prevHighBid;
      return isPartner
        ? "Opening 1NT: balanced hand, exactly 15–17 HCP, no singleton/void."
        : wasOpening
          ? "Opening 1NT from opponent: balanced hand, exactly 15–17 HCP, no singleton/void."
          : "1NT from opponent: balanced 15–18 HCP (overcall range) with a stopper in partner's suit.";
    }

    case "2♣": {
      // Stayman only when the 1NT/2NT belongs to the BIDDER's own side (their
      // partner opened it) — when the 1NT was the bidder's OPPONENT's opening
      // instead, this direct 2♣ is CAPPELLETTI (one-suiter), not Stayman.
      const capp1NT =
        prevHighBid === "1NT" &&
        prevHighBid === auctionOpeningBid &&
        bidderPartnerPreviousBid !== undefined &&
        bidderPartnerPreviousBid !== "1NT";
      if (capp1NT) {
        return isPartner
          ? "2♣ directly over their 1NT opening: CAPPELLETTI — a one-suited hand (any suit), NOT natural clubs and NOT Stayman. Bid 2♦ to ask which suit if unsure."
          : "2♣ from opponent over their partner's 1NT: Cappelletti — a one-suiter (any suit), not natural clubs.";
      }
      // Stayman applies only when the 1NT/2NT belongs to the BIDDER's own
      // side (their partner bid it) — a natural NT bid elsewhere in the
      // auction (e.g. a 1NT RESPONSE to a suit opening) is not conventions-on.
      const staymanBase =
        bidderPartnerPreviousBid === undefined ||
        bidderPartnerPreviousBid === "none" ||
        bidderPartnerPreviousBid === prevHighBid;
      if ((prevHighBid === "1NT" || prevHighBid === "2NT") && staymanBase) {
        return isPartner
          ? `Stayman — asking if you (opener of ${prevHighBid}) hold a 4-card major. Respond: 2♥ (hearts), 2♠ (spades, no hearts), or 2♦ (no 4-card major).`
          : `Stayman over your partner's ${prevHighBid} — the opponent is asking opener for a 4-card major.`;
      }
      if (prevHighBid === "1NT" && !staymanBase) {
        return isPartner
          ? "2♣ OVERCALL over the 1NT (a natural response elsewhere in the auction, not partner's opening) — natural clubs or Michaels-style, not Stayman."
          : "2♣ from opponent: over a 1NT response (not an opening) — natural, not Stayman.";
      }
      return isPartner
        ? "2♣ opening: strong artificial forcing bid — 22+ HCP balanced OR 22+ total pts unbalanced. Demands a response."
        : isOpponent
          ? "2♣ from opponent: could be a natural club bid OR the Michaels cuebid (over your 1♣ opening) showing both majors."
          : "2♣: artificial strong opening (22+ pts) or Michaels cuebid showing both majors.";
    }
    case "2♦": {
      const capp1NTd =
        prevHighBid === "1NT" &&
        prevHighBid === auctionOpeningBid &&
        bidderPartnerPreviousBid !== undefined &&
        bidderPartnerPreviousBid !== "1NT";
      if (capp1NTd) {
        return isPartner
          ? "2♦ directly over their 1NT opening: CAPPELLETTI — shows BOTH MAJORS (5-4 or 5-5), NOT a transfer and not natural diamonds. Pick your better major."
          : "2♦ from opponent over their partner's 1NT: Cappelletti — both majors (5-4 or 5-5), not a transfer.";
      }
      // Jacoby Transfer to hearts — only when the 1NT/2NT belongs to the
      // BIDDER's own side (their partner bid it); a natural NT bid elsewhere
      // in the auction is not conventions-on.
      const transferBaseD =
        bidderPartnerPreviousBid === undefined ||
        bidderPartnerPreviousBid === "none" ||
        bidderPartnerPreviousBid === prevHighBid;
      if ((prevHighBid === "1NT" || prevHighBid === "2NT") && transferBaseD) {
        return isPartner
          ? `Jacoby Transfer to hearts — partner is asking you (${prevHighBid} opener) to bid 2♥, transferring to their heart suit.`
          : `Transfer to hearts over ${prevHighBid} — the opponent holds 5+ hearts and is asking opener to bid 2♥.`;
      }
      if (prevHighBid === "1NT" && !transferBaseD) {
        return isPartner
          ? "2♦ OVERCALL over the 1NT (a natural response elsewhere in the auction, not partner's opening) — natural diamonds, not a transfer."
          : "2♦ from opponent: over a 1NT response (not an opening) — natural, not a transfer.";
      }
      // Artificial 2♦ denial after Stayman
      if (prevHighBid === "2♣") {
        return isPartner
          ? "Stayman denial — no 4-card major. Partner will now know there is no major-suit fit."
          : "Stayman denial from opponent — no 4-card major.";
      }
      return isPartner
        ? "Weak 2♦: 5–10 HCP, 6-card diamond suit. Pre-emptive — limits hand and blocks opponents."
        : "2♦ from opponent: likely a Weak 2 (5–10 HCP, 6 diamonds) or possibly a convention.";
    }
    case "2♥": {
      const capp1NTh =
        prevHighBid === "1NT" &&
        prevHighBid === auctionOpeningBid &&
        bidderPartnerPreviousBid !== undefined &&
        bidderPartnerPreviousBid !== "1NT";
      if (capp1NTh) {
        return isPartner
          ? "2♥ directly over their 1NT opening: CAPPELLETTI — hearts plus a minor suit, NOT a transfer and not a plain natural heart overcall."
          : "2♥ from opponent over their partner's 1NT: Cappelletti — hearts plus a minor, not a transfer.";
      }
      // Jacoby Transfer to spades — only when the NT bid belongs to the
      // bidder's PARTNER (a 1NT/2NT opening or a natural 1NT OVERCALL both
      // carry transfers). A partner known to be silent ("none") means the 1NT
      // was an opponent's — the 2♥ is then natural, never a transfer.
      const transferBaseH =
        bidderPartnerPreviousBid === undefined ||
        bidderPartnerPreviousBid === prevHighBid;
      if ((prevHighBid === "1NT" || prevHighBid === "2NT") && transferBaseH) {
        return isPartner
          ? `Jacoby Transfer to spades — partner is asking you (the ${prevHighBid} bidder) to bid 2♠, transferring to their spade suit.`
          : `Transfer to spades over ${prevHighBid} — the opponent holds 5+ spades.`;
      }
      if (prevHighBid === "1NT" && !transferBaseH) {
        return isPartner
          ? "2♥ OVERCALL over the 1NT (a natural response elsewhere in the auction, not partner's opening) — natural hearts, not a transfer."
          : "2♥ from opponent: over a 1NT response (not an opening) — natural, not a transfer.";
      }
      return isPartner
        ? "Weak 2♥: 5–10 HCP, 6-card heart suit. Pre-emptive opening."
        : "2♥ from opponent: Weak 2 bid (5–10 HCP, 6 hearts). Disrupts your bidding space.";
    }
    case "2♠": {
      const capp1NTs =
        prevHighBid === "1NT" &&
        prevHighBid === auctionOpeningBid &&
        bidderPartnerPreviousBid !== undefined &&
        bidderPartnerPreviousBid !== "1NT";
      if (capp1NTs) {
        return isPartner
          ? "2♠ directly over their 1NT opening: CAPPELLETTI — spades plus a minor suit, NOT a minor-suit transfer and not a plain natural spade overcall."
          : "2♠ from opponent over their partner's 1NT: Cappelletti — spades plus a minor, not a transfer.";
      }
      // Minor-suit transfer after 1NT — only when that 1NT was the BIDDER's
      // own side's opening/rebid (conventions on); a natural 1NT elsewhere in
      // the auction (e.g. a 1NT RESPONSE to a suit opening) makes this a
      // natural weak-two-style overcall/opening instead, not a transfer.
      // Partner's own 1NT (opening OR natural overcall) carries the minor
      // transfer; a silent partner ("none") means the 1NT was an opponent's.
      const transferBase1NT =
        bidderPartnerPreviousBid === undefined ||
        bidderPartnerPreviousBid === "1NT";
      if (prevHighBid === "1NT" && transferBase1NT) {
        return isPartner
          ? "Minor-suit transfer — partner holds 6+ clubs or diamonds and is asking you to bid 3♣ (they will pass for clubs or correct to 3♦ for diamonds)."
          : "Minor-suit transfer over 1NT — the opponent holds a long minor.";
      }
      if (prevHighBid === "1NT" && !transferBase1NT) {
        return isPartner
          ? "2♠ OVERCALL over the 1NT (a natural response elsewhere in the auction, not partner's opening) — natural, good 5+ card spade suit, roughly 8-16 HCP. Not a transfer."
          : "2♠ from opponent: natural overcall over a 1NT response — good 5+ card spade suit, roughly 8-16 HCP. Not a transfer.";
      }
      return isPartner
        ? "Weak 2♠: 5–10 HCP, 6-card spade suit. Pre-emptive opening."
        : "2♠ from opponent: Weak 2 bid (5–10 HCP, 6 spades).";
    }
    case "2NT": {
      const capp2NT =
        prevHighBid === "1NT" &&
        prevHighBid === auctionOpeningBid &&
        bidderPartnerPreviousBid !== undefined &&
        bidderPartnerPreviousBid !== "1NT";
      if (capp2NT) {
        return isPartner
          ? "2NT directly over their 1NT opening: CAPPELLETTI — shows BOTH MINORS (5-4 or 5-5), NOT natural notrump."
          : "2NT from opponent over their partner's 1NT: Cappelletti — both minors (5-4 or 5-5), not natural notrump.";
      }
      if (isPartner) {
        // If a suit opening came before this 2NT, it's a response (13-15 HCP), not a 2NT opening
        if (prevHighBid && /^1[♣♦♥♠]$/.test(prevHighBid)) {
          return "2NT response to partner's opening: 13–15 HCP, balanced. Game-forcing — showing enough for game opposite a minimum opener.";
        }
        return "2NT opening: balanced 20–21 HCP. Responds similarly to 1NT but at a higher level.";
      }
      // Opponent's 2NT
      if (prevHighBid && /^1[♣♦♥♠]$/.test(prevHighBid)) {
        return "2NT response from opponent: 13–15 HCP, balanced (game-forcing).";
      }
      // The auction's FIRST bid is an opening — the Unusual 2NT reading only
      // exists over an opponent's earlier opening.
      if (!prevHighBid || bid === auctionOpeningBid) {
        return "2NT opening from opponent: balanced 20–21 HCP.";
      }
      return "2NT from opponent: Unusual 2NT overcall — shows the two lowest unbid suits (usually both minors), 5-5 or better.";
    }

    case "3♣":
    case "3♦":
    case "3♥":
    case "3♠":
      return isPartner
        ? `Pre-emptive ${bid} opening: 5–10 HCP, 7-card suit. Designed to crowd the opponents out of the auction.`
        : `Pre-emptive ${bid} from opponent: 7-card suit, 5–10 HCP. Blocking bid.`;
    case "3NT":
      return isPartner
        ? "3NT opening: GAMBLING (SAYC) — a solid running 7-card minor (AKQxxxx+) with little outside strength. Pass with the side suits stopped; bid 4♣ pass-or-correct without them. (25-27 balanced hands open 2♣ and rebid 3NT instead.)"
        : "3NT opening from opponent: Gambling — a solid 7-card minor, little outside strength.";

    case "4♣":
    case "4♦": {
      // A SPLINTER: a double jump in a new (non-opening) suit, made as the
      // bidder's FIRST response to partner's 1-of-a-major/minor opening,
      // agreeing that opening suit as trumps and showing a singleton/void in
      // the bid suit. Distinguish from Gerber (asks for aces, doesn't AGREE a
      // new trump suit) by checking prevHighBid was a 1-level suit OPENING
      // and this is the bidder's first real call in a NEW suit.
      const splinterFloorHi =
        !!prevHighBid &&
        /^1[♠♥♦♣]$/.test(prevHighBid) &&
        prevHighBid === auctionOpeningBid &&
        bidderPreviousBid === undefined &&
        bid.slice(1) !== prevHighBid.slice(1);
      if (splinterFloorHi) {
        const openSuitName = suitFromBid(prevHighBid) ?? "clubs";
        const shortSuitName = bid.includes("♣") ? "clubs" : "diamonds";
        return isPartner
          ? `${bid}: a SPLINTER — a game-forcing raise of your ${openSuitName} opening (4+ trump support) showing a singleton or void in ${shortSuitName}. NOT Gerber, NOT natural — the level is entirely about shortness, not strength beyond the game-force minimum.`
          : `${bid} from opponent: a splinter raise of their partner's ${openSuitName} opening, showing shortness in ${shortSuitName} — not Gerber, not natural.`;
      }
      // Gerber exists only directly over the partner's notrump; over a
      // suit 4♣ is natural (Blackwood is the ace ask once a suit is agreed).
      if (bid === "4♣") {
        const overPartnerNT =
          !!prevHighBid &&
          prevHighBid.endsWith("NT") &&
          prevHighBid === bidderPartnerPreviousBid;
        if (overPartnerNT)
          return "4♣: Gerber — asks partner how many aces they hold. Responses: 4♦=0/4, 4♥=1, 4♠=2, 4NT=3.";
        return isPartner
          ? "4♣: natural — a long club suit, competing or preemptive at the 4-level (not Gerber: that ace ask exists only directly over notrump)."
          : "4♣ from opponent: natural — long clubs, competing or preemptive.";
      }
      if (bidderPartnerPreviousBid === "4♣" && prevHighBid === "4♣")
        return "4♦: a Gerber ace-response if partner's 4♣ asked over notrump (0 or 4 aces); otherwise natural long diamonds.";
      return isPartner
        ? "4♦: natural — a long diamond suit, competing or preemptive at the 4-level."
        : "4♦ from opponent: natural — long diamonds, competing or preemptive.";
    }
    case "4♥":
    case "4♠": {
      if (bid === auctionOpeningBid) {
        const suitNm = bid === "4♥" ? "heart" : "spade";
        return isPartner
          ? `${bid} OPENING: preemptive — a 7-8 card ${suitNm} suit with a weak hand (under opening values). Shape-based blocking bid, not strength.`
          : `${bid} opening from opponent: preempt — 7-8 card ${suitNm} suit, weak hand.`;
      }
      // A splinter over partner's 1-level opening (e.g. 1♦-4♥ or 1♠-4♥),
      // made as the bidder's first response: a DOUBLE jump in a new suit
      // agrees the opening suit as trumps and shows shortness in the bid
      // suit — not a natural game bid in it. (4♠ over 1♥ is a TRIPLE jump —
      // preemptive to play — so require exactly a double jump.)
      const splinterFloorMaj =
        !!prevHighBid &&
        /^1[♠♥♦♣]$/.test(prevHighBid) &&
        prevHighBid === auctionOpeningBid &&
        bidderPreviousBid === undefined &&
        bid.slice(1) !== prevHighBid.slice(1) &&
        (() => {
          const cheapest = BID_ORDER.find(
            (b, i) =>
              i > BID_ORDER.indexOf(prevHighBid) && b.endsWith(bid.slice(1)),
          );
          return !!cheapest && parseInt(bid[0]) - parseInt(cheapest[0]) === 2;
        })();
      if (splinterFloorMaj) {
        const openSuitName3 = prevHighBid.includes("♠")
          ? "spades"
          : prevHighBid.includes("♥")
            ? "hearts"
            : prevHighBid.includes("♣")
              ? "clubs"
              : "diamonds";
        const shortSuitName2 = bid === "4♥" ? "hearts" : "spades";
        return isPartner
          ? `${bid}: a SPLINTER — a game-forcing raise of your ${openSuitName3} opening (4+ trump support) showing a singleton or void in ${shortSuitName2}. NOT a natural game bid in ${shortSuitName2}.`
          : `${bid} from opponent: a splinter raise of their partner's ${openSuitName3} opening, showing shortness in ${shortSuitName2} — not a natural game bid.`;
      }
      const suitNm2 = bid === "4♥" ? "hearts" : "spades";
      // Responder's first call: a NEW major at game over the opponents'
      // interference (1♦–(3♠)–4♥) — natural, to play, with opening-ish values.
      if (
        bidderPreviousBid === undefined &&
        !!bidderPartnerPreviousBid &&
        bidderPartnerPreviousBid === auctionOpeningBid &&
        /^[1-3][♠♥♦♣]$/.test(bidderPartnerPreviousBid) &&
        bidderPartnerPreviousBid.slice(1) !== bid.slice(1) &&
        !!prevHighBid &&
        prevHighBid !== bidderPartnerPreviousBid
      ) {
        return isPartner
          ? `${bid}: a NEW suit at game over the interference — natural and TO PLAY: a long (6+) ${suitNm2} suit with about opening values, enough for game opposite your opening. Not a raise and not a preempt; pass.`
          : `${bid} from opponent: a natural new suit at game over the interference — long ${suitNm2}, about opening values, to play.`;
      }
      return isPartner
        ? `${bid}: game bid in ${suitNm2}. Strong hand with a fit in ${suitNm2}, usually 5+ ${suitNm2} and 10+ total pts combined.`
        : `${bid} from opponent: game pre-empt, 8-card ${suitNm2} suit.`;
    }
    case "4NT":
      return "4NT: Blackwood — asks partner how many aces they hold. Responses: 5♣=0/4, 5♦=1, 5♥=2, 5♠=3. OR a quantitative invite to 6NT if no suit has been agreed.";

    case "5NT":
      return "5NT: either a Blackwood king ask (after 4NT ace ask) — responses 6♣=0/4, 6♦=1, 6♥=2, 6♠=3 — OR the Grand Slam Force if jumped to directly (asks partner to bid 7 with 2 of top 3 trump honors).";

    case "Double": {
      const prevIsSuit = !!prevHighBid && !prevHighBid.includes("NT");
      const prevLevel = prevHighBid ? parseInt(prevHighBid[0]) || 1 : 0;
      const who = isPartner ? "Partner's" : "The opponent's";
      // A NEGATIVE double requires that the DOUBLER'S OWN SIDE opened the
      // auction and an opponent then overcalled — i.e. the doubler's partner
      // already made a real bid.  A double of an opponent's OPENING (the
      // doubler's side has not bid) is a TAKEOUT double.  We can only tell the
      // two apart when the caller threads the doubler's partner's prior action:
      //   "none"        → partner is known silent → takeout
      //   a real bid    → partner opened → negative
      //   undefined     → unknown context → describe both possibilities
      const dpb = bidderPartnerPreviousBid;
      const doublerSideOpened =
        !!dpb &&
        dpb !== "none" &&
        dpb !== "Pass" &&
        dpb !== "Double" &&
        dpb !== "Redouble";
      const doublerPartnerKnownSilent = dpb === "none";
      const takeoutText = `${who} Takeout Double: a double of the opponents' bid showing opening values (12+) with shortness in that suit and support for the unbid suits — asking partner to bid their best unbid suit. (With 19+ balanced, the doubler plans to bid notrump next.)`;
      // The DOUBLER personally opened the auction (e.g. 1♦ ... Double): their
      // double is a REOPENING/OPTIONAL double, not negative and not pure
      // penalty — different story from a responder's double.
      const doublerWasOpener =
        !!auctionOpeningBid &&
        bidderPreviousBid === auctionOpeningBid &&
        isRealBid(auctionOpeningBid);
      // Compute which suits are actually unbid (neither the doubler's side's
      // opening nor the opponents' overcall) — a generic "often the unbid
      // major(s)" parenthetical is wrong whenever both majors are already
      // bid (leaving only the minors unbid) or only one major is unbid.
      const unbidSuitNames = SUIT_NAMES.filter(
        (s) =>
          !auctionOpeningBid?.includes(suitSymbol(s)) &&
          !prevHighBid?.includes(suitSymbol(s)),
      );
      const unbidDesc =
        unbidSuitNames.length > 0
          ? `the unbid suit${unbidSuitNames.length > 1 ? "s" : ""} (${unbidSuitNames.join(" and ")})`
          : "the unbid suit(s)";
      const negativeText = `${who} Negative Double (Sputnik): their side opened and an opponent overcalled, so this double shows ${unbidDesc} — NOT penalty. About 6+ pts, asking partner to bid a best unbid suit.`;

      // The doubler's side opened in NOTRUMP: a double of the interference is
      // PENALTY (bidding stays natural over our own 1NT), never negative.
      if (doublerSideOpened && dpb.endsWith("NT")) {
        return `${who} Penalty Double: their side opened ${dpb}, so a double of the interference is PENALTY — about 8+ HCP, often with length/strength in the overcalled suit. ${isPartner ? "Pass and collect unless you are very distributional." : "Their partner is expected to pass."}`;
      }
      // The DOUBLER personally bid NOTRUMP earlier (a 1NT overcall or
      // opening) and now doubles the opponents' runout: penalty-suggestive —
      // a MAXIMUM with their suit held, NOT takeout (the NT bid already
      // described the hand; there is no shortness to show).
      if (prevIsSuit && bidderPreviousBid?.endsWith("NT")) {
        return isPartner
          ? `${who} Double After Their Own ${bidderPreviousBid}: having already shown a balanced range, this double of the ${prevHighBid} runout is PENALTY-SUGGESTIVE — a maximum with their suit held. Pass and defend with most hands; pull only a bust with a long suit.`
          : `${who} Double After Their Own ${bidderPreviousBid}: they showed a balanced range earlier, so this double of the ${prevHighBid} runout shows a maximum with the suit held — penalty-suggestive; their partner usually passes.`;
      }
      if (prevIsSuit && prevLevel <= 2) {
        if (doublerWasOpener)
          return `${who === "Partner's" ? "Partner's" : "The opponent's"} Reopening Double: the opener doubling the overcall — extra values with tolerance for the unbid suits, inviting partner to bid a suit or convert to penalty with length in the overcalled suit.`;
        if (doublerSideOpened) return negativeText;
        if (doublerPartnerKnownSilent) return takeoutText;
        // Unknown who-opened context: describe both, leaning takeout.
        return "Likely a Takeout or Negative Double: after a low-level suit bid this shows the unbid suits, not penalty. If the doubler's side opened it is a negative double (~6+ pts); if the opponents opened it is a takeout double (12+ pts). Either way, bid your best unbid suit.";
      }
      // Above 2♠: the story depends on WHO doubles. The OPENER doubling the
      // opponents' preempt is OPTIONAL ("do something intelligent") — SAYC
      // treats doubles of preempts as takeout-flavored, not pure penalty.
      if (prevIsSuit && doublerWasOpener && prevLevel >= 3) {
        return `${who} Optional Double of the preempt: the opener showing EXTRA values (16+) with shortness in the preempt suit — "do something intelligent." Partner passes for penalty with trump tricks or a flat hand, or pulls to a long suit with shape. Doubles of preempts are takeout-flavored in SAYC, not pure penalty.`;
      }
      // A RESPONDER's double above 2♠: negative doubles are off, so it is
      // penalty-oriented, showing trump tricks and a desire to defend.
      if (prevIsSuit && doublerSideOpened) {
        return `${who} Penalty-Oriented Double: their side opened, but negative doubles apply only through 2♠ in SAYC — a double of ${prevHighBid} shows trump tricks and defensive values, suggesting the contract goes down. (Some pairs agree to play negative doubles through 3♠; check the partnership agreement.)`;
      }
      // The DOUBLER had previously OVERCALLED a suit: this later double shows
      // EXTRA values ("action double") — takeout-flavored, not pure penalty.
      if (
        prevIsSuit &&
        bidderPreviousBid &&
        /^[1-7][♠♥♦♣]$/.test(bidderPreviousBid) &&
        bidderPreviousBid !== auctionOpeningBid
      ) {
        return isPartner
          ? `${who} Action Double: having already overcalled ${bidderPreviousBid}, this double shows a MAXIMUM hand with extra values — takeout-flavored ("do something"). Bid a suit with shape, or pass to defend with length in their suit.`
          : `${who} Action Double: they overcalled ${bidderPreviousBid} earlier, so this double shows extra values (a maximum overcall) inviting their partner to bid or defend — not pure penalty.`;
      }
      // A higher-level suit double from PARTNER is treated as takeout (modern
      // style doubles of suit contracts through ~4 of a minor are takeout-ish).
      if (isPartner && prevIsSuit) {
        return takeoutText;
      }
      // No suit context at all: a bare double from partner reads as takeout by
      // default; from an opponent it reads as penalty.
      if (!prevHighBid) {
        return isPartner
          ? takeoutText
          : "Penalty Double: opponent believes they can defeat the contract — shows strong holdings in the bid suit.";
      }
      if (prevHighBid.includes("NT")) {
        // A double of a 1NT RESPONSE (their side opened a suit first) is a
        // STRENGTH double, not penalty of a 6-10 bid.
        if (
          prevHighBid === "1NT" &&
          auctionOpeningBid &&
          /^[1-7][♠♥♦♣]$/.test(auctionOpeningBid)
        ) {
          return isPartner
            ? "Partner's Strength Double of the 1NT response: their 1NT showed only 6-10, so this double announces a very strong hand (16+, often more) — bid your best unbid suit; partner will describe further (a notrump rebid shows 19-21 balanced)."
            : "The opponent's Strength Double of the 1NT response: a very strong hand (16+), asking their partner to bid — not a penalty double of the 6-10 response.";
        }
        return "Penalty Double of NT: opponent believes they can defeat the notrump contract — shows 14+ HCP with strong holdings. Generally, pass and collect the penalty.";
      }
      return "Penalty Double: opponent believes they can defeat the contract — shows strong holdings in the bid suit. Could also be lead-directing in slam auctions.";
    }
    case "Redouble":
      return "Redouble: shows 10+ HCP and suggests you/partner can make the doubled contract. Also used as SOS redouble to ask partner to pick another suit.";

    default:
      return `${bid}: a bid showing values in the named suit or notrump at that level.`;
  }
}

import {
  getResponseTo1NTOvercall,
  getResponseToDouble,
  getResponseToJumpOC,
  getResponseToMichaels,
  getResponseToNatural2NTOvercall,
  getResponseToPreemptOC,
  getResponseToSimpleOC,
  getResponseToUnusual2NT,
} from "./advances";
import {
  BID_ORDER,
  cheapestBidAbove,
  highestBid,
  isRealBid,
} from "./bid-order";
import {
  getBlackwoodAceResponse,
  getBlackwoodFollowUp,
  getBlackwoodKingsResponse,
  getGerberFollowUp,
  getGerberKingsResponse,
  getGrandSlamForceResponse,
  getKingsFollowUp,
  getMinorTransferFollowUp,
  getTransferFollowUp,
} from "./conventions";
import {
  getAfterOwnDouble,
  getPassedResponderCompete,
  getRebidAfterNegativeDouble,
  getRespondingToSuitAfterDouble,
  getResponseTo1NTDoubled,
} from "./double-rebids";
import {
  isMajor,
  analyzeHand,
  SUIT_NAMES,
  suitFromBid,
  suitSymbol,
} from "./hand-evaluation";
import { getRebidAfterNT, getResponderNTRebid } from "./nt-rebids";
import {
  getJacoby2NTOpenerRebid,
  getRebidAfterSuit,
} from "./opener-suit-rebids";
import { refineOpenerRebid } from "./opener-rebid-refinements";
import {
  refineAdvancerRebid,
  refineResponderRebid,
} from "./second-turn-refinements";
import { getOpeningBid } from "./openings";
import { getCappellettiAdvance, getOvercall } from "./overcalls";
import {
  getResponseTo3NTOpening,
  getResponseToOneNT,
  getResponseToPreempt,
  getResponseToTwoClub,
  getResponseToTwoClubInterference,
  getResponseToTwoNT,
  getResponseToWeak2,
} from "./responses";
import {
  getAdvancerRebid,
  getOvercallerRebid,
  getProtectiveRebid,
  getRespondToPartnerInvitation,
  getResponderRebid,
} from "./second-turn-rebids";
import { auctionFixes } from "./auction-fixes";
import { contextualFallback } from "./contextual-fallback";
import {
  DOUBLE_NOT_AVAILABLE,
  INTENDED_BID_UNAVAILABLE,
  isGameOrMore,
  rec,
  REDOUBLE_NOT_AVAILABLE,
} from "./refinement-helpers";
import {
  advanceBalancingOvercall,
  cappellettiDoubledOverride,
  cappellettiJumpAnswer,
  keepGameForce,
  leadDirectingAdvance,
  negativeDoubleInContext,
  notrumpOpenerOverride,
  oneNTRebidContinuation,
  weakTwoAskFollowUp,
  raiseFirstInCompetition,
  competeWithValues,
  respondToSuitOpening,
  staymanOpenerRebidInContext,
  staymanResponseInContext,
  strongAdvanceOwnSuit,
} from "./situation-handlers";
import type { AuctionContext, BidRecommendation, Hand } from "./types";

/**
 * When a takeout double beats the base overcall (or pass): 18+ doubles
 * first; 12-16 with shortness in their suit and the unbid major(s) doubles
 * rather than overcall a minor; 15+ in the balancing seat doubles (then
 * notrump).
 */
function doubleFirst(
  hand: Hand,
  context: AuctionContext,
  base: BidRecommendation,
): BidRecommendation {
  const theirs = context.rhoBid;
  if (!theirs || !/^[1-3][♣♦♥♠]$/.test(theirs) || context.lastCall !== theirs)
    return base;
  if (isRealBid(context.partnerBid) || context.partnerBid === "Double")
    return base;
  const their = suitFromBid(theirs)!;
  const unbid = SUIT_NAMES.filter(
    (n) =>
      n !== their &&
      !(isRealBid(context.lhoBid) && context.lhoBid.endsWith(suitSymbol(n))),
  );
  const majors = unbid.filter((n) => isMajor(n));
  const isOvercall = /Overcall/.test(base.category) && isRealBid(base.bid);
  const takeoutShape =
    hand[their] <= 1 &&
    majors.every((n) => hand[n] >= 4) &&
    unbid.every((n) => hand[n] >= 3);
  const why =
    // (the SAYC booklet still overcalls a 5-card suit with 18)
    hand.hcp >= 19 &&
    hand[their] <= 3 &&
    !base.bid.endsWith("NT") &&
    (isOvercall || base.bid === "Pass")
      ? `With ${hand.hcp} HCP you are too strong to overcall: double first, then bid your suit.`
      : isOvercall &&
          /^2[♣♦]$/.test(base.bid) &&
          hand.hcp >= 12 &&
          hand.hcp <= 16 &&
          takeoutShape
        ? `With shortness in their suit and ${majors.map((n) => `4+ ${n}`).join(" and ")}, a takeout double finds the major fit that a ${base.bid} overcall would miss.`
        : base.bid === "Pass" &&
            context.balancing &&
            hand.hcp >= 15 &&
            hand[their] <= 3
          ? `In the balancing seat with ${hand.hcp} HCP, double first (planning to bid notrump next) — too strong for a balancing 1NT.`
          : undefined;
  return why
    ? rec(
        hand,
        "Double",
        "Takeout Double (Better Than an Overcall)",
        why,
        "Takeout — bid your best suit.",
      )
    : base;
}

/**
 * After my 1NT response, opener's new suit: with a 6+ card suit of my own
 * and at most 2 cards in opener's suit, sign off in mine at the 2-level.
 */
function longSuitOverNTRebid(
  hand: Hand,
  context: AuctionContext,
  base: BidRecommendation,
): BidRecommendation {
  const pBid = context.partnerBid ?? "";
  const pSuit = suitFromBid(pBid);
  if (base.bid !== "Pass" || context.myPreviousBid !== "1NT" || !pSuit)
    return base;
  const shown = [context.partnerFirstBid, pBid].map((b) => b?.[1]);
  const mine = SUIT_NAMES.find(
    (n) => hand[n] >= 6 && !shown.includes(suitSymbol(n)),
  );
  const bid = mine ? cheapestBidAbove(pBid, suitSymbol(mine)) : undefined;
  // (a 7-card suit beats opener's suit even facing 3 cards)
  if (
    !mine ||
    !bid ||
    bid[0] !== "2" ||
    hand[pSuit] > (hand[mine] >= 7 ? 3 : 2)
  )
    return base;
  return rec(
    hand,
    bid,
    "Sign Off in Your Long Suit",
    `With ${hand[mine]} ${mine} and only ${hand[pSuit]} ${pSuit}, your suit is the better partscore: ${bid} — to play.`,
    `${hand[mine]}+ ${mine}, weak — to play.`,
  );
}

/** After my own earlier double (see getAfterOwnDouble). */
function afterOwnDouble(
  hand: Hand,
  context: AuctionContext,
): BidRecommendation {
  // The pressure point is the HIGHER of the two opponents' bids — the
  // advice refers to where the opponents now stand, not merely to RHO's
  // earlier overcall.
  const oppHighAOD = highestBid([context.rhoBid, context.lhoBid]);
  return getAfterOwnDouble(
    hand,
    context.partnerBid,
    oppHighAOD ?? context.rhoBid,
    context.partnerOpened ?? false,
    context.partnerFirstBid,
    context.doubleWasLeadDirecting ?? false,
    context.doubledBid,
    // I opened: my double was a reopening double
    !!context.myFirstBid &&
      isRealBid(context.myFirstBid) &&
      context.myFirstBid === context.auctionOpeningBid &&
      !context.partnerOpened,
    context.myActionWasBalancing ?? false,
  );
}

// ─── Main Router ─────────────────────────────────────────────────────────────

function getRecommendationRaw(
  hand: Hand,
  context: AuctionContext,
): BidRecommendation {
  const vul = context.vulnerability ?? "none";

  switch (context.situation) {
    case "opening":
      return getOpeningBid(hand, vul, context.openingSeat);

    case "responding-1nt": {
      // A later turn after my double of their interference over partner's
      // 1NT: they have found their spot. Double again only with length in
      // their (now known) suit; otherwise leave it to partner.
      if (context.myPreviousBid === "Double") {
        const theirs = highestBid([context.lhoBid, context.rhoBid]);
        const theirSuit = suitFromBid(theirs);
        const penalty =
          !!theirSuit && hand[theirSuit] >= 4 && hand.hcp >= 8;
        return rec(
          hand,
          penalty ? "Double" : "Pass",
          penalty
            ? "Penalty Double (Length in Their Suit)"
            : "Pass — Already Showed Values With the Double",
          penalty
            ? `Your earlier double showed values; now their ${theirs} names a real suit and you hold ${hand[theirSuit!]} of them — double for penalty.`
            : `Your earlier double already showed your values. Their ${theirs ?? "call"} is where they want to play and you hold only ${theirSuit ? `${hand[theirSuit]} ${theirSuit}` : "no length there"} — pass and let partner, who heard your double, decide.`,
          penalty ? `Penalty — ${hand[theirSuit!]}+ ${theirSuit}.` : "Nothing new to show.",
        );
      }
      return getResponseToOneNT(hand, context.rhoBid);
    }

    case "responding-2nt": {
      const r2 = getResponseToTwoNT(hand, context.after2COpening ?? false);
      // Systems are OFF over their interference: bids are natural.
      const intf2 = context.rhoBid;
      if (isRealBid(intf2) && /Transfer|Stayman/.test(r2.category)) {
        const major = (["spades", "hearts"] as const).find(
          (n) => hand[n] >= 5 && !intf2.endsWith(suitSymbol(n)),
        );
        const nat = major
          ? cheapestBidAbove(intf2, suitSymbol(major))
          : undefined;
        if (nat && nat[0] === "3")
          return rec(
            hand,
            nat,
            "Natural Major Over Their Interference",
            `Their ${intf2} turns transfers and Stayman off — bids are natural. Show your ${hand[major!]}-card ${major}: ${nat} (forcing; partner chooses 3NT or game in ${major}).`,
            `${hand[major!]}+ ${major}, natural.`,
          );
        if (
          BID_ORDER.indexOf("3NT") > BID_ORDER.indexOf(intf2) &&
          hand.hcp >= 4
        )
          return rec(
            hand,
            "3NT",
            "3NT Over Their Interference",
            `Their ${intf2} turns conventions off. With ${hand.hcp} HCP opposite partner's 20-21, bid game: 3NT.`,
            "Game values — to play.",
          );
        return rec(
          hand,
          "Pass",
          "Pass Over Their Interference",
          `Their ${intf2} turns conventions off and you have nothing natural to show: pass.`,
          "Nothing to add.",
        );
      }
      return r2;
    }

    case "responding-3nt-opening":
      return getResponseTo3NTOpening(hand);

    case "responding-suit":
      return respondToSuitOpening(hand, context);

    case "responding-2c":
      return isRealBid(context.rhoBid)
        ? getResponseToTwoClubInterference(hand, context.rhoBid)
        : getResponseToTwoClub(hand);

    case "responding-weak2": {
      const w2Interference = highestBid([context.lhoBid, context.rhoBid]);
      const w2Contested =
        isRealBid(context.rhoBid) ||
        isRealBid(context.lhoBid) ||
        context.rhoBid === "Double" ||
        context.lhoBid === "Double";
      return getResponseToWeak2(
        hand,
        context.partnerBid ?? "2♥",
        w2Contested,
        w2Interference,
      );
    }

    case "responding-preempt": {
      const preemptInterference = highestBid([context.lhoBid, context.rhoBid]);
      const rp = getResponseToPreempt(
        hand,
        context.partnerBid ?? "3♥",
        preemptInterference,
      );
      // A big fit for partner's minor preempt plus shortness: play the
      // minor game, not a 5-card major opposite a likely singleton.
      const pm = context.partnerBid ?? "";
      if (
        /^3[♣♦]$/.test(pm) &&
        /^4[♥♠]$/.test(rp.bid) &&
        hand[suitFromBid(pm)!] >= 4 &&
        SUIT_NAMES.some((n) => hand[n] === 0) &&
        BID_ORDER.indexOf(`5${pm[1]}`) >
          BID_ORDER.indexOf(preemptInterference ?? pm)
      )
        return rec(
          hand,
          `5${pm[1]}`,
          "Raise the Minor Preempt to Game (Big Fit, Void)",
          `Partner's ${pm} shows 7 ${suitFromBid(pm)}; with ${hand[suitFromBid(pm)!]} more you have an 11-card fit and a void — play the minor game, not a major partner is likely short in: 5${pm[1]}.`,
          "Big fit — game in your minor.",
        );
      return rp;
    }
    case "overcalling": {
      const oc = getOvercall(
        hand,
        context.rhoBid ?? "1♠",
        vul,
        context.lhoBid,
        context.partnerBid,
        context.balancing,
        context.auctionOpeningBid,
      );
      // They bid two suits (1x P 1y): with 12+ and 4+ in both unbid suits,
      // a takeout double shows them.
      const theirSuits = [context.lhoBid, context.rhoBid].filter(
        (b): b is string => !!b && /^1[♣♦♥♠]$/.test(b),
      );
      const unbid = SUIT_NAMES.filter(
        (n) => !theirSuits.some((b) => b[1] === suitSymbol(n)),
      );
      if (
        oc.bid === "Pass" &&
        theirSuits.length === 2 &&
        theirSuits[0][1] !== theirSuits[1][1] &&
        !isRealBid(context.partnerBid) &&
        context.partnerBid !== "Double" &&
        hand.hcp >= 12 &&
        unbid.every((n) => hand[n] >= 4)
      )
        return rec(
          hand,
          "Double",
          "Takeout Double of Their Two Suits",
          `The opponents have bid ${theirSuits.join(" and ")}. With ${hand.hcp} HCP and 4+ cards in both unbid suits (${unbid.join(", ")}), double for takeout — partner picks one.`,
          `12+ HCP, 4+ ${unbid.join(" and ")}.`,
        );
      // Too strong to pass: overcall a 5+ card suit at the 2-level.
      const longSuit = SUIT_NAMES.filter(
        (n) => hand[n] >= 5 && !theirSuits.some((b) => b[1] === suitSymbol(n)),
      ).sort((a, b) => hand[b] - hand[a])[0];
      const strongOC = longSuit
        ? cheapestBidAbove(
            highestBid([context.lhoBid, context.rhoBid]),
            suitSymbol(longSuit),
          )
        : undefined;
      if (
        oc.bid === "Pass" &&
        hand.hcp >= 16 &&
        // (19+ with at most 3 of their suit doubles first instead)
        !(
          hand.hcp >= 19 && hand[suitFromBid(context.rhoBid) ?? "clubs"] <= 3
        ) &&
        strongOC &&
        strongOC[0] === "2" &&
        context.rhoBid !== "1NT" &&
        context.lhoBid !== "1NT"
      )
        return rec(
          hand,
          strongOC,
          "Overcall Your Long Suit (Too Strong to Pass)",
          `With ${hand.hcp} HCP and ${hand[longSuit]} ${longSuit}, you are far too strong to pass: overcall ${strongOC}.`,
          `${hand[longSuit]}+ ${longSuit}, a sound overcall.`,
        );
      const ocFinal = competeWithValues(
        hand,
        context,
        doubleFirst(hand, context, oc),
      );
      // Over their strong 2♣ a double only asks for a club lead — never
      // takeout (checked after the overrides above).
      if (
        ocFinal.bid === "Double" &&
        context.rhoBid === "2♣" &&
        context.auctionOpeningBid === "2♣" &&
        hand.clubs < 5
      )
        return oc.bid !== "Double"
          ? oc
          : rec(
              hand,
              "Pass",
              "Pass Over Their Strong 2♣",
              "Their 2♣ is strong and artificial: a double would only ask partner to lead a club, and you have no club suit. With no long suit to show, pass.",
              "Nothing to show over their strong 2♣.",
            );
      return ocFinal;
    }

    case "negative-double": {
      const nd = raiseFirstInCompetition(
        hand,
        context,
        negativeDoubleInContext(hand, context, vul),
      );
      // A negative double at the 2-level forces opener higher: 7+ HCP.
      if (
        nd.bid === "Double" &&
        parseInt(context.rhoBid?.[0] ?? "1") >= 2 &&
        hand.hcp < 7
      )
        return rec(
          hand,
          "Pass",
          "Pass (Too Weak for a 2-Level Negative Double)",
          `A negative double of a 2-level overcall pushes partner to the 2- or 3-level, so it needs about 7+ HCP. With ${hand.hcp}, pass.`,
          "Too weak to act.",
        );
      return nd;
    }

    case "responding-to-simple-oc": {
      // Partner's Cappelletti 2♣ then 3♣: a club one-suiter — pass with
      // any club tolerance.
      if (
        context.auctionOpeningBid === "1NT" &&
        context.partnerFirstBid === "2♣" &&
        /^3♣$/.test(context.partnerBid ?? "") &&
        hand.clubs >= 2
      )
        return rec(
          hand,
          "Pass",
          "Pass Partner's Club One-Suiter",
          "Partner's Cappelletti 2♣ showed a one-suiter, and 3♣ names it: clubs. With some club support, pass — a new suit would only start a misfit.",
          "Content in your clubs.",
        );
      const advanceOC = (h: Hand) =>
        getResponseToSimpleOC(
          h,
          context.partnerBid ?? "1♠",
          // The opponents' suit: RHO's real bid, else LHO's, else the
          // opening (RHO may only have doubled) — never clubs by default.
          isRealBid(context.rhoBid)
            ? context.rhoBid
            : isRealBid(context.lhoBid)
              ? context.lhoBid
              : (context.auctionOpeningBid ?? context.rhoBid ?? context.lhoBid),
          context.auctionOpeningBid,
        );
      return competeWithValues(
        hand,
        context,
        strongAdvanceOwnSuit(
          hand,
          context,
          context.partnerActedBalancing
            ? advanceBalancingOvercall(hand, context, advanceOC)
            : advanceOC(hand),
        ),
      );
    }

    case "responding-to-jump-oc": {
      const jumpOCInterference = highestBid([context.lhoBid, context.rhoBid]);
      return getResponseToJumpOC(
        hand,
        context.partnerBid ?? "2♠",
        jumpOCInterference,
      );
    }

    case "responding-to-double": {
      const leadDirecting = leadDirectingAdvance(hand, context);
      if (leadDirecting) return leadDirecting;
      // Partner's balancing takeout double of a 1-level opening may be light:
      // advance as if holding ~2 HCP fewer — no jumps on borrowed values.
      const balancedOverOneLevel =
        context.partnerActedBalancing &&
        !context.partnerOpened &&
        !!context.auctionOpeningBid &&
        /^1[♣♦♥♠]$/.test(context.auctionOpeningBid) &&
        [context.lhoBid, context.rhoBid].every(
          (b) => !isRealBid(b) || b === context.auctionOpeningBid,
        );
      if (balancedOverOneLevel && hand.hcp >= 2) {
        const adj = { ...hand, hcp: hand.hcp - 2 };
        const r = getRecommendationRaw(adj, {
          ...context,
          partnerActedBalancing: false,
        });
        return {
          ...r,
          handAnalysis: analyzeHand(hand),
          reasoning: `${r.reasoning} (Partner's double was in the balancing seat, so it may be a king light — your hand is valued about 2 points lower.)`,
        };
      }
      // The floor an advance must clear is the opponents' HIGHEST bid — the
      // doubled bid may be LHO's (e.g. their raise), not RHO's older call.
      const rtdFloor = highestBid([context.lhoBid, context.rhoBid]);
      return getResponseToDouble(
        hand,
        rtdFloor ?? context.rhoBid ?? "1♠",
        context.partnerFirstBid,
        // An opponent's Jacoby transfer after their 1NT shows the NEXT suit,
        // so the named suit is still unbid for the advancer.
        [
          context.lhoBid,
          context.rhoBid,
          // their opening too, when both have bid since
          context.partnerOpened ? undefined : context.auctionOpeningBid,
        ].filter(
          (b): b is string =>
            isRealBid(b) &&
            !(context.auctionOpeningBid === "1NT" && /^2[♦♥]$/.test(b)),
        ),
        // The bid partner's Double actually sat over — when this differs
        // from the current floor, RHO has already ADVANCED past it (e.g.
        // Jordan 2NT over a takeout double), and the handler must not
        // misread that advance as "partner doubled a natural 2NT/3NT".
        context.doubledBid,
      );
    }

    case "responding-to-preempt-oc": {
      const preemptOCInterference = highestBid([
        context.lhoBid,
        context.rhoBid,
      ]);
      return getResponseToPreemptOC(
        hand,
        context.partnerBid ?? "3♠",
        preemptOCInterference,
      );
    }

    case "responding-to-1nt-oc":
      return getResponseTo1NTOvercall(
        hand,
        context.balancing ?? false,
        // Interference AFTER partner's 1NT turns systems off; suit escapes
        // must clear it (computed order-correctly in the derivation).
        context.interferenceOverPartnerNT,
      );

    case "responding-to-michaels":
      return getResponseToMichaels(
        hand,
        context.lhoBid ?? context.rhoBid ?? "1♣",
        context.partnerBid ?? "2♣",
      );

    case "responding-to-unusual-2nt":
      return context.naturalNTOvercall
        ? getResponseToNatural2NTOvercall(hand, [
            context.lhoBid,
            context.rhoBid,
          ])
        : getResponseToUnusual2NT(hand, context.unusualOverBid, [
            context.lhoBid,
            context.rhoBid,
          ]);

    case "advancing-cappelletti":
      return getCappellettiAdvance(
        hand,
        context.partnerBid ?? "2♣",
        context.interferenceOverCappelletti,
      );

    case "rebid-after-nt": {
      const ntOverride =
        notrumpOpenerOverride(hand, context) ??
        oneNTRebidContinuation(hand, context);
      if (ntOverride) return ntOverride;
      const ntInterference = highestBid([context.lhoBid, context.rhoBid]);
      // Partner doubled their interference, but they have since run to a
      // new contract: partner's double is no longer standing.
      if (
        context.partnerBid === "Double" &&
        isRealBid(context.lastCall) &&
        context.lastCall === ntInterference
      ) {
        const runSuit = suitFromBid(ntInterference);
        const dbl = !!runSuit && hand[runSuit] >= 4;
        return rec(
          hand,
          dbl ? "Double" : "Pass",
          dbl
            ? "Penalty Double of Their Runout"
            : "Pass — They Bid On Over Partner's Double",
          `Partner's penalty double showed values, but the opponents bid on to ${ntInterference}. ${dbl ? `With ${hand[runSuit!]} ${runSuit} behind them, double this too.` : `Your notrump bid already described your hand and you have no length in ${runSuit ?? "their suit"} — pass; partner, who has the values, can double again.`}`,
          dbl ? `Penalty — ${hand[runSuit!]}+ ${runSuit}.` : "Nothing beyond my notrump bid.",
        );
      }
      return getRebidAfterNT(
        hand,
        context.partnerBid ?? "Pass",
        // Systems (Stayman/transfers) are OFF only when an opponent made a
        // real bid BEFORE partner's response (timing computed in derivation).
        context.systemsOff ?? false,
        // My NT bid: the latest of my bids that IS notrump — a 2♣ opener's
        // 2NT rebid must read as "2NT", not as the artificial 2♣.
        [context.myPreviousBid, context.myFirstBid].find((b) =>
          b?.endsWith("NT"),
        ) ?? context.myFirstBid,
        ntInterference,
        context.myFirstBid,
      );
    }

    case "responder-nt-rebid": {
      const weakAsk = weakTwoAskFollowUp(hand, context);
      if (weakAsk) return weakAsk;
      // My 2NT over their DOUBLE of partner's major was JORDAN (a limit
      // raise or better), not Jacoby: pass opener's 3M sign-off with a limit
      // raise (10-12); with more, or after a game try, bid game.
      if (context.myTwoNTWasJordan && isRealBid(context.partnerBid)) {
        const sym = context.partnerFirstBid![1];
        const signOff = context.partnerBid === `3${sym}` && hand.hcp <= 12;
        const placed = isGameOrMore(context.partnerBid);
        return rec(
          hand,
          signOff || placed ? "Pass" : `4${sym}`,
          signOff
            ? "Pass Opener's Sign-Off (After Jordan 2NT)"
            : placed
              ? "Accept Opener's Game (After Jordan 2NT)"
              : "Bid Game After Jordan 2NT",
          `Your 2NT after their double was JORDAN — a limit raise or better (10+), not Jacoby. ${signOff ? `Partner's ${context.partnerBid} declines and you have only a limit raise: pass.` : placed ? "Partner bid game: pass." : context.partnerBid === `3${sym}` ? `Partner's ${context.partnerBid} is a minimum, but with ${hand.hcp} HCP you have more than a limit raise: bid 4${sym}.` : `Partner's ${context.partnerBid} accepts or tries for game: bid 4${sym}.`}`,
          signOff || placed ? "Done — no slam." : "Game in our major.",
        );
      }
      return longSuitOverNTRebid(
        hand,
        context,
        getResponderNTRebid(
          hand,
          context.myPreviousBid ?? "2NT",
          context.partnerBid ?? "Pass",
          context.partnerFirstBid,
          context.myFirstBid,
          context.lhoBid,
          context.rhoBid,
        ),
      );
    }

    case "rebid-after-suit": {
      // The binding interference floor is the opponents' HIGHEST bid (so a
      // rebid clears it).  Passed through so level math isn't blind to it.
      const interferenceBid = highestBid([context.lhoBid, context.rhoBid]);
      return refineOpenerRebid(
        hand,
        context,
        getRebidAfterSuit(
          hand,
          // Use the ORIGINAL opening bid here, not the latest rebid: handlers
          // like the weak-2 2NT inquiry must compare against what I OPENED with,
          // not what I rebid afterwards.
          context.myFirstBid ?? context.myPreviousBid ?? "1♠",
          context.partnerBid ?? "2♠",
          {
            contested: !!(context.lhoBid || context.rhoBid),
            interferenceBid,
            partnerFirstBid: context.partnerFirstBid,
            alreadyDescribed: context.partnerHasNothingNew ?? false,
            partnerCuedTheirSuit: context.partnerCuedTheirSuit ?? false,
            myLatestBid: context.myPreviousBid,
            oppShowedNT: [context.lhoBid, context.rhoBid].some(
              (b) => !!b && isRealBid(b) && b.endsWith("NT"),
            ),
            partnerDoubledEarlier: context.partnerDoubledEarlier ?? false,
            // An opponent's DOUBLE sat DIRECTLY over my opening (derived from
            // the full auction timeline, not just "did LHO/RHO ever double") —
            // partner's 2NT response in this auction is JORDAN (a limit raise
            // of my suit), not a natural balanced invite, and must be answered
            // on that ladder instead. A double elsewhere in the auction (e.g.
            // over partner's own bid, or a later reopening double) must NOT
            // trigger this reading.
            oppDoubledMyOpening: context.oppDoubledMyOpeningDirectly ?? false,
            oppDoubledSince:
              context.lhoBid === "Double" || context.rhoBid === "Double",
          },
        ),
      );
    }

    case "auction-passed-out": {
      const cappelletti = cappellettiDoubledOverride(hand, context);
      if (cappelletti) return cappelletti;
      if (context.myBidWasDoubled) {
        // A double of a LOW-LEVEL suit bid in the pass-out seat is TAKEOUT —
        // the doubler's partner will almost always bid, so this pass simply
        // has nothing to add. A double of a higher/NT contract is closer to
        // penalty, where "play it doubled" is the real decision.
        const doubledBid = context.myPreviousBid ?? "";
        const doubleIsTakeout = /^[12][♠♥♦♣]$/.test(doubledBid);
        if (doubleIsTakeout) {
          return {
            bid: "Pass",
            category: "Pass — Their Double Is Takeout, Nothing to Add",
            reasoning: `The opponents' double of your ${doubledBid} in the pass-out seat is TAKEOUT (shortness in your suit, support for the others) — their partner will usually bid, so the auction is not over. Your bid already described this hand: pass and await developments. Redouble only with significant extra strength (about 18+); bidding on with the same values would count them twice.`,
            handAnalysis: analyzeHand(hand),
            whatYourBidTellsPartner:
              "Nothing beyond my earlier bidding — awaiting their runout.",
            expectedResponses: [
              {
                partnerBid: "Pass / compete",
                meaning: "Partner decides once their side picks a suit",
              },
            ],
            confidence: "high",
          };
        }
        return {
          bid: "Pass",
          category: "Pass — Play It Doubled",
          reasoning: `The opponents have DOUBLED your ${context.myPreviousBid}. Your bid already described this hand, and partner has heard the double too — pass. Redoubling or running is for extreme hands only (a redouble invites a bigger penalty; running admits the bid was a mistake).`,
          handAnalysis: analyzeHand(hand),
          whatYourBidTellsPartner:
            "Standing my ground — content to play it doubled.",
          expectedResponses: [
            {
              partnerBid: "Pass",
              meaning: "Accepting — or pulling with a surprise",
            },
          ],
          confidence: "high",
        };
      }
      return {
        bid: "Pass",
        category: "Pass (Auction Complete)",
        reasoning: `Your ${context.myPreviousBid} was passed out — the other three players all passed. The auction is over; pass and proceed to play in ${context.myPreviousBid}.`,
        handAnalysis: analyzeHand(hand),
        whatYourBidTellsPartner: "Auction is over — no further action needed.",
        expectedResponses: [],
        confidence: "high",
      };
    }

    case "protective-rebid":
      return getProtectiveRebid(
        hand,
        context.myFirstBid ?? context.myPreviousBid ?? "1♣",
        context.lhoBid,
        context.rhoBid,
        context.balancing,
        context.iOvercalled ?? false,
      );

    case "advancer-rebid":
      return refineAdvancerRebid(
        hand,
        context,
        getAdvancerRebid(
          hand,
          context.partnerFirstBid,
          context.partnerBid,
          context.auctionOpeningBid,
          context.myPreviousBid,
          context.lhoBid,
          context.rhoBid,
        ),
      );

    case "overcaller-rebid":
      // My 1NT overcall (15-18) and partner's 2NT invitation: accept with
      // the top of the range.
      if (
        context.myPreviousBid === "1NT" &&
        context.partnerBid === "2NT" &&
        context.lastCall === "2NT" &&
        !context.myNTWasBalancing
      ) {
        const acceptOC = hand.hcp >= 17;
        return rec(
          hand,
          acceptOC ? "3NT" : "Pass",
          acceptOC
            ? "Accept Partner's 2NT Invitation (1NT Overcall)"
            : "Decline Partner's 2NT Invitation (1NT Overcall)",
          `Your 1NT overcall showed 15-18; partner's 2NT invites game. With ${hand.hcp} HCP ${acceptOC ? "— the top of the range — accept: 3NT" : "you are at the bottom of the range — pass"}.`,
          acceptOC ? "Maximum overcall — game." : "Minimum overcall.",
        );
      }
      // After my 1NT overcall systems are ON: partner's 2-level answer is
      // Stayman or a transfer — answer it like a 1NT opener.
      if (
        context.myPreviousBid === "1NT" &&
        isRealBid(context.partnerBid) &&
        /^[23][♣♦♥♠]$/.test(context.partnerBid) &&
        (context.partnerFirstBid ?? context.partnerBid) ===
          context.partnerBid &&
        // systems are on only if the opponents stayed out after my 1NT
        ![context.lhoBid, context.rhoBid].some(
          (b) =>
            isRealBid(b) && BID_ORDER.indexOf(b) > BID_ORDER.indexOf("1NT"),
        )
      ) {
        return getRebidAfterNT(
          hand,
          context.partnerBid,
          false,
          "1NT",
          highestBid(
            [context.lhoBid, context.rhoBid].filter(
              (b): b is string =>
                isRealBid(b) && BID_ORDER.indexOf(b) > BID_ORDER.indexOf("1NT"),
            ),
          ),
        );
      }
      return (
        cappellettiJumpAnswer(hand, context) ??
        getOvercallerRebid(hand, context)
      );

    case "passed-responder-compete":
      return getPassedResponderCompete(
        hand,
        context.partnerFirstBid ?? "1♣",
        context.partnerBid ?? "2♣",
        [context.lhoBid, context.rhoBid],
      );

    case "responder-rebid":
      return refineResponderRebid(
        hand,
        context,
        getResponderRebid(hand, context),
      );

    case "respond-to-partner-invitation":
      return getRespondToPartnerInvitation(
        hand,
        context.myPreviousBid ?? "1♠",
        context.partnerBid ?? "Pass",
        context.partnerWasOvercaller ?? false,
        context.partnerOpened ?? false,
        !!context.myFirstBid &&
          context.myFirstBid === context.auctionOpeningBid,
      );

    case "rebid-after-negative-double": {
      const ndFloor = highestBid([context.lhoBid, context.rhoBid]);
      return getRebidAfterNegativeDouble(
        hand,
        context.myFirstBid ?? context.myPreviousBid ?? "1♣",
        // The bid partner DOUBLED (negative-vs-penalty judgment)…
        context.doubledBid ?? context.rhoBid ?? "1♠",
        // …and the opponents' current highest bid (level math floor).
        ndFloor,
        context.myPreviousBid,
        context.partnerBid,
      );
    }

    case "jacoby-2nt-opener":
      return getJacoby2NTOpenerRebid(
        hand,
        context.myFirstBid ?? context.myPreviousBid ?? "1♠",
      );

    case "responding-suit-after-double":
      return getRespondingToSuitAfterDouble(hand, context.partnerBid ?? "1♠");

    case "responding-1nt-doubled":
      // Once partner has left 1NT — answering my redouble relay with 2♣, or
      // running on their own after 1NT X P P — later bids are natural.
      return getResponseTo1NTDoubled(
        hand,
        isRealBid(context.partnerBid) && context.partnerBid !== "1NT"
          ? {
              partnerBid: context.partnerBid,
              relay: context.partnerBid === "2♣" && !context.iAmPassedHand,
            }
          : undefined,
      );

    case "after-own-double":
      return competeWithValues(hand, context, afterOwnDouble(hand, context));

    case "stayman-response":
      return staymanResponseInContext(hand, context);

    case "stayman-opener-rebid":
      return staymanOpenerRebidInContext(hand, context);

    case "transfer-response": {
      const transferRec = getTransferFollowUp(
        hand,
        context.partnerBid ?? "2♥",
        context.partnerFirstBid === "2NT",
        context.after2COpening ?? false,
      );
      // Their bid stopped opener completing my transfer: with a long major
      // and game values, bid the game myself.
      const tMajor =
        context.myFirstBid === "2♦"
          ? "hearts"
          : context.myFirstBid === "2♥"
            ? "spades"
            : undefined;
      const game = tMajor ? `4${suitSymbol(tMajor)}` : undefined;
      const floorT = highestBid([context.lhoBid, context.rhoBid]);
      if (
        transferRec.bid === "Pass" &&
        tMajor &&
        game &&
        context.partnerBid !== `2${suitSymbol(tMajor)}` &&
        isRealBid(floorT) &&
        BID_ORDER.indexOf(game) > BID_ORDER.indexOf(floorT) &&
        hand[tMajor] >= 6 &&
        hand.hcp >= 8
      )
        return rec(
          hand,
          game,
          "Bid Your Major Game Over Their Interference",
          `Their ${floorT} stopped partner completing your transfer. With ${hand[tMajor]} ${tMajor} and ${hand.hcp} HCP, bid game yourself: ${game}.`,
          `6+ ${tMajor}, game values.`,
        );
      // …with only five, 10+ HCP still makes game: 3NT with their suit
      // stopped, else show the major.
      if (
        transferRec.bid === "Pass" &&
        tMajor &&
        context.auctionOpeningBid === "1NT" &&
        isRealBid(floorT) &&
        hand.hcp >= 10 &&
        hand[tMajor] >= 5
      ) {
        const bid5 =
          hand.hasStopperInOpponentSuit !== false
            ? "3NT"
            : cheapestBidAbove(floorT, suitSymbol(tMajor));
        if (bid5 && BID_ORDER.indexOf(bid5) > BID_ORDER.indexOf(floorT))
          return rec(
            hand,
            bid5,
            "Game Values After Their Interference",
            `Their ${floorT} stopped the transfer, but with ${hand.hcp} HCP opposite 15-17 there is a game: ${bid5}.`,
            "Game values.",
          );
      }
      return transferRec;
    }

    case "minor-transfer-response":
      return getMinorTransferFollowUp(hand);

    case "blackwood-response":
      return getBlackwoodFollowUp(
        hand,
        context.partnerBid ?? "5♣",
        context.agreedSuit ?? "♠",
      );

    case "blackwood-ace-response":
      return getBlackwoodAceResponse(hand);

    case "blackwood-kings-response":
      return getBlackwoodKingsResponse(hand);

    case "gerber-kings-response":
      return getGerberKingsResponse(hand);

    case "gerber-response":
      return getGerberFollowUp(hand, context.partnerBid ?? "4♦");

    case "blackwood-kings":
      return getKingsFollowUp(
        hand,
        context.partnerBid ?? "6♣",
        false,
        context.agreedSuit,
        context.myPreviousBid,
        context.partnerAceResponse,
      );

    case "grand-slam-force":
      // I asked with the Grand Slam Force (5NT jump); partner has answered
      // at the 6- or 7-level. The answer places the contract.
      return {
        bid: "Pass",
        category: "Pass Partner's Grand Slam Force Answer",
        reasoning: `Your 5NT jump was the Grand Slam Force. Partner's ${context.partnerBid ?? "answer"} tells you whether they hold 2 of the top 3 trump honours (7-level) or not (6-level) — either way the contract is now placed. Pass.`,
        handAnalysis: analyzeHand(hand),
        whatYourBidTellsPartner: "Accepting your answer.",
        expectedResponses: [],
        confidence: "high",
      };

    case "grand-slam-force-response":
      return getGrandSlamForceResponse(hand, context.agreedSuit ?? "♠");

    default:
      return {
        bid: "Pass",
        category: "Pass (Situation Not Recognized)",
        reasoning:
          "This auction reached a situation the advisor does not yet fully model. Passing is the safest action — consult the cheat sheet for detailed guidance on this sequence.",
        handAnalysis: analyzeHand(hand),
        whatYourBidTellsPartner: "",
        expectedResponses: [],
        confidence: "low",
      };
  }
}

// ─── Bid-level safety net ─────────────────────────────────────────────────────

/**
 * Extract ALL concrete bridge bids from a recommendation string that may
 * list alternatives like "2♥ or 3♥" or "4♣ / 4♦".
 */
function extractAllConcreteBids(bidStr: string): string[] {
  const parts = bidStr.split(/\s+or\s+|\s*\/\s*/);
  return parts
    .map((p) => {
      const t = p.trim();
      if (t === "Pass" || t === "Double" || t === "Redouble") return t;
      const m = t.match(/\d[♣♦♥♠]|\dNT/);
      return m ? m[0] : null;
    })
    .filter((b): b is string => b !== null);
}

/**
 * Returns the highest real bid currently in play, derived from the bids
 * already recorded in the AuctionContext (partner/lho/rho and my previous bid).
 * This is the minimum level that any new bid must exceed.
 */
function getBidFloorFromContext(context: AuctionContext): string | undefined {
  const rawBids = [
    context.partnerBid,
    context.rhoBid,
    context.lhoBid,
    context.myPreviousBid,
  ];
  const bids: string[] = [];
  for (const raw of rawBids) {
    if (!raw) continue;
    if (BID_ORDER.includes(raw)) {
      bids.push(raw);
    } else {
      // Handle bids with parenthetical labels like "2♠ (jump)" — extract the core bid
      const extracted = extractAllConcreteBids(raw).filter((b) =>
        BID_ORDER.includes(b),
      );
      bids.push(...extracted);
    }
  }
  if (bids.length === 0) return undefined;
  const maxIdx = Math.max(...bids.map((b) => BID_ORDER.indexOf(b)));
  return maxIdx >= 0 ? BID_ORDER[maxIdx] : undefined;
}

/**
 * Returns a clean Pass recommendation whose text does not reference any
 * abandoned/withdrawn earlier suggestion.  Use whenever the safety net needs
 * to fall back to Pass — never spread a stale recommendation into the result.
 */
function cleanPass(
  hand: Hand,
  reasoning: string,
  category = "Pass",
): BidRecommendation {
  return {
    bid: "Pass",
    category,
    reasoning,
    handAnalysis: analyzeHand(hand),
    whatYourBidTellsPartner: "Pass — no action this round.",
    expectedResponses: [],
    confidence: "low",
  };
}

/**
 * Try to escalate a balanced-NT recommendation to the cheapest legal NT bid
 * above the current auction floor when the original recommendation is no
 * longer available.  Returns undefined if no sensible escalation is possible
 * (e.g. recommendation wasn't NT-based, or the cheapest legal NT would be
 * absurd given the hand).
 */
function tryEscalateNT(
  raw: BidRecommendation,
  hand: Hand,
  floorIdx: number,
): BidRecommendation | undefined {
  // Only escalate if the original concrete bid was a NT bid (1NT/2NT/3NT).
  const originalBids = extractAllConcreteBids(raw.bid);
  const wasNT = originalBids.some((b) => b.endsWith("NT"));
  if (!wasNT) return undefined;

  // Find cheapest legal NT bid above the floor.
  const legalNT = BID_ORDER.find(
    (b, i) => i > floorIdx && b.endsWith("NT") && b !== "4NT" && b !== "5NT",
  );
  if (!legalNT) return undefined;

  // Don't escalate beyond 3NT — past that, we'd be guessing at a slam bid.
  if (BID_ORDER.indexOf(legalNT) > BID_ORDER.indexOf("3NT")) return undefined;

  // Sanity check: do we have enough HCP to support the new level?  Each NT
  // step roughly needs +5-6 HCP.  Be conservative: a minimum hand that wanted
  // to bid 1NT should NOT be pushed to 2NT (partner will read it as extra
  // strength) — those hands fall through to the clean Pass instead.
  const targetLevel = parseInt(legalNT[0]);
  const minHcpForLevel: Record<number, number> = { 1: 6, 2: 13, 3: 15 };
  if (hand.hcp < (minHcpForLevel[targetLevel] ?? 99)) return undefined;

  return {
    ...raw,
    bid: legalNT,
    reasoning: `${raw.reasoning} The auction has reached ${BID_ORDER[floorIdx]}, so the suggested low-level NT bid is no longer legal — bid ${legalNT} instead, the cheapest legal NT bid that still describes a balanced hand.`,
    whatYourBidTellsPartner: `${raw.whatYourBidTellsPartner} (Bid one level higher than normal only because the auction forced it — partner should not read extra strength into the raised level.)`,
    confidence: "medium" as const,
  };
}

export function getRecommendation(
  hand: Hand,
  context: AuctionContext,
): BidRecommendation {
  // Last word: in a game-forcing auction never pass below game.
  return keepGameForce(
    hand,
    context,
    auctionFixes(hand, context, withSafetyNets(hand, context)),
  );
}

function withSafetyNets(
  hand: Hand,
  context: AuctionContext,
): BidRecommendation {
  const raw = getRecommendationRaw(hand, context);

  // Safety net for Double/Redouble legality: you cannot double when the last
  // significant call was already a Double/Redouble (or when nothing has been
  // bid), and you can only redouble immediately over a Double.
  if (raw.bid === "Double") {
    const lc = context.lastCall;
    // (undefined = context built without auction history — cannot verify)
    if (lc === "Double" || lc === "Redouble") {
      return cleanPass(
        hand,
        "A double is not available here — the last significant call was already a double/redouble (or there is nothing to double). Pass instead; your values have either been shown or can be shown later.",
        DOUBLE_NOT_AVAILABLE,
      );
    }
  }
  if (
    raw.bid === "Redouble" &&
    context.lastCall !== undefined &&
    context.lastCall !== "Double"
  ) {
    return cleanPass(
      hand,
      "A redouble is only available directly over an opponent's double. Pass instead.",
      REDOUBLE_NOT_AVAILABLE,
    );
  }

  // Safety net: ensure the recommended bid is legal in the current auction.
  // Only fires when EVERY concrete bid in the recommendation is at or below
  // the current bid floor — this preserves "2♥ or 3♥" style recommendations
  // where at least one alternative is still valid.
  const floor = getBidFloorFromContext(context);
  if (!floor) return raw;

  const floorIdx = BID_ORDER.indexOf(floor);
  const concreteBids = extractAllConcreteBids(raw.bid).filter(
    (b) => b !== "Pass" && b !== "Double" && b !== "Redouble",
  );
  if (concreteBids.length === 0) return raw; // Pass / Double / Redouble — already legal

  const tooLow = concreteBids.filter((b) => {
    const bidIdx = BID_ORDER.indexOf(b);
    return bidIdx >= 0 && bidIdx <= floorIdx;
  });
  const validBids = concreteBids.filter((b) => BID_ORDER.indexOf(b) > floorIdx);

  // Some options legal — use the lowest legal alternative (the most
  // conservative restatement of the original advice).
  if (tooLow.length > 0 && validBids.length > 0) {
    const bestBid = validBids.reduce((a, b) =>
      BID_ORDER.indexOf(a) < BID_ORDER.indexOf(b) ? a : b,
    );
    return {
      ...raw,
      bid: bestBid,
      reasoning: `${raw.reasoning} (The auction has progressed past the original bid; ${bestBid} is the cheapest legal alternative from the same recommendation.)`,
      confidence: "medium" as const,
    };
  }

  // All options too low — try a sensible NT escalation first.
  if (tooLow.length === concreteBids.length) {
    const escalated = tryEscalateNT(raw, hand, floorIdx);
    if (escalated) return escalated;
    const contextual = contextualFallback(hand, context, floor, concreteBids);
    if (contextual) return contextual;

    // No safe escalation — fall back to a CLEAN Pass.  Critically, do NOT
    // spread the abandoned recommendation: its "tells partner" and
    // "expected responses" describe a bid we are not making.
    return cleanPass(
      hand,
      `The bid this hand wanted to make (${concreteBids.join("/")}) is no longer available — the auction has already reached ${floor}. Bidding on at this level would promise strength or shape you have not shown. With nothing clearly right to say, pass; partner can still act.`,
      INTENDED_BID_UNAVAILABLE,
    );
  }

  return raw;
}

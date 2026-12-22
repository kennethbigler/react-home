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
import { BID_ORDER, isRealBid } from "./bid-order";
import {
  getBlackwoodAceResponse,
  getBlackwoodFollowUp,
  getBlackwoodKingsResponse,
  getGerberFollowUp,
  getGerberKingsResponse,
  getGrandSlamForceResponse,
  getKingsFollowUp,
  getMinorTransferFollowUp,
  getStaymanFollowUp,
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
  analyzeHand,
  calcTPWithFit,
  suitFromBid,
  suitSymbol,
} from "./hand-evaluation";
import {
  getRebidAfterNT,
  getResponderNTRebid,
  getStaymanOpenerRebid,
} from "./nt-rebids";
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
import {
  getCappellettiAdvance,
  getNegativeDouble,
  getOvercall,
} from "./overcalls";
import {
  getResponseTo3NTOpening,
  getResponseToOneNT,
  getResponseToPreempt,
  getResponseToSuit,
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
import type { AuctionContext, BidRecommendation, Hand } from "./types";

// ─── Main Router ─────────────────────────────────────────────────────────────

function getRecommendationRaw(
  hand: Hand,
  context: AuctionContext,
): BidRecommendation {
  const vul = context.vulnerability ?? "none";

  switch (context.situation) {
    case "opening":
      return getOpeningBid(hand, vul, context.openingSeat);

    case "responding-1nt":
      return getResponseToOneNT(hand, context.rhoBid);

    case "responding-2nt":
      return getResponseToTwoNT(hand, context.after2COpening ?? false);

    case "responding-3nt-opening":
      return getResponseTo3NTOpening(hand);

    case "responding-suit": {
      const pOpen = context.partnerBid ?? "1♠";
      const pSuitRS = suitFromBid(pOpen);
      const openingRS = /^1[♣♦♥♠]$/.test(pOpen);
      const supportRS = pSuitRS ? hand[pSuitRS] : 0;
      const shortRS = [
        hand.spades,
        hand.hearts,
        hand.diamonds,
        hand.clubs,
      ].some((n) => n <= 1);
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
          return {
            bid: `3${pOpen[1]}`,
            category: "Passed-Hand Limit Raise",
            reasoning: `As a passed hand you can't make a forcing bid, so show your ${supportRS}-card ${pSuitRS} support and limit-raise values (${hand.hcp} HCP plus shortness) directly: 3${pOpen[1]}.`,
            handAnalysis: analyzeHand(hand),
            whatYourBidTellsPartner: `Limit raise (10-12) — passed hand.`,
            expectedResponses: [],
            confidence: "medium",
          };
        }
        // 19+ with a 5-card suit: a strong JUMP SHIFT.
        const jsSuit = (
          ["spades", "hearts", "diamonds", "clubs"] as const
        ).find((n) => n !== pSuitRS && hand[n] >= 5);
        if (!context.iAmPassedHand && hand.hcp >= 19 && jsSuit) {
          const cheap = BID_ORDER.find(
            (b, i) =>
              i > BID_ORDER.indexOf(pOpen) && b.endsWith(suitSymbol(jsSuit)),
          )!;
          const js = `${parseInt(cheap[0]) + 1}${cheap.slice(1)}`;
          return {
            bid: js,
            category: "Strong Jump Shift (19+)",
            reasoning: `With ${hand.hcp} HCP and ${hand[jsSuit]} ${jsSuit}, slam is in view: jump shift to ${js} — game-forcing with slam interest.`,
            handAnalysis: analyzeHand(hand),
            whatYourBidTellsPartner: `19+ HCP, 5+ ${jsSuit} — game forcing, slam interest.`,
            expectedResponses: [],
            confidence: "medium",
          };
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
          !(["spades", "hearts", "diamonds", "clubs"] as const).some(
            (n) => n !== pSuitRS && hand[n] >= 5,
          )
        ) {
          return {
            bid: `5${pOpen[1]}`,
            category: "Raise the Minor to Game (Long Fit, Shortness)",
            reasoning: `With ${supportRS} ${pSuitRS}, ${hand.hcp} HCP, shortness and no 4-card major, bid game in partner's minor: 5${pOpen[1]}. A 2NT response would promise a balanced hand.`,
            handAnalysis: analyzeHand(hand),
            whatYourBidTellsPartner: `Game values, long ${pSuitRS} fit, shortness.`,
            expectedResponses: [],
            confidence: "medium",
          };
        }
      }
      return getResponseToSuit(hand, pOpen);
    }

    case "responding-2c":
      return isRealBid(context.rhoBid)
        ? getResponseToTwoClubInterference(hand, context.rhoBid)
        : getResponseToTwoClub(hand);

    case "responding-weak2": {
      const w2Interference = [context.lhoBid, context.rhoBid]
        .filter((b): b is string => isRealBid(b))
        .sort((a, b) => BID_ORDER.indexOf(b) - BID_ORDER.indexOf(a))[0];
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
      const preemptInterference = [context.lhoBid, context.rhoBid]
        .filter((b): b is string => isRealBid(b))
        .sort((a, b) => BID_ORDER.indexOf(b) - BID_ORDER.indexOf(a))[0];
      return getResponseToPreempt(
        hand,
        context.partnerBid ?? "3♥",
        preemptInterference,
      );
    }

    case "overcalling":
      return getOvercall(
        hand,
        context.rhoBid ?? "1♠",
        vul,
        context.lhoBid,
        context.partnerBid,
        context.balancing,
        context.auctionOpeningBid,
      );

    case "negative-double": {
      const openND = context.myPreviousBid ?? "1♣";
      const ocND = context.rhoBid ?? "1♠";
      const rec = getNegativeDouble(hand, openND, ocND, vul);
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
        const jump = BID_ORDER.find(
          (b, i) => i > BID_ORDER.indexOf(ocND) && b.endsWith(openND.slice(1)),
        );
        const jumpBid = jump
          ? `${parseInt(jump[0]) + 1}${jump.slice(1)}`
          : undefined;
        if (jumpBid && parseInt(jumpBid[0]) <= 3) {
          return {
            bid: jumpBid,
            category: "Passed-Hand Limit Raise in Competition",
            reasoning: `You are a passed hand, so a new suit would not be forcing. With ${hand[openSuitND]}-card ${openSuitND} support and ${hand.hcp} HCP, show the limit raise now: ${jumpBid}.`,
            handAnalysis: analyzeHand(hand),
            whatYourBidTellsPartner: `Limit raise (10-12) with ${openSuitND} support — passed hand.`,
            expectedResponses: [],
            confidence: "medium",
          };
        }
      }
      // A negative double over a JUMP overcall (or at the 3-level) needs
      // about 8+; with less, pass.
      const ocWasJump =
        ocLevel === 2 &&
        !ocND.endsWith("NT") &&
        BID_ORDER.indexOf(`1${ocND.slice(1)}`) > BID_ORDER.indexOf(openND);
      if (rec.bid === "Double" && (ocWasJump || ocLevel >= 3) && hand.hcp < 8) {
        return {
          bid: "Pass",
          category: "Pass (Too Weak to Double Their Jump Overcall)",
          reasoning: `Over their jump overcall a negative double pushes partner to the 3-level, so it needs about 8+ points. With ${hand.hcp} HCP, pass — partner can still reopen.`,
          handAnalysis: analyzeHand(hand),
          whatYourBidTellsPartner: "Weak — nothing to say at this level.",
          expectedResponses: [],
          confidence: "medium",
        };
      }
      // With an unbid 4-card major and under 10 HCP, the negative double is
      // the descriptive call — a cue-bid raise of partner's MINOR shows 10+.
      if (
        /Cuebid Raise/.test(rec.category) &&
        fourMajor &&
        hand.hcp >= 8 &&
        hand.hcp < 10 &&
        openSuitND &&
        (openSuitND === "clubs" || openSuitND === "diamonds")
      ) {
        return {
          bid: "Double",
          category: "Negative Double (4-Card Major, Under 10)",
          reasoning: `With ${hand.hcp} HCP and 4 ${fourMajor}, make a negative double — it shows the unbid major. A cue-bid raise of partner's ${openSuitND} would promise 10+.`,
          handAnalysis: analyzeHand(hand),
          whatYourBidTellsPartner: `4+ ${fourMajor}, about 8-9 points.`,
          expectedResponses: [],
          confidence: "medium",
        };
      }
      return rec;
    }

    case "responding-to-simple-oc": {
      const advanceOC = (h: Hand) =>
        getResponseToSimpleOC(
          h,
          context.partnerBid ?? "1♠",
          // The opener's suit lives in rhoBid when RHO acted last, otherwise
          // in lhoBid (e.g. LHO opened and RHO passed) — never clubs by default.
          context.rhoBid ?? context.lhoBid,
          context.auctionOpeningBid,
        );
      if (!context.partnerActedBalancing) return advanceOC(hand);
      return advanceBalancingOvercall(hand, context, advanceOC);
    }

    case "responding-to-jump-oc": {
      const jumpOCInterference = [context.lhoBid, context.rhoBid]
        .filter((b): b is string => isRealBid(b))
        .sort((a, b) => BID_ORDER.indexOf(b) - BID_ORDER.indexOf(a))[0];
      return getResponseToJumpOC(
        hand,
        context.partnerBid ?? "2♠",
        jumpOCInterference,
      );
    }

    case "responding-to-double": {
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
      const rtdFloor = [context.lhoBid, context.rhoBid]
        .filter((b): b is string => isRealBid(b))
        .sort((a, b) => BID_ORDER.indexOf(b) - BID_ORDER.indexOf(a))[0];
      return getResponseToDouble(
        hand,
        rtdFloor ?? context.rhoBid ?? "1♠",
        context.partnerFirstBid,
        // An opponent's Jacoby transfer after their 1NT shows the NEXT suit,
        // so the named suit is still unbid for the advancer.
        [context.lhoBid, context.rhoBid].filter(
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
      const preemptOCInterference = [context.lhoBid, context.rhoBid]
        .filter((b): b is string => isRealBid(b))
        .sort((a, b) => BID_ORDER.indexOf(b) - BID_ORDER.indexOf(a))[0];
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
      // Partner's 5NT over my NT opening (no 4NT first): quantitative —
      // "pick a slam". Accept with 6NT.
      if (context.partnerBid === "5NT") {
        return {
          bid: "6NT",
          category: "Accept Partner's 5NT Slam Invitation",
          reasoning:
            "Partner's 5NT after your notrump opening (with no 4NT first) invites slam — 6NT at least, 7NT if you are maximum and partner is too. Bid 6NT.",
          handAnalysis: analyzeHand(hand),
          whatYourBidTellsPartner: "Accepting the small slam.",
          expectedResponses: [],
          confidence: "medium",
        };
      }
      const ntInterference = [context.lhoBid, context.rhoBid]
        .filter((b): b is string => isRealBid(b))
        .sort((a, b) => BID_ORDER.indexOf(b) - BID_ORDER.indexOf(a))[0];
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
      );
    }

    case "responder-nt-rebid":
      return getResponderNTRebid(
        hand,
        context.myPreviousBid ?? "2NT",
        context.partnerBid ?? "Pass",
        context.partnerFirstBid,
        context.myFirstBid,
        context.lhoBid,
        context.rhoBid,
      );

    case "rebid-after-suit": {
      // The binding interference floor is the opponents' HIGHEST bid (so a
      // rebid clears it).  Passed through so level math isn't blind to it.
      const oppBids = [context.lhoBid, context.rhoBid].filter(
        (b): b is string => isRealBid(b),
      );
      const interferenceBid =
        oppBids.length > 0
          ? oppBids.sort(
              (a, b) => BID_ORDER.indexOf(b) - BID_ORDER.indexOf(a),
            )[0]
          : undefined;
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

    case "auction-passed-out":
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
      return getOvercallerRebid(hand, context);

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
      );

    case "rebid-after-negative-double": {
      const ndFloor = [context.lhoBid, context.rhoBid]
        .filter((b): b is string => isRealBid(b))
        .sort((a, b) => BID_ORDER.indexOf(b) - BID_ORDER.indexOf(a))[0];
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
      return getResponseTo1NTDoubled(hand);

    case "after-own-double": {
      // The pressure point is the HIGHER of the two opponents' bids — the
      // advice refers to where the opponents now stand, not merely to RHO's
      // earlier overcall.
      const oppHighAOD = [context.rhoBid, context.lhoBid]
        .filter((b): b is string => isRealBid(b))
        .sort((a, b) => BID_ORDER.indexOf(b) - BID_ORDER.indexOf(a))[0];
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

    case "stayman-response":
      return getStaymanFollowUp(
        hand,
        context.partnerBid ?? "2♦",
        context.partnerContinuation,
        context.partnerFirstBid === "2NT",
      );

    case "stayman-opener-rebid":
      // After Stayman, responder's NEW minor at the 3-level is natural and
      // forcing: with no fit, bid 3NT.
      if (
        (context.partnerBid === "3♣" || context.partnerBid === "3♦") &&
        context.myFirstBid === "1NT" &&
        hand[suitFromBid(context.partnerBid)!] < 4
      ) {
        return {
          bid: "3NT",
          category: "3NT Over Responder's Natural Minor (After Stayman)",
          reasoning: `Partner's ${context.partnerBid} after Stayman is natural and forcing (a minor-suit hand with game interest). Without a fit for it, bid 3NT.`,
          handAnalysis: analyzeHand(hand),
          whatYourBidTellsPartner: "No fit for your minor — 3NT.",
          expectedResponses: [],
          confidence: "medium",
        };
      }
      return getStaymanOpenerRebid(
        hand,
        context.myPreviousBid ?? "2♦",
        context.partnerBid ?? "2NT",
        context.wasTransferCompletion ?? false,
        context.partnerHasNothingNew ?? false,
      );

    case "transfer-response":
      return getTransferFollowUp(
        hand,
        context.partnerBid ?? "2♥",
        context.partnerFirstBid === "2NT",
        context.after2COpening ?? false,
      );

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
 * Partner's overcall came in the BALANCING seat, "borrowing" about a king
 * from my hand: raise on 3+ trumps at the simple level with up to 12 HCP,
 * jump-raise (invitational) with 13-15 and 4 trumps; other advances are
 * unchanged (a hand that passed with real values was "trapped").
 */
function advanceBalancingOvercall(
  hand: Hand,
  context: AuctionContext,
  advanceOC: (h: Hand) => BidRecommendation,
): BidRecommendation {
  const pBid = context.partnerBid ?? "";
  const pSuit = suitFromBid(pBid);
  if (pSuit && /^[12]/.test(pBid) && hand[pSuit] >= 3 && hand.hcp >= 6) {
    const cheap = BID_ORDER.find(
      (b, i) => i > BID_ORDER.indexOf(pBid) && b.endsWith(pBid.slice(1)),
    )!;
    const jump = `${parseInt(cheap[0]) + 1}${pBid.slice(1)}`;
    const bid =
      hand.hcp >= 13 && hand[pSuit] >= 4 && parseInt(jump[0]) <= 3
        ? jump
        : hand.hcp <= 12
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
 * Auction-aware replacements for the generic "intended bid no longer
 * available" pass, for spots where the right call is knowable:
 *  - partner has placed the contract at the 6/7 level → pass;
 *  - partner raised my opened suit and the opponents outbid us → compete per
 *    the Law of Total Tricks, else pass;
 *  - partner has said nothing since my last bid → my hand is described, pass;
 *  - transfer completion / super-accept / reverse-strength new suit spots;
 *  - a weak hand jumped over by the opponents → pass.
 */
function contextualFallback(
  hand: Hand,
  context: AuctionContext,
  floor: string,
  intended: string[],
): BidRecommendation | undefined {
  const { partnerBid } = context;
  const analysis = analyzeHand(hand);
  const floorIdx = BID_ORDER.indexOf(floor);
  const cheapestIn = (sym: string) =>
    BID_ORDER.find((b, i) => i > floorIdx && b.endsWith(sym));
  const want = intended[0];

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
      return {
        bid: next,
        category: "Complete the Transfer Over Interference (4-Card Support)",
        reasoning: `The opponents' ${floor} took away the simple transfer completion (${want}). With 4+ ${suit} you still want to show the fit: bid ${next}.`,
        handAnalysis: analysis,
        whatYourBidTellsPartner: `4+ ${suit} — a real fit despite the interference.`,
        expectedResponses: [],
        confidence: "medium",
      };
    }
    return {
      bid: "Pass",
      category: "Pass — Transfer Blocked, No Extra Support",
      reasoning: `The opponents' ${floor} took away the transfer completion (${want}). With fewer than 4 ${suit}, pass: partner knows you hold at least 2, and can still bid ${suit} or double.`,
      handAnalysis: analysis,
      whatYourBidTellsPartner: `No 4-card ${suit} support.`,
      expectedResponses: [],
      confidence: "medium",
    };
  }

  // My Stayman denial (2♦/3♦) was blocked by interference: pass denies a
  // major just as well, and partner can still act.
  if (
    context.situation === "rebid-after-nt" &&
    ((myNTOpening === "1NT" && want === "2♦") ||
      (myNTOpening === "2NT" && want === "3♦"))
  ) {
    return {
      bid: "Pass",
      category: "Pass — Stayman Interrupted, No 4-Card Major",
      reasoning: `Partner asked with Stayman, but the opponents' ${floor} took away your ${want} denial. With no 4-card major, pass — that still says "no major". Partner can double, bid notrump with a stopper, or bid on.`,
      handAnalysis: analysis,
      whatYourBidTellsPartner: "No 4-card major.",
      expectedResponses: [],
      confidence: "medium",
    };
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
      return {
        bid: next,
        category: "New Suit Over Interference (17+, Reverse Values)",
        reasoning: `The opponents' ${floor} took away ${want}. With ${hand.hcp} HCP you have reverse values, so show the suit at the 2-level anyway: ${next}. Forcing one round.`,
        handAnalysis: analysis,
        whatYourBidTellsPartner: `17+ HCP with 4+ ${suitFromBid(want)}. Forcing.`,
        expectedResponses: [],
        confidence: "medium",
      };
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
  const isGameOrMore = (b: string) =>
    /^[67]/.test(b) ||
    (b[0] === "3" && b.endsWith("NT")) ||
    (b[0] === "4" && (/[♥♠]$/.test(b) || b.endsWith("NT"))) ||
    b[0] === "5";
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
  const rebidSituations = [
    "rebid-after-suit",
    "rebid-after-nt",
    "responder-rebid",
  ];
  if (!rebidSituations.includes(context.situation)) {
    const general = generalPass();
    if (general) return general;
    // A weak hand whose natural call was jumped over: pass is right.
    return hand.hcp <= 9
      ? outbidPass(
          `The opponents have bid up to ${floor}, past the call you wanted (${intended.join("/")}). With ${hand.hcp} HCP you are not strong enough to bid at this level — pass. Partner can still act.`,
        )
      : undefined;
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
    const next = BID_ORDER.find(
      (b, i) => i > BID_ORDER.indexOf(floor) && b.endsWith(sym),
    );
    const nextLevel = next ? Number(next[0]) : 8;
    if (next && nextLevel <= Math.min(lawLevel, 4)) {
      return {
        bid: next,
        category: "Competitive Rebid (Law of Total Tricks)",
        reasoning: `Partner raised your ${mySuit}, and the opponents have competed to ${floor}. With ${hand[mySuit]} ${mySuit} opposite partner's ${isMajor ? "3" : "4"}+ your side holds about ${total} trumps — the Law of Total Tricks says you can safely compete to the ${lawLevel}-level. Bid ${next}: this is competitive, not a game try.`,
        handAnalysis: analysis,
        whatYourBidTellsPartner: `Extra ${mySuit} length — competing, not inviting. Pass unless you have a clear extra.`,
        expectedResponses: [],
        confidence: "medium",
      };
    }
    return {
      bid: "Pass",
      category: "Pass (Opponents Outbid Our Fit)",
      reasoning: `Partner raised your ${mySuit}, but the opponents have competed to ${floor}. ${nextLevel <= lawLevel ? `Bidding ${next ?? "on"} above game level would be a sacrifice, and partner's raise was limited — leave that decision to partner.` : `With about ${total} combined trumps the Law of Total Tricks says stop at the ${lawLevel}-level — bidding on is not safe.`} Pass (partner can still double with a good defensive hand).`,
      handAnalysis: analysis,
      whatYourBidTellsPartner: "No extra length to compete further.",
      expectedResponses: [],
      confidence: "medium",
    };
  }
  const mine = context.myPreviousBid;
  if (
    isRealBid(mine) &&
    (!isRealBid(partnerBid) ||
      BID_ORDER.indexOf(mine) > BID_ORDER.indexOf(partnerBid))
  ) {
    return {
      bid: "Pass",
      category: "Pass (Hand Already Described)",
      reasoning: `Your ${mine} already described your hand, and partner has added nothing since. The opponents' ${floor} does not change that — bidding again would count the same values twice. Pass; partner can still act.`,
      handAnalysis: analysis,
      whatYourBidTellsPartner: `Nothing beyond my ${mine}.`,
      expectedResponses: [],
      confidence: "medium",
    };
  }
  return generalPass();
}

/**
 * Try to escalate a balanced-NT recommendation to the cheapest legal NT bid
 * above the current auction floor when the original recommendation is no
 * longer available.  Returns undefined if no sensible escalation is possible
 * (e.g. recommendation wasn't NT-based, or the cheapest legal NT would be
 * absurd given the hand).
 */
function tryEscalateNT(
  rec: BidRecommendation,
  hand: Hand,
  floorIdx: number,
): BidRecommendation | undefined {
  // Only escalate if the original concrete bid was a NT bid (1NT/2NT/3NT).
  const originalBids = extractAllConcreteBids(rec.bid);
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
    ...rec,
    bid: legalNT,
    reasoning: `${rec.reasoning} The auction has reached ${BID_ORDER[floorIdx]}, so the suggested low-level NT bid is no longer legal — bid ${legalNT} instead, the cheapest legal NT bid that still describes a balanced hand.`,
    whatYourBidTellsPartner: `${rec.whatYourBidTellsPartner} (Bid one level higher than normal only because the auction forced it — partner should not read extra strength into the raised level.)`,
    confidence: "medium" as const,
  };
}

export function getRecommendation(
  hand: Hand,
  context: AuctionContext,
): BidRecommendation {
  const rec = getRecommendationRaw(hand, context);

  // Safety net for Double/Redouble legality: you cannot double when the last
  // significant call was already a Double/Redouble (or when nothing has been
  // bid), and you can only redouble immediately over a Double.
  if (rec.bid === "Double") {
    const lc = context.lastCall;
    // (undefined = context built without auction history — cannot verify)
    if (lc === "Double" || lc === "Redouble") {
      return cleanPass(
        hand,
        "A double is not available here — the last significant call was already a double/redouble (or there is nothing to double). Pass instead; your values have either been shown or can be shown later.",
        "Pass (Double Not Available)",
      );
    }
  }
  if (
    rec.bid === "Redouble" &&
    context.lastCall !== undefined &&
    context.lastCall !== "Double"
  ) {
    return cleanPass(
      hand,
      "A redouble is only available directly over an opponent's double. Pass instead.",
      "Pass (Redouble Not Available)",
    );
  }

  // Safety net: ensure the recommended bid is legal in the current auction.
  // Only fires when EVERY concrete bid in the recommendation is at or below
  // the current bid floor — this preserves "2♥ or 3♥" style recommendations
  // where at least one alternative is still valid.
  const floor = getBidFloorFromContext(context);
  if (!floor) return rec;

  const floorIdx = BID_ORDER.indexOf(floor);
  const concreteBids = extractAllConcreteBids(rec.bid).filter(
    (b) => b !== "Pass" && b !== "Double" && b !== "Redouble",
  );
  if (concreteBids.length === 0) return rec; // Pass / Double / Redouble — already legal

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
      ...rec,
      bid: bestBid,
      reasoning: `${rec.reasoning} (The auction has progressed past the original bid; ${bestBid} is the cheapest legal alternative from the same recommendation.)`,
      confidence: "medium" as const,
    };
  }

  // All options too low — try a sensible NT escalation first.
  if (tooLow.length === concreteBids.length) {
    const escalated = tryEscalateNT(rec, hand, floorIdx);
    if (escalated) return escalated;
    const contextual = contextualFallback(hand, context, floor, concreteBids);
    if (contextual) return contextual;

    // No safe escalation — fall back to a CLEAN Pass.  Critically, do NOT
    // spread the abandoned recommendation: its "tells partner" and
    // "expected responses" describe a bid we are not making.
    return cleanPass(
      hand,
      `The bid this hand wanted to make (${concreteBids.join("/")}) is no longer available — the auction has already reached ${floor}. Bidding on at this level would promise strength or shape you have not shown. With nothing clearly right to say, pass; partner can still act.`,
      "Pass (Intended Bid No Longer Available)",
    );
  }

  return rec;
}

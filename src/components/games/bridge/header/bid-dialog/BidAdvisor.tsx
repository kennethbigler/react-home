import { Box, Divider, Grid, Paper, Typography } from "@mui/material";
import { useAtomValue, useSetAtom } from "jotai";
import { useEffect, useState } from "react";
import {
  bridgeRead,
  pendingContractAtom,
  type PendingContract,
} from "@/jotai/bridge-atom";
import {
  deriveSituation,
  getFinalContractDeclarerSeat,
  getFinalContractInfo,
} from "./advisor/bidding/derive-situation";
import {
  getAlternatives,
  type AlternativeBid,
} from "./advisor/bidding/alternatives";
import { getRecommendation } from "./advisor/bidding/router";
import { getRelatives } from "./advisor/bidding/positions";
import type {
  AuctionState,
  BidRecommendation as BidRecommendationType,
  Hand,
  Vulnerability,
} from "./advisor/bidding/types";
import AuctionContextInput from "./advisor/AuctionContext";
import AuctionKnowledge from "./advisor/AuctionKnowledge";
import BidRecommendation from "./advisor/BidRecommendation";
import HandInput from "./advisor/HandInput";
import {
  SUIT_NAMES,
  suitFromBid,
  suitSymbol,
} from "./advisor/bidding/hand-evaluation";

const DEFAULT_HAND: Hand = {
  hcp: 0,
  spades: 3,
  hearts: 3,
  diamonds: 4,
  clubs: 3,
};

const DEFAULT_STATE: AuctionState = {
  myPosition: 1,
  completedRounds: [],
  currentRound: {},
};

// Situations where the advisor keeps the aces / kings inputs visible.
const BLACKWOOD_ACE_SITUATIONS = new Set<string>([
  "blackwood-ace-response",
  "blackwood-response",
  "blackwood-kings",
]);
const KINGS_SITUATIONS = new Set<string>([
  "blackwood-kings-response",
  "gerber-kings-response",
  "blackwood-kings",
]);

// Situations where a stopper in the opponent's suit can change the call
// (usually a notrump bid).
const STOPPER_SITUATIONS = new Set<string>([
  "responding-1nt", // partner's 1NT with opponent interference
  "responding-to-simple-oc", // responding to partner's overcall
  "responding-to-jump-oc",
  "responding-to-double", // responding to partner's takeout double
  "overcalling", // we are overcalling an opponent's bid
  "rebid-after-negative-double", // opener rebids after partner's negative double
  "responding-weak2", // responding to partner's weak 2 with interference
]);

// Maps a contract bid's plain suit symbol to the emoji variant the Score form
// uses for its dropdown options.  NT passes through unchanged.
const CONTRACT_SUIT_TO_FORM: Record<string, string> = {
  "♠": "♠️",
  "♥": "♥️",
  "♦": "♦️",
  "♣": "♣️",
};

/** Parse a final-contract string (e.g. "3♠", "1NT") into the Score form's
 *  suit option + trick level.  Returns null if it can't be parsed. */
function parseContract(
  contract: string,
): { suit: string; tricks: number } | null {
  const tricks = parseInt(contract[0], 10);
  if (!tricks) return null;
  const rest = contract.slice(1);
  if (rest === "NT") return { suit: "NT", tricks };
  const suit = CONTRACT_SUIT_TO_FORM[rest];
  return suit ? { suit, tricks } : null;
}

export default function BidAdvisor() {
  const [hand, setHand] = useState<Hand>(DEFAULT_HAND);
  const [auctionState, setAuctionState] = useState<AuctionState>(DEFAULT_STATE);

  const { weVulnerable, theyVulnerable } = useAtomValue(bridgeRead);
  const vulnerability: Vulnerability =
    weVulnerable && theyVulnerable
      ? "both"
      : weVulnerable
        ? "we-only"
        : theyVulnerable
          ? "they-only"
          : "none";

  const totalCards = hand.spades + hand.hearts + hand.diamonds + hand.clubs;
  const handIsValid = totalCards === 13;

  // Bidding is over once three passes follow a bid (or the deal is passed out).
  // When complete there is nothing left to advise — we show the final contract
  // instead of a bid, and never ask about stoppers.
  const { isComplete: biddingComplete, finalContract } = getFinalContractInfo(
    auctionState.completedRounds,
    auctionState.currentRound,
    auctionState.myPosition,
  );

  // The engine is cheap (a few µs per call), so everything below is plain
  // render-time derivation — no memoization needed.
  const auctionContext = deriveSituation(auctionState, vulnerability);
  const { situation } = auctionContext;
  // Keep the aces input visible through the ENTIRE Blackwood sequence — the
  // kings follow-up needs the ace count to veto a grand slam with an ace
  // missing.
  const isBlackwoodAsk = BLACKWOOD_ACE_SITUATIONS.has(situation);
  const isBlackwoodKings = KINGS_SITUATIONS.has(situation);

  // Show stopper question when there is an opponent suit in play: RHO's suit,
  // else LHO's. 2♣ over an opponent's NT is Stayman, not a natural suit.
  const lhoIsNT = auctionContext.lhoBid?.endsWith("NT") ?? false;
  const rhoIsNT = auctionContext.rhoBid?.endsWith("NT") ?? false;
  const naturalSuit = (bid: string | undefined) =>
    bid === "2♣" && (lhoIsNT || rhoIsNT) ? undefined : suitFromBid(bid);
  const opponentSuitName =
    naturalSuit(auctionContext.rhoBid) ?? naturalSuit(auctionContext.lhoBid);

  // Only ask about the stopper when it would actually CHANGE the recommended
  // bid: compute the recommendation both ways and hide the question when the
  // answer makes no difference (e.g. a weak hand that passes regardless).
  const bidDiffers = (key: "hasStopperInOpponentSuit" | "goodSuitQuality") =>
    getRecommendation({ ...hand, [key]: true }, auctionContext).bid !==
    getRecommendation({ ...hand, [key]: false }, auctionContext).bid;

  const showStopperInput =
    !biddingComplete &&
    handIsValid &&
    opponentSuitName !== undefined &&
    STOPPER_SITUATIONS.has(situation) &&
    bidDiffers("hasStopperInOpponentSuit");

  const opponentSuitLabel = opponentSuitName
    ? `${suitSymbol(opponentSuitName)} ${opponentSuitName}`
    : "the opponent's suit";

  // ── Suit-quality question (weak-2 / preempt openings) ────────────────────────
  // SAYC preempts require a GOOD suit, but the tool only knows length + HCP.
  // Ask about suit quality ONLY in the preempt zone (an opening bid, a 6+ card
  // longest suit, 5–10 HCP) and ONLY when the answer would change the bid.
  const longestSuitName = SUIT_NAMES.reduce((best, s) =>
    hand[s] > hand[best] ? s : best,
  );
  const showSuitQualityInput =
    !biddingComplete &&
    handIsValid &&
    (situation === "opening" || situation === "overcalling") &&
    hand[longestSuitName] >= 6 &&
    hand.hcp >= 5 &&
    hand.hcp <= 10 &&
    bidDiffers("goodSuitQuality");

  // Strip each conditional input when its question is not shown, so stale
  // data from a previous auction state can't skew the recommendation.
  const effectiveHand: Hand = {
    ...hand,
    hasStopperInOpponentSuit: showStopperInput
      ? hand.hasStopperInOpponentSuit
      : undefined,
    goodSuitQuality: showSuitQualityInput ? hand.goodSuitQuality : undefined,
  };
  const recommendation: BidRecommendationType | null = handIsValid
    ? getRecommendation(effectiveHand, auctionContext)
    : null;
  // Nearby calls and the smallest hand change that would make each right —
  // the "why not" list, and a close-call flag when 1 HCP decides it.
  const alternatives: AlternativeBid[] = recommendation
    ? getAlternatives(effectiveHand, auctionContext, recommendation)
    : [];

  // Hand the CURRENTLY DISPLAYED auction's contract to the Score modal so it can
  // pre-fill suit/level/side.  This must track the live auction in both
  // directions: set it when the auction is complete, and CLEAR it when it is not
  // — otherwise a contract from a previous (now-abandoned) auction lingers in
  // the atom and the Score modal pre-fills a stale bid (e.g. an old 3♦ showing
  // up after a 1NT auction or a New Game reset).
  const setPendingContract = useSetAtom(pendingContractAtom);
  useEffect(() => {
    let pendingContract: PendingContract | null = null;
    if (biddingComplete && finalContract) {
      const parsed = parseContract(finalContract);
      if (parsed) {
        const declarerSeat = getFinalContractDeclarerSeat(
          auctionState.completedRounds,
          auctionState.currentRound,
          auctionState.myPosition,
        );
        const { partner } = getRelatives(auctionState.myPosition);
        const isWe =
          declarerSeat === auctionState.myPosition || declarerSeat === partner;
        pendingContract = { ...parsed, isWe };
      }
    }
    // Only write when the value actually changes, to avoid an update loop.
    setPendingContract((prev) => {
      const same =
        prev === pendingContract ||
        (!!prev &&
          !!pendingContract &&
          prev.suit === pendingContract.suit &&
          prev.tricks === pendingContract.tricks &&
          prev.isWe === pendingContract.isWe);
      return same ? prev : pendingContract;
    });
  }, [biddingComplete, finalContract, auctionState, setPendingContract]);

  return (
    <Box>
      {/* The "New Game" reset lives in the dialog's top bar. */}
      <Grid container spacing={2}>
        {/* ── Column 1: hand ──────────────────────────────────────────── */}
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <HandInput
              hand={hand}
              onChange={setHand}
              showAcesInput={isBlackwoodAsk}
              showKingsInput={isBlackwoodKings}
              showStopperInput={showStopperInput}
              opponentSuitLabel={opponentSuitLabel}
              showSuitQualityInput={showSuitQualityInput}
              longSuitLabel={longestSuitName}
            />
          </Paper>
        </Grid>

        {/* ── Column 2: auction context ───────────────────────────────── */}
        {/* Once bidding is complete there is no recommendation to show, so the
            recommendation column is hidden and this one widens to fill it. */}
        <Grid size={{ xs: 12, md: biddingComplete ? 8 : 4 }}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <AuctionContextInput
              state={auctionState}
              onChange={setAuctionState}
              weVulnerable={weVulnerable}
              theyVulnerable={theyVulnerable}
              recommendedBid={recommendation?.bid}
            />
          </Paper>
        </Grid>

        {/* ── Column 3: recommendation (hidden when bidding is complete) ── */}
        {!biddingComplete && (
          <Grid size={{ xs: 12, md: 4 }}>
            <Paper
              variant="outlined"
              sx={{ p: 2, minHeight: 200, position: "sticky", top: 0 }}
            >
              {recommendation ? (
                <BidRecommendation
                  recommendation={recommendation}
                  alternatives={alternatives}
                  knowledge={
                    <AuctionKnowledge state={auctionState} myHcp={hand.hcp} />
                  }
                />
              ) : (
                <Box
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    minHeight: 200,
                    gap: 1,
                    color: "text.secondary",
                  }}
                >
                  <Typography
                    variant="h6"
                    sx={{
                      color: "text.secondary",
                    }}
                  >
                    Recommendation
                  </Typography>
                  <Divider sx={{ width: "80%" }} />
                  <Typography
                    variant="body2"
                    sx={{
                      textAlign: "center",
                    }}
                  >
                    Enter your hand above (cards must total 13) to see your bid
                    recommendation.
                  </Typography>
                </Box>
              )}
            </Paper>
          </Grid>
        )}
      </Grid>
    </Box>
  );
}

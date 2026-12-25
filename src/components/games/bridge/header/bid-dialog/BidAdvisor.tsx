import { Box, Divider, Grid, Paper, Typography } from "@mui/material";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useEffect, useState } from "react";
import {
  bridgeRead,
  bridgeHandAtom,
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
  BiddingPosition,
  BidRecommendation as BidRecommendationType,
  Vulnerability,
} from "./advisor/bidding/types";
import AuctionContextInput from "./advisor/AuctionContext";
import AuctionKnowledge from "./advisor/AuctionKnowledge";
import BidRecommendation from "./advisor/BidRecommendation";
import HandInput from "./advisor/HandInput";
import {
  evaluateHoldings,
  validateHoldings,
  type Holdings,
} from "./advisor/bidding/holdings";
import { SUIT_NAMES, suitFromBid } from "./advisor/bidding/hand-evaluation";

const DEFAULT_CARDS: Holdings = {
  spades: "xxx",
  hearts: "xxx",
  diamonds: "xxxx",
  clubs: "xxx",
};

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

interface BidAdvisorProps {
  initialPosition?: BiddingPosition;
  onPositionChange?: (position: BiddingPosition) => void;
}

export default function BidAdvisor({
  initialPosition = 1,
  onPositionChange,
}: BidAdvisorProps) {
  const [enteredCards, setCards] = useAtom(bridgeHandAtom);
  const cards = enteredCards ?? DEFAULT_CARDS;
  const [auctionState, setAuctionState] = useState<AuctionState>({
    myPosition: initialPosition,
    completedRounds: [],
    currentRound: {},
  });

  const { weVulnerable, theyVulnerable } = useAtomValue(bridgeRead);
  const vulnerability: Vulnerability =
    weVulnerable && theyVulnerable
      ? "both"
      : weVulnerable
        ? "we-only"
        : theyVulnerable
          ? "they-only"
          : "none";

  const { error } = validateHoldings(cards);
  // Bidding is over once three passes follow a bid (or the deal is passed out).
  // When complete there is nothing left to advise — we show the final contract
  // instead of a bid, and never ask about stoppers.
  const {
    isComplete: biddingComplete,
    finalContract,
    doubling,
  } = getFinalContractInfo(
    auctionState.completedRounds,
    auctionState.currentRound,
    auctionState.myPosition,
  );

  // The engine is cheap (a few µs per call), so everything below is plain
  // render-time derivation — no memoization needed.
  const auctionContext = deriveSituation(auctionState, vulnerability);
  const hand = evaluateHoldings(cards, auctionContext);
  const recommendation: BidRecommendationType | null =
    !error && !biddingComplete ? getRecommendation(hand, auctionContext) : null;
  // Try the real ten in each suit without changing shape or HCP. The
  // candidate suit may differ from the longest (e.g. a Stayman double).
  const askTens = SUIT_NAMES.filter((suit) => {
    const holding = cards[suit];
    if (holding.includes("T")) return true;
    if (!recommendation || !holding.includes("x")) return false;
    const withTen = evaluateHoldings(
      { ...cards, [suit]: holding.replace("x", "T") },
      auctionContext,
    );
    return (
      getRecommendation(withTen, auctionContext).bid !== recommendation.bid
    );
  });
  // Nearby calls and the smallest hand change that would make each right —
  // the "why not" list, and a close-call flag when 1 HCP decides it.
  const alternatives: AlternativeBid[] = recommendation
    ? getAlternatives(hand, auctionContext, recommendation)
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
        pendingContract = { ...parsed, isWe, doubling };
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
          prev.doubling === pendingContract.doubling &&
          prev.isWe === pendingContract.isWe);
      return same ? prev : pendingContract;
    });
  }, [
    biddingComplete,
    finalContract,
    doubling,
    auctionState,
    setPendingContract,
  ]);

  return (
    <Box>
      {/* The "New Game" reset lives in the dialog's top bar. */}
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: biddingComplete ? 12 : 5 }}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 4 }}>
            <HandInput
              cards={cards}
              onChange={setCards}
              hand={hand}
              weakTwoSuit={
                auctionContext.situation === "responding-weak2" &&
                !biddingComplete
                  ? suitFromBid(auctionContext.partnerBid)
                  : undefined
              }
              askTens={askTens}
            />
            <Divider sx={{ my: 2 }} />
            <AuctionContextInput
              state={auctionState}
              onChange={(next) => {
                setAuctionState(next);
                if (next.myPosition !== auctionState.myPosition)
                  onPositionChange?.(next.myPosition);
              }}
              weVulnerable={weVulnerable}
              theyVulnerable={theyVulnerable}
              recommendedBid={recommendation?.bid}
            />
          </Paper>
        </Grid>

        {/* ── Recommendation (hidden when bidding is complete) ── */}
        {!biddingComplete && (
          <Grid size={{ xs: 12, md: 7 }}>
            <Paper
              variant="outlined"
              sx={{
                p: 2,
                borderRadius: 4,
                minHeight: 200,
                position: "sticky",
                top: 0,
              }}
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
                    Correct the card counts or missing honors to see your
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

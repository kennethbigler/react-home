import type { Holdings } from "@/components/games/bridge/header/bid-dialog/advisor/bidding/holdings";
import { atom } from "jotai";
import type { BiddingPosition } from "@/components/games/bridge/header/bid-dialog/advisor/bidding/types";
import { getRelatives } from "@/components/games/bridge/header/bid-dialog/advisor/bidding/positions";
import persistentAtom from "./storage";

export type AboveScores = [
  [number[], number[]],
  [number[], number[]],
  [number[], number[]],
];

/** A contract handed off from the Bid Advisor to pre-fill the Score modal.
 *  `suit` is one of the ScoreForm suit options (e.g. "♠️", "NT").  Cleared
 *  (set to null) once the Score modal has consumed it. */
export interface PendingContract {
  suit: string;
  tricks: number;
  isWe: boolean;
  declarerTricks?: number;
  doubling?: "doubled" | "redoubled";
}

export const bridgeSuitOrderAtom = persistentAtom<"hand" | "value">(
  "bridgeSuitOrder",
  "hand",
);

// Current deal only. Scoring can use the hand even if the auction was entered manually.
export const bridgeHandAtom = atom<Holdings | null>(null);
export const biddingPositionAtom = atom<BiddingPosition>(1);

// A seat can repeat and an empty hand can remain null across deals.
export const dealIdAtom = atom(0);
const scoredDealsAtom = atom<
  {
    position: BiddingPosition;
    hand: Holdings | null;
    contract: PendingContract;
  }[]
>([]);

const clearDealAtom = atom(null, (_get, set) => {
  set(dealIdAtom, (id) => id + 1);
  set(pendingContractAtom, null);
  set(bridgeHandAtom, null);
});

export const resetRubberDealsAtom = atom(null, (_get, set) => {
  set(scoredDealsAtom, []);
  set(clearDealAtom);
});

// The dealer moves clockwise, so our position in the next auction moves back.
export const nextDealAtom = atom(
  null,
  (get, set, contract?: PendingContract) => {
    const position = get(biddingPositionAtom);
    if (contract) {
      const hand = get(bridgeHandAtom);
      set(scoredDealsAtom, (deals) => [...deals, { position, hand, contract }]);
    }
    set(biddingPositionAtom, getRelatives(position).rho);
    set(clearDealAtom);
  },
);

export const undoScoredDealAtom = atom(null, (get, set) => {
  const deals = get(scoredDealsAtom);
  const last = deals.at(-1);
  // Scores persist across reloads, private hand information does not.
  if (!last) return;
  set(scoredDealsAtom, deals.slice(0, -1));
  set(dealIdAtom, (id) => id + 1);
  set(biddingPositionAtom, last.position);
  set(bridgeHandAtom, last.hand);
  set(pendingContractAtom, last.contract);
});

export interface BridgeState {
  aboveScores: AboveScores;
  bids: string[];
  weBelow: number[];
  theyBelow: number[];
  weRubbers: number;
  theyRubbers: number;
}

export const newBridgeGame: () => Omit<
  BridgeState,
  "weRubbers" | "theyRubbers"
> = () => ({
  aboveScores: [
    [[], []],
    [[], []],
    [[], []],
  ],
  bids: [],
  weBelow: [],
  theyBelow: [],
});

const bridgeAtom = persistentAtom<BridgeState>("bridgeAtom", {
  ...newBridgeGame(),
  weRubbers: 0,
  theyRubbers: 0,
});

/** Transient Bid Advisor → Score modal hand-off; deliberately not persisted. */
export const pendingContractAtom = atom<PendingContract | null>(null);
pendingContractAtom.debugLabel = "pendingContractAtom";

export const sum = (scores: number[]) => scores.reduce((acc, n) => acc + n, 0);

export const bridgeRead = atom((get) => {
  // access state
  const { aboveScores: aScores, weBelow, theyBelow } = get(bridgeAtom);
  // track wins
  let weWins = 0;
  let theyWins = 0;
  let gameIdx = 0;
  let weSum = sum(weBelow);
  let theySum = sum(theyBelow);
  // calculate wins
  aScores.forEach(([we, they]) => {
    const weScore = sum(we);
    const theyScore = sum(they);
    weSum += weScore;
    theySum += theyScore;
    if (weScore > theyScore && weScore >= 100) {
      weWins += 1;
      gameIdx += 1;
    } else if (theyScore > weScore && theyScore >= 100) {
      theyWins += 1;
      gameIdx += 1;
    }
  });
  // calculate vulnerabilities
  const weVulnerable = weWins > 0;
  const theyVulnerable = theyWins > 0;

  if (weWins === 2 && theyWins === 0) {
    weSum += 700;
  } else if (weWins === 2 && theyWins === 1) {
    weSum += 500;
  } else if (theyWins === 2 && weWins === 0) {
    theySum += 700;
  } else if (theyWins === 2 && weWins === 1) {
    theySum += 500;
  }

  return {
    gameIdx,
    weSum,
    weWins,
    weVulnerable,
    theySum,
    theyWins,
    theyVulnerable,
  };
});
bridgeRead.debugLabel = "bridgeRead";

export default bridgeAtom;

import type { BidRound, BiddingPosition } from "./types";

export const POSITIONS = [
  1, 2, 3, 4,
] as const satisfies readonly BiddingPosition[];

export function getRelatives(position: BiddingPosition): {
  partner: BiddingPosition;
  lho: BiddingPosition;
  rho: BiddingPosition;
} {
  const idx = position - 1;
  return {
    partner: POSITIONS[(idx + 2) % 4],
    lho: POSITIONS[(idx + 1) % 4],
    rho: POSITIONS[(idx + 3) % 4],
  };
}

export interface AuctionCall {
  seat: BiddingPosition;
  call: string;
}

/** Only calls made before this seat acts, in dealer order. Missing seats
 * have not acted and must not count as passes. */
export function callsBefore(
  completedRounds: readonly BidRound[],
  currentRound: BidRound,
  position: BiddingPosition,
): AuctionCall[] {
  const calls: AuctionCall[] = [];
  for (const round of completedRounds) {
    for (const seat of POSITIONS) {
      const call = round[seat];
      if (call !== undefined) calls.push({ seat, call });
    }
  }
  for (const seat of POSITIONS) {
    if (seat === position) break;
    const call = currentRound[seat];
    if (call !== undefined) calls.push({ seat, call });
  }
  return calls;
}

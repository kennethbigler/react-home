import {
  longestSuitInfo,
  SUIT_NAMES,
  suitFromBid,
  type SuitName,
} from "./hand-evaluation";
import type { AuctionContext, Hand } from "./types";

// One character per card. The UI uses x for an unspecified low card.
export type Holdings = Record<SuitName, string>;

export const HONORS = [
  { rank: "A", name: "Ace", points: 4 },
  { rank: "K", name: "King", points: 3 },
  { rank: "Q", name: "Queen", points: 2 },
  { rank: "J", name: "Jack", points: 1 },
] as const;

export function topThree(cards: string) {
  return ["A", "K", "Q"].filter((rank) => cards.includes(rank)).length;
}

// There are only eight ranks below ten. With nine unspecified spots
// the ten is certain, even if the user never needed to select it.
export function tenIsCertain(cards: string) {
  return cards.includes("T") || (cards.match(/x/g)?.length ?? 0) === 9;
}

export function honorCount(cards: string) {
  return (cards.match(/[AKQJ]/g)?.length ?? 0) + Number(tenIsCertain(cards));
}

export function suitQuality(hand: Hand, suit: SuitName) {
  return hand.holdings ? goodSuit(hand.holdings[suit]) : hand.goodSuitQuality;
}

function goodSuit(cards: string) {
  const top = topThree(cards);
  return top >= 2 || (top === 1 && cards.includes("J") && tenIsCertain(cards));
}

/**
 * The opponents' NATURAL suit: RHO's, else LHO's. A Stayman or transfer
 * reply to their own notrump (2♣/2♦/2♥ over 1NT, 3♣/3♦/3♥ over 2NT) is
 * artificial, so it is skipped.
 */
function opponentNaturalSuit(context: AuctionContext): SuitName | undefined {
  const { lhoBid, rhoBid } = context;
  const natural = (bid: string | undefined, other: string | undefined) => {
    const artificial =
      (other === "1NT" && /^2[♣♦♥]$/.test(bid ?? "")) ||
      (other === "2NT" && /^3[♣♦♥]$/.test(bid ?? ""));
    return artificial ? undefined : suitFromBid(bid);
  };
  return natural(rhoBid, lhoBid) ?? natural(lhoBid, rhoBid);
}

/** A, Kx, Qxx or Jxxx. */
export function hasStopper(cards: string) {
  return HONORS.some(
    ({ rank, points }) => cards.includes(rank) && cards.length >= 5 - points,
  );
}

/** Shared by the advisor, the corpus and the full-deal simulator. */
export function evaluateHoldings(
  cards: Holdings,
  context: AuctionContext,
): Hand {
  const hand: Hand = {
    spades: cards.spades.length,
    hearts: cards.hearts.length,
    diamonds: cards.diamonds.length,
    clubs: cards.clubs.length,
    hcp: 0,
    holdings: cards,
  };
  for (const suit of SUIT_NAMES) {
    for (const { rank, points } of HONORS) {
      if (cards[suit].includes(rank)) hand.hcp += points;
    }
  }
  hand.aces = SUIT_NAMES.filter((s) => cards[s].includes("A")).length;
  hand.kings = SUIT_NAMES.filter((s) => cards[s].includes("K")).length;
  const opponent = opponentNaturalSuit(context);
  if (opponent) {
    hand.hasStopperInOpponentSuit = hasStopper(cards[opponent]);
  }
  const trump = suitFromBid(context.agreedSuit);
  if (trump) hand.topTrumpHonors = topThree(cards[trump]) >= 2;
  hand.goodSuitQuality = goodSuit(cards[longestSuitInfo(hand).name]);
  return hand;
}

/** Only nine cards per suit can be below a jack, including the ten. */
export function validateHoldings(cards: Holdings) {
  const total = SUIT_NAMES.reduce((sum, suit) => sum + cards[suit].length, 0);
  if (total !== 13)
    return { total, error: `Card counts must total 13 (currently ${total})` };
  const missing = SUIT_NAMES.find(
    (s) => cards[s].replace(/[AKQJ]/g, "").length > 9,
  );
  return {
    total,
    error: missing ? `Select the missing honors in ${missing}.` : undefined,
  };
}

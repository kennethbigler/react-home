/**
 * Converts saycbridge test cases (github.com/eseidel/saycbridge, BSD-3-Clause)
 * into Bid Advisor inputs: the summary `Hand` the UI collects (HCP, lengths,
 * and the optional aces/kings, stopper and suit-quality answers — kept only
 * when the UI would ask that question) plus the auction state.
 */
import { answeredHand, getHandQuestions } from "../bidding/conditional-inputs";
import { deriveSituation } from "../bidding/derive-situation";
import type {
  AuctionContext,
  BiddingPosition,
  BidRound,
  Hand,
  Vulnerability,
} from "../bidding/types";

export interface SaycCase {
  id: string;
  group: string;
  /** saycbridge order: clubs.diamonds.hearts.spades */
  hand: string;
  expected: string;
  history: string;
  vul: string;
  note?: string;
}

const HCP: Record<string, number> = { A: 4, K: 3, Q: 2, J: 1 };
const SYM: Record<string, string> = { C: "♣", D: "♦", H: "♥", S: "♠" };

/** "1N" → "1NT", "2C" → "2♣", "P" → "Pass", "X" → "Double", "XX" → "Redouble" */
export function toCall(c: string): string {
  if (c === "P") return "Pass";
  if (c === "X") return "Double";
  if (c === "XX") return "Redouble";
  return c[1] === "N" ? `${c[0]}NT` : `${c[0]}${SYM[c[1]]}`;
}

function hasStopper(cards: string): boolean {
  if (cards.includes("A")) return true;
  if (cards.includes("K") && cards.length >= 2) return true;
  if (cards.includes("Q") && cards.length >= 3) return true;
  return cards.includes("J") && cards.length >= 4;
}

/** 2 of the top 3 honors, or 3 of the top 5 — the UI's "good suit" question. */
function goodSuit(cards: string): boolean {
  const top3 = [..."AKQ"].filter((r) => cards.includes(r)).length;
  const top5 = [..."AKQJT"].filter((r) => cards.includes(r)).length;
  return top3 >= 2 || top5 >= 3;
}

/**
 * The opponents' NATURAL suits (what the UI's stopper question is about):
 * skips Stayman 2♣ and Jacoby transfers after their 1NT/2NT.
 */
function opponentSuits(calls: string[], mySeatIdx: number): string[] {
  const suits = new Set<string>();
  calls.forEach((call, i) => {
    if (i % 2 === mySeatIdx % 2) return;
    if (!/^[1-7][♠♥♦♣]$/.test(call)) return;
    const partnerOfBidder = calls[i - 2];
    const conventional =
      (partnerOfBidder === "1NT" || partnerOfBidder === "2NT") &&
      (call === "2♣" || call === "2♦" || call === "2♥" || call === "3♣");
    if (!conventional) suits.add(call[1]);
  });
  return [...suits];
}

export function caseToInputs(c: SaycCase): {
  hand: Hand;
  context: AuctionContext;
  seat: BiddingPosition;
} {
  const [clubs, diamonds, hearts, spades] = c.hand.split(".");
  const bySym: Record<string, string> = {
    "♣": clubs,
    "♦": diamonds,
    "♥": hearts,
    "♠": spades,
  };
  const all = clubs + diamonds + hearts + spades;
  if (all.length !== 13) {
    throw new Error(`${c.id || c.hand}: a hand must have 13 cards`);
  }
  const calls = c.history.trim()
    ? c.history.trim().split(/\s+/).map(toCall)
    : [];
  const seatIdx = calls.length % 4;
  const seat = (seatIdx + 1) as BiddingPosition;

  const oppSuits = opponentSuits(calls, seatIdx);
  const longest = [spades, hearts, diamonds, clubs].reduce((a, b) =>
    b.length > a.length ? b : a,
  );
  const hand: Hand = {
    hcp: [...all].reduce((t, r) => t + (HCP[r] ?? 0), 0),
    spades: spades.length,
    hearts: hearts.length,
    diamonds: diamonds.length,
    clubs: clubs.length,
    aces: [...all].filter((r) => r === "A").length,
    kings: [...all].filter((r) => r === "K").length,
    ...(oppSuits.length > 0 && {
      hasStopperInOpponentSuit: oppSuits.every((s) => hasStopper(bySym[s])),
    }),
    goodSuitQuality: goodSuit(longest),
  };

  // Dealer is North (seat 1). Vulnerability is absolute (N-S / E-W).
  const nsVul = c.vul === "N-S" || c.vul === "Both";
  const ewVul = c.vul === "E-W" || c.vul === "Both";
  const weVul = seat % 2 === 1 ? nsVul : ewVul;
  const theyVul = seat % 2 === 1 ? ewVul : nsVul;
  const vul: Vulnerability =
    weVul && theyVul
      ? "both"
      : weVul
        ? "we-only"
        : theyVul
          ? "they-only"
          : "none";

  const rounds: BidRound[] = [];
  calls.forEach((call, i) => {
    const r = Math.floor(i / 4);
    rounds[r] ??= {};
    rounds[r][((i % 4) + 1) as BiddingPosition] = call;
  });
  const full = calls.length % 4 === 0;
  const context = deriveSituation(
    {
      myPosition: seat,
      completedRounds: full ? rounds : rounds.slice(0, -1),
      currentRound: full ? {} : (rounds[rounds.length - 1] ?? {}),
    },
    vul,
  );
  return {
    hand: answeredHand(hand, getHandQuestions(hand, context)),
    context,
    seat,
  };
}

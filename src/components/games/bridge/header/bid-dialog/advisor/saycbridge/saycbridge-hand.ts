/** Convert the saycbridge corpus into the same holdings and context as the UI. */
import { evaluateHoldings } from "../bidding/holdings";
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

const SYM: Record<string, string> = { C: "♣", D: "♦", H: "♥", S: "♠" };

/** "1N" → "1NT", "2C" → "2♣", "P" → "Pass", "X" → "Double", "XX" → "Redouble" */
export function toCall(c: string): string {
  if (c === "P") return "Pass";
  if (c === "X") return "Double";
  if (c === "XX") return "Redouble";
  return c[1] === "N" ? `${c[0]}NT` : `${c[0]}${SYM[c[1]]}`;
}

export function caseToInputs(c: SaycCase): {
  hand: Hand;
  context: AuctionContext;
  seat: BiddingPosition;
} {
  const [clubs, diamonds, hearts, spades] = c.hand.split(".");
  const all = clubs + diamonds + hearts + spades;
  if (all.length !== 13) {
    throw new Error(`${c.id || c.hand}: a hand must have 13 cards`);
  }
  const calls = c.history.trim()
    ? c.history.trim().split(/\s+/).map(toCall)
    : [];
  const seatIdx = calls.length % 4;
  const seat = (seatIdx + 1) as BiddingPosition;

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
    hand: evaluateHoldings({ clubs, diamonds, hearts, spades }, context),
    context,
    seat,
  };
}

/**
 * "What we know so far": what each other player's calls have promised —
 * an HCP range and minimum suit lengths — inferred from the public auction
 * alone (never from anyone's cards). Only the well-defined SAYC calls
 * narrow the ranges; every call also carries its tooltip meaning.
 */
import { getBidMeaning } from "./bid-meaning";
import { BID_ORDER, isRealBid } from "./bid-order";
import { getRelatives } from "./positions";
import type { AuctionState, BiddingPosition } from "./types";

type SuitSym = "♠" | "♥" | "♦" | "♣";

export interface SeatKnowledge {
  seat: BiddingPosition;
  relationship: "partner" | "lho" | "rho";
  hcpMin: number;
  hcpMax: number;
  /** Minimum length promised in each suit (only suits with a promise). */
  minLength: Partial<Record<SuitSym, number>>;
  /** Maximum length (e.g. shortness promised by a takeout double). */
  maxLength: Partial<Record<SuitSym, number>>;
  balanced: boolean;
  calls: { call: string; meaning: string }[];
}

const SUITS: SuitSym[] = ["♠", "♥", "♦", "♣"];
const suitOf = (bid: string) => bid.slice(1) as SuitSym;
const levelOf = (bid: string) => Number(bid[0]);
const isSuitBid = (b: string) => /^[1-7][♠♥♦♣]$/.test(b);

interface Flat {
  seat: BiddingPosition;
  call: string;
}

function flatten(state: AuctionState): Flat[] {
  const out: Flat[] = [];
  for (const r of state.completedRounds) {
    for (const s of [1, 2, 3, 4] as BiddingPosition[]) {
      if (r[s] !== undefined) out.push({ seat: s, call: r[s] });
    }
  }
  for (const s of [1, 2, 3, 4] as BiddingPosition[]) {
    if (s < state.myPosition && state.currentRound[s] !== undefined) {
      out.push({ seat: s, call: state.currentRound[s] });
    }
  }
  return out;
}

/** Cheapest legal bid in `sym` above `floor`. */
function cheapestAbove(floor: string | undefined, sym: string): string {
  const idx = floor ? BID_ORDER.indexOf(floor) : -1;
  return BID_ORDER.find((b, i) => i > idx && b.endsWith(sym)) ?? "";
}

export function inferAuctionKnowledge(state: AuctionState): SeatKnowledge[] {
  const me = state.myPosition;
  const rel = getRelatives(me);
  const relOf = (s: BiddingPosition): SeatKnowledge["relationship"] =>
    s === rel.partner ? "partner" : s === rel.lho ? "lho" : "rho";
  const flat = flatten(state);
  const know = new Map<BiddingPosition, SeatKnowledge>();
  for (const s of [rel.partner, rel.lho, rel.rho]) {
    know.set(s, {
      seat: s,
      relationship: relOf(s),
      hcpMin: 0,
      hcpMax: 37,
      minLength: {},
      maxLength: {},
      balanced: false,
      calls: [],
    });
  }
  const narrow = (k: SeatKnowledge, min: number, max: number) => {
    k.hcpMin = Math.max(k.hcpMin, min);
    k.hcpMax = Math.min(k.hcpMax, max);
    if (k.hcpMin > k.hcpMax) k.hcpMax = k.hcpMin; // conflicting inferences
  };
  const promise = (k: SeatKnowledge, sym: SuitSym, n: number) => {
    k.minLength[sym] = Math.max(k.minLength[sym] ?? 0, n);
  };

  let openingIdx = -1;
  flat.forEach(({ seat, call }, i) => {
    const before = flat.slice(0, i);
    const lastReal = [...before].reverse().find((e) => isRealBid(e.call));
    const { partner } = getRelatives(seat);
    const seatActed = before.some((e) => e.seat === seat && e.call !== "Pass");
    const partnerFirst = before.find(
      (e) => e.seat === partner && isRealBid(e.call),
    )?.call;
    const partnerPrev =
      [...before].reverse().find((e) => e.seat === partner && e.call !== "Pass")
        ?.call ?? "none";
    const opening = openingIdx >= 0 ? flat[openingIdx] : undefined;
    const k = know.get(seat);

    if (k) {
      const lastNonPass = [...before].reverse().find((e) => e.call !== "Pass");
      k.calls.push({
        call,
        meaning: getBidMeaning(call, k.relationship, {
          prevHighBid: lastReal?.call,
          bidderPreviousBid: [...before]
            .reverse()
            .find((e) => e.seat === seat && e.call !== "Pass")?.call,
          bidderPartnerPreviousBid: partnerPrev,
          auctionOpeningBid: opening?.call,
          bidderPartnerFirstBid: partnerFirst,
          oppDoubledJustBefore:
            !!lastNonPass &&
            lastNonPass.call === "Double" &&
            lastNonPass.seat !== partner &&
            lastNonPass.seat !== seat,
        }),
      });
    }

    // ── Before anyone has opened ──────────────────────────────────────────
    if (!opening) {
      if (call === "Pass") {
        if (k) narrow(k, 0, 12);
        return;
      }
      if (isRealBid(call)) openingIdx = i;
      if (!k || !isRealBid(call)) return;
      if (call === "1NT") {
        narrow(k, 15, 17);
        k.balanced = true;
      } else if (call === "2NT") {
        narrow(k, 20, 21);
        k.balanced = true;
      } else if (call === "2♣") {
        narrow(k, 22, 37);
      } else if (/^1[♣♦]$/.test(call)) {
        narrow(k, 12, 21);
        promise(k, suitOf(call), 3);
      } else if (/^1[♥♠]$/.test(call)) {
        narrow(k, 12, 21);
        promise(k, suitOf(call), 5);
      } else if (/^2[♦♥♠]$/.test(call)) {
        narrow(k, 5, 11);
        promise(k, suitOf(call), 6);
      } else if (/^3[♣♦♥♠]$/.test(call)) {
        narrow(k, 5, 10);
        promise(k, suitOf(call), 7);
      } else if (/^4[♥♠]$/.test(call)) {
        narrow(k, 5, 11);
        promise(k, suitOf(call), 7);
      }
      return;
    }
    if (!k || seatActed) return; // only first actions are narrowed

    const partnerOpened = opening.seat === partner;
    const rhoCall = before[before.length - 1]?.call;
    const contested = rhoCall !== undefined && rhoCall !== "Pass";

    // ── First response to partner's opening ───────────────────────────────
    if (partnerOpened && partnerFirst === opening.call) {
      const open = opening.call;
      if (open === "1NT" && !contested) {
        if (call === "Pass") narrow(k, 0, 7);
        else if (call === "2♦") promise(k, "♥", 5);
        else if (call === "2♥") promise(k, "♠", 5);
        else if (call === "2NT") narrow(k, 8, 9);
        else if (call === "3NT") narrow(k, 10, 15);
        return;
      }
      if (!/^1[♣♦♥♠]$/.test(open)) return;
      const openSym = suitOf(open);
      const major = openSym === "♥" || openSym === "♠";
      if (call === "Pass") {
        if (!contested) narrow(k, 0, 5);
        return;
      }
      if (!isSuitBid(call) && call !== "1NT") return;
      if (call === "1NT" && !contested) {
        narrow(k, 6, major ? 9 : 10);
        return;
      }
      if (!isSuitBid(call)) return;
      const sym = suitOf(call);
      if (sym === openSym) {
        // A simple raise means 6-10 even in competition; a jump raise is a
        // limit raise only when uncontested (preemptive after interference).
        if (levelOf(call) === 2) narrow(k, 6, 10);
        else if (levelOf(call) === 3 && !contested) narrow(k, 10, 12);
        promise(k, sym, major ? 3 : 4);
        return;
      }
      if (sym !== openSym && !contested) {
        const cheapest = cheapestAbove(lastReal?.call, sym);
        if (call !== cheapest) {
          narrow(k, 17, 37); // jump shift
          promise(k, sym, 5);
        } else if (levelOf(call) === 1) {
          narrow(k, 6, 37);
          promise(k, sym, 4);
        } else {
          narrow(k, 10, 37);
          promise(k, sym, sym === "♥" && openSym === "♠" ? 5 : 4);
        }
      }
      return;
    }

    // ── First action after the OPPONENTS opened ───────────────────────────
    if (!partnerOpened && !partnerFirst && opening.seat !== seat) {
      const oppSuit = isSuitBid(opening.call) ? suitOf(opening.call) : null;
      const balancing =
        before.length >= 3 &&
        before[before.length - 1].call === "Pass" &&
        before[before.length - 2].call === "Pass";
      // Double of a 1NT opening is for penalties (about 15+).
      if (
        call === "Double" &&
        opening.call === "1NT" &&
        lastReal?.call === "1NT"
      ) {
        narrow(k, 15, 37);
        return;
      }
      if (call === "Double" && oppSuit && levelOf(lastReal!.call) <= 3) {
        narrow(k, balancing ? 9 : 12, 37);
        k.maxLength[oppSuit] = 2;
        return;
      }
      if (call === "1NT" && oppSuit) {
        narrow(k, balancing ? 11 : 15, balancing ? 14 : 18);
        k.balanced = true;
        return;
      }
      if (!isSuitBid(call) || !oppSuit || opening.call.endsWith("NT")) return;
      const sym = suitOf(call);
      if (sym === oppSuit && levelOf(call) === 2) {
        // Michaels cuebid
        if (oppSuit === "♣" || oppSuit === "♦") {
          promise(k, "♥", 5);
          promise(k, "♠", 5);
        } else promise(k, oppSuit === "♥" ? "♠" : "♥", 5);
        return;
      }
      const cheapest = cheapestAbove(lastReal?.call, sym);
      if (call !== cheapest) {
        narrow(k, 5, 10); // weak jump overcall
        promise(k, sym, 6);
      } else {
        narrow(k, levelOf(call) === 1 ? 8 : 10, levelOf(call) === 1 ? 16 : 17);
        promise(k, sym, 5);
      }
    }
  });

  return [...know.values()];
}

/** Format one seat's knowledge as a compact line, e.g. "12–21 HCP · 5+♥". */
export function describeKnowledge(k: SeatKnowledge): string {
  const parts: string[] = [];
  if (k.hcpMin > 0 || k.hcpMax < 37) {
    parts.push(
      k.hcpMax >= 37
        ? `${k.hcpMin}+ HCP`
        : k.hcpMin === 0
          ? `0–${k.hcpMax} HCP`
          : `${k.hcpMin}–${k.hcpMax} HCP`,
    );
  }
  if (k.balanced) parts.push("balanced");
  for (const s of SUITS) {
    if (k.minLength[s]) parts.push(`${k.minLength[s]}+${s}`);
    if (k.maxLength[s] !== undefined) parts.push(`≤${k.maxLength[s]}${s}`);
  }
  return parts.length ? parts.join(" · ") : "nothing definite yet";
}

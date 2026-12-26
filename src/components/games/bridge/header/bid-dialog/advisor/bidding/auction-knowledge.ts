/**
 * "What we know so far": what each other player's calls have promised —
 * an HCP range and minimum suit lengths — inferred from the public auction
 * alone (never from anyone's cards). Only the well-defined SAYC calls
 * narrow the ranges; every call also carries its tooltip meaning.
 */
import { getBidMeaning, type BidMeaningContext } from "./bid-meaning";
import { cheapestBidAbove, isRealBid, isTwoOverOne } from "./bid-order";
import { callsBefore, getRelatives, type AuctionCall } from "./positions";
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
  feature?: SuitSym;
  calls: { call: string; meaning: string }[];
}

const SUITS: SuitSym[] = ["♠", "♥", "♦", "♣"];
/** The most HCP one hand can hold — an hcpMax of 37 means "no upper limit". */
export const MAX_HCP = 37;

/** True once the auction has narrowed this seat's HCP range at all. */
export const hcpNarrowed = (k: SeatKnowledge) =>
  k.hcpMin > 0 || k.hcpMax < MAX_HCP;
const suitOf = (bid: string) => bid.slice(1) as SuitSym;
const levelOf = (bid: string) => Number(bid[0]);
const isSuitBid = (b: string) => /^[1-7][♠♥♦♣]$/.test(b);

/** The tooltip context for `seat`'s call, given the calls made before it. */
export function bidMeaningContext(
  before: readonly AuctionCall[],
  seat: BiddingPosition,
): BidMeaningContext {
  const { partner } = getRelatives(seat);
  const latest = (pred: (e: AuctionCall) => boolean) =>
    before.findLast(pred)?.call;
  const first = (pred: (e: AuctionCall) => boolean) => before.find(pred)?.call;
  const lastNonPass = before.findLast((e) => e.call !== "Pass");
  // Pass-out (balancing) seat for a call at index `i`: the two calls just
  // before it were passes, and someone had made a real bid earlier.
  const balancingAt = (i: number) =>
    i >= 3 &&
    before[i - 1]?.call === "Pass" &&
    before[i - 2]?.call === "Pass" &&
    before.slice(0, i - 2).some((e) => isRealBid(e.call));
  const partnerLastReal = before.findLastIndex(
    (e) => e.seat === partner && isRealBid(e.call),
  );
  const partnerLast = before[partnerLastReal]?.call;
  return {
    prevHighBid: latest((e) => isRealBid(e.call)),
    bidderPreviousBid: latest((e) => e.seat === seat && e.call !== "Pass"),
    bidderFirstBid: first((e) => e.seat === seat && isRealBid(e.call)),
    bidderPartnerPreviousBid:
      latest((e) => e.seat === partner && e.call !== "Pass") ?? "none",
    auctionOpeningBid: first((e) => isRealBid(e.call)),
    bidderPartnerFirstBid: first(
      (e) => e.seat === partner && isRealBid(e.call),
    ),
    oppDoubledJustBefore:
      !!lastNonPass &&
      lastNonPass.call === "Double" &&
      lastNonPass.seat !== partner &&
      lastNonPass.seat !== seat,
    inBalancingSeat: balancingAt(before.length),
    partnerBalanced: partnerLastReal >= 0 && balancingAt(partnerLastReal),
    opponentSuits: before
      .filter((e) => e.seat !== partner && e.seat !== seat && isSuitBid(e.call))
      .map((e) => e.call[1]),
    // (only an opponent's NATURAL suit counts — not their own cue-bid of a
    // suit our side had already bid)
    partnerCuedOpponents:
      !!partnerLast &&
      isSuitBid(partnerLast) &&
      before
        .slice(0, partnerLastReal)
        .some(
          (e, j) =>
            e.seat !== partner &&
            e.seat !== seat &&
            isSuitBid(e.call) &&
            e.call[1] === partnerLast[1] &&
            !before
              .slice(0, j)
              .some(
                (o) =>
                  (o.seat === partner || o.seat === seat) &&
                  isSuitBid(o.call) &&
                  o.call[1] === e.call[1],
              ),
        ),
  };
}

export function inferAuctionKnowledge(state: AuctionState): SeatKnowledge[] {
  const me = state.myPosition;
  const rel = getRelatives(me);
  const relOf = (s: BiddingPosition): SeatKnowledge["relationship"] =>
    s === rel.partner ? "partner" : s === rel.lho ? "lho" : "rho";
  const flat = callsBefore(state.completedRounds, state.currentRound, me);
  const know = new Map<BiddingPosition, SeatKnowledge>();
  for (const s of [rel.partner, rel.lho, rel.rho]) {
    know.set(s, {
      seat: s,
      relationship: relOf(s),
      hcpMin: 0,
      hcpMax: MAX_HCP,
      minLength: {},
      maxLength: {},
      balanced: false,
      calls: [],
    });
  }
  const narrow = (k: SeatKnowledge, min: number, max: number) => {
    if (min > k.hcpMax || max < k.hcpMin) return;
    k.hcpMin = Math.max(k.hcpMin, min);
    k.hcpMax = Math.min(k.hcpMax, max);
  };
  const promise = (k: SeatKnowledge, sym: SuitSym, n: number) => {
    k.minLength[sym] = Math.max(k.minLength[sym] ?? 0, n);
  };

  // Refine only calls whose meaning is established by the preceding auction.
  // In particular, a transfer, fourth suit or cue-bid need not show length.
  function refine(
    k: SeatKnowledge,
    call: string,
    before: AuctionCall[],
    opening: AuctionCall,
  ) {
    const { partner } = getRelatives(k.seat);
    const ownBids = before.filter(
      (e) => e.seat === k.seat && isRealBid(e.call),
    );
    const partnerBids = before.filter(
      (e) => e.seat === partner && isRealBid(e.call),
    );
    const first = ownBids[0]?.call;
    const response = partnerBids[0]?.call;
    const lastPartner = partnerBids.at(-1)?.call;
    const opener = opening.seat === k.seat;
    const responding = opening.seat === partner;
    const unopposed = before.every(
      (e) => e.seat === partner || e.seat === k.seat || e.call === "Pass",
    );
    if (!first) return;

    if (opening.call === "1NT" && unopposed) {
      if (opener && ownBids.length === 1 && response === "2NT") {
        if (call === "Pass") narrow(k, 15, 15);
        if (call === "3NT") narrow(k, 16, 17);
      }
      if (
        opener &&
        ownBids.length === 1 &&
        ((response === "2♦" && call === "3♥") ||
          (response === "2♥" && call === "3♠"))
      ) {
        narrow(k, 17, 17);
        promise(k, suitOf(call), 4);
      }
      if (opener && ownBids.length === 1 && response === "2♣") {
        if (call === "2♦" || call === "2♠") k.maxLength["♥"] = 3;
        if (call === "2♦") k.maxLength["♠"] = 3;
        if (call === "2♥" || call === "2♠") promise(k, suitOf(call), 4);
      }
      if (responding && ownBids.length === 1 && first === "2♣" && lastPartner) {
        if (call === "2NT") narrow(k, 8, 9);
        if (call === "3NT") narrow(k, 10, 15);
        if (
          /^2[♥♠]$/.test(lastPartner) &&
          /^[34][♥♠]$/.test(call) &&
          call[1] === lastPartner[1]
        ) {
          promise(k, suitOf(call), 4);
          if (call[0] === "3") narrow(k, 8, 9);
        }
      }
      if (
        responding &&
        ownBids.length === 1 &&
        (first === "2♦" || first === "2♥")
      ) {
        const major = first === "2♦" ? "♥" : "♠";
        if (lastPartner !== "2" + major) return;
        if (call === "Pass") narrow(k, 0, 7);
        if (call === "2NT" || call === "3" + major) narrow(k, 8, 9);
        if (call === "3NT" || call === "4" + major) narrow(k, 10, 15);
        if (call === "3" + major || call === "4" + major) promise(k, major, 6);
        if (call === "2NT" || call === "3NT") k.maxLength[major] = 5;
      }
      if (
        opener &&
        ownBids.length === 2 &&
        (response === "2♦" || response === "2♥") &&
        (lastPartner === "3NT" || lastPartner === "2NT") &&
        ownBids[1].call === (response === "2♦" ? "2♥" : "2♠")
      ) {
        const major = suitOf(ownBids[1].call);
        if (call === "Pass" || call === "3NT") k.maxLength[major] = 2;
        if (call === "3" + major || call === "4" + major) promise(k, major, 3);
      }
      return;
    }
    if (
      opener &&
      /^2[♦♥♠]$/.test(first) &&
      response === "2NT" &&
      ownBids.length === 1 &&
      unopposed &&
      /^3/.test(call)
    ) {
      if (call[1] === first[1]) narrow(k, 5, 8);
      else {
        narrow(k, 9, 11);
        if (isSuitBid(call)) k.feature = suitOf(call);
      }
      return;
    }
    if (!/^1[♣♦♥♠]$/.test(opening.call)) return;
    if (
      opener &&
      ownBids.length === 1 &&
      response &&
      (/^1[♣♦♥♠]$/.test(response) || response === "1NT") &&
      unopposed &&
      (call === "1NT" || call === "2NT")
    ) {
      k.balanced = true;
      if (call === "1NT") narrow(k, 12, 14);
      else narrow(k, 18, 19);
      if (call === "1NT" && /[♥♠]/.test(response))
        k.maxLength[suitOf(response)] = 3;
      return;
    }
    if (
      responding &&
      ownBids.length === 1 &&
      unopposed &&
      lastPartner === "1NT" &&
      isSuitBid(first)
    ) {
      if (call === "Pass") narrow(k, 0, 10);
      if (call === "2NT") narrow(k, 11, 12);
      if (call === "3NT") narrow(k, 13, 18);
    }
    if (!isSuitBid(call) || levelOf(call) > 3 || !isSuitBid(first)) return;
    const suit = suitOf(call);
    const firstSuit = suitOf(first);
    const opponents = before.filter(
      (e) => e.seat !== partner && e.seat !== k.seat && isSuitBid(e.call),
    );
    if (opponents.some((e) => suitOf(e.call) === suit)) return;
    const prior = before.findLast((e) => isRealBid(e.call))?.call;
    const jump = cheapestBidAbove(prior, suit) !== call;
    if (
      opener &&
      unopposed &&
      ownBids.length === 2 &&
      response &&
      /^1[♥♠]$/.test(response) &&
      isSuitBid(ownBids[1].call) &&
      lastPartner &&
      isSuitBid(lastPartner) &&
      new Set([firstSuit, response[1], ownBids[1].call[1], lastPartner[1]])
        .size === 4
    ) {
      // After fourth-suit forcing, show delayed three-card support or extra length.
      if (suit === response[1]) promise(k, suit, 3);
      if (suit === firstSuit) promise(k, suit, 6);
      return;
    }
    if (suit === firstSuit) {
      if (
        !k.minLength[suit] ||
        partnerBids.some((e) => isSuitBid(e.call) && suitOf(e.call) === suit)
      )
        return;
      if (opener && ownBids.length === 1 && response && unopposed) {
        const oneLevel = /^1[♣♦♥♠]$/.test(response);
        promise(k, suit, oneLevel || jump ? 6 : 5);
        if (oneLevel) {
          if (jump) narrow(k, 15, 18);
          else narrow(k, 0, 15);
        }
      } else if (
        responding &&
        unopposed &&
        ownBids.length === 1 &&
        lastPartner &&
        /^1[♣♦♥♠]$/.test(first)
      ) {
        promise(k, suit, lastPartner === "1NT" || jump ? 6 : 5);
        if (lastPartner === "1NT") narrow(k, jump ? 11 : 0, jump ? 12 : 10);
      } else if (
        !responding &&
        !opener &&
        (k.minLength[suit] ?? 0) >= 5 &&
        first[1] !== opening.call[1]
      ) {
        promise(k, suit, 6);
      }
      return;
    }
    if (lastPartner && isSuitBid(lastPartner) && suitOf(lastPartner) === suit) {
      if (
        opener &&
        ownBids.length === 1 &&
        response === lastPartner &&
        unopposed &&
        /[♥♠]/.test(lastPartner)
      ) {
        promise(k, suit, levelOf(lastPartner) === 1 ? 4 : 3);
        if (levelOf(lastPartner) === 1) narrow(k, 0, jump ? 18 : 15);
      } else if (
        responding &&
        unopposed &&
        partnerBids.length === 2 &&
        lastPartner[1] !== opening.call[1] &&
        levelOf(call) === 3
      ) {
        promise(k, suit, 4);
      }
      return;
    }
    if (
      opener &&
      ownBids.length === 1 &&
      response &&
      unopposed &&
      (/^1[♣♦♥♠]$/.test(response) ||
        response === "1NT" ||
        isTwoOverOne(first, response))
    ) {
      if (response[1] === first[1]) return;
      promise(k, suit, 4);
      const reverse =
        levelOf(call) === 2 && "♣♦♥♠".indexOf(suit) > "♣♦♥♠".indexOf(firstSuit);
      if (levelOf(call) > 1 && !jump && !isTwoOverOne(first, response))
        promise(k, firstSuit, 5);
      if (jump) narrow(k, 18, 21);
      else if (reverse) narrow(k, 17, 21);
    }
  }

  let openingIdx = -1;
  flat.forEach(({ seat, call }, i) => {
    const before = flat.slice(0, i);
    const lastReal = before.findLast((e) => isRealBid(e.call));
    const { partner } = getRelatives(seat);
    const seatActed = before.some((e) => e.seat === seat && e.call !== "Pass");
    const partnerFirst = before.find(
      (e) => e.seat === partner && isRealBid(e.call),
    )?.call;
    const opening = openingIdx >= 0 ? flat[openingIdx] : undefined;
    const k = know.get(seat);

    if (k) {
      k.calls.push({
        call,
        meaning: getBidMeaning(
          call,
          k.relationship,
          bidMeaningContext(before, seat),
        ),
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
        // 22+ balanced, or 22+ total points: an unbalanced hand can have as
        // few as ~18 HCP (a rare 9-card-suit hand even fewer).
        narrow(k, 18, MAX_HCP);
      } else if (/^1[♣♦]$/.test(call)) {
        // 12-21 total points; the Rule of 20 opens shapely hands from 10 HCP.
        narrow(k, 10, 21);
        promise(k, suitOf(call), 3);
      } else if (/^1[♥♠]$/.test(call)) {
        narrow(k, 10, 21);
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
    if (!k) return;
    if (seatActed) {
      refine(k, call, before, opening);
      return;
    }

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
        // Raises are counted in SUPPORT points (HCP + shortness), so only
        // the HCP ceiling is certain: a simple raise is 6-9 support points
        // even in competition; a jump raise is a limit raise (10-12) only
        // when uncontested (preemptive after interference).
        if (levelOf(call) === 2) narrow(k, 0, 9);
        else if (levelOf(call) === 3 && !contested) narrow(k, 0, 12);
        promise(k, sym, major ? 3 : 4);
        return;
      }
      if (sym !== openSym && !contested) {
        const cheapest = cheapestBidAbove(lastReal?.call, sym) ?? "";
        if (major && levelOf(call) - levelOf(cheapest) >= 2) {
          // Splinter: a DOUBLE jump raises partner's major and shows a
          // singleton or void in the bid suit.
          promise(k, openSym, 4);
          k.maxLength[sym] = 1;
        } else if (call !== cheapest) {
          narrow(k, 17, MAX_HCP); // jump shift
          promise(k, sym, 5);
        } else if (levelOf(call) === 1) {
          narrow(k, 6, MAX_HCP);
          promise(k, sym, 4);
        } else {
          narrow(k, 10, MAX_HCP);
          promise(k, sym, sym === "♥" && openSym === "♠" ? 5 : 4);
        }
      }
      return;
    }

    // ── First action after the OPPONENTS opened ───────────────────────────
    if (
      !partnerOpened &&
      partnerFirst &&
      isSuitBid(partnerFirst) &&
      isSuitBid(opening.call) &&
      partnerFirst[1] !== opening.call[1] &&
      isSuitBid(call) &&
      call[1] === partnerFirst[1]
    ) {
      promise(k, suitOf(call), 3);
    }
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
        narrow(k, 15, MAX_HCP);
        return;
      }
      if (call === "Double" && oppSuit && levelOf(lastReal!.call) <= 3) {
        narrow(k, balancing ? 9 : 12, MAX_HCP);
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
      const cheapest = cheapestBidAbove(lastReal?.call, sym) ?? "";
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

/** Format one seat's knowledge as a compact line, e.g. "10–21 HCP · 5+♥". */
export function describeKnowledge(k: SeatKnowledge): string {
  const parts: string[] = [];
  if (hcpNarrowed(k)) {
    parts.push(
      k.hcpMin === k.hcpMax
        ? `${k.hcpMin} HCP`
        : k.hcpMax >= MAX_HCP
          ? `${k.hcpMin}+ HCP`
          : k.hcpMin === 0
            ? `0–${k.hcpMax} HCP`
            : `${k.hcpMin}–${k.hcpMax} HCP`,
    );
  }
  if (k.balanced) parts.push("balanced");
  if (k.feature) parts.push(`A/K in ${k.feature}`);
  for (const s of SUITS) {
    if (k.minLength[s] && k.minLength[s] === k.maxLength[s]) {
      parts.push(`${k.minLength[s]}${s}`);
      continue;
    }
    if (k.minLength[s]) parts.push(`${k.minLength[s]}+${s}`);
    if (k.maxLength[s] !== undefined) parts.push(`≤${k.maxLength[s]}${s}`);
  }
  return parts.length ? parts.join(" · ") : "nothing definite yet";
}

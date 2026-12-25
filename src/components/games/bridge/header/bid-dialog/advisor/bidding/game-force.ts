/**
 * Has our side created a GAME FORCE? Several SAYC calls promise that the
 * partnership will not stop below game; once one is made, neither partner
 * may pass a bid below game. Detected from the public auction only.
 */
import { SUIT_RANK } from "./hand-evaluation";
import { BID_ORDER, isJumpOver, isRealBid, isTwoOverOne } from "./bid-order";
import { getRelatives } from "./positions";
import type { BiddingPosition } from "./types";

interface Call {
  seat: BiddingPosition;
  call: string;
}

const isSuit = (b: string) => /^[1-7][♣♦♥♠]$/.test(b);
const belowThreeNT = (b: string) =>
  BID_ORDER.indexOf(b) < BID_ORDER.indexOf("3NT");

/**
 * The call that made the auction game-forcing for `me`'s side, or undefined.
 * Covers: a strong 2♣ (not after 2♣–2♦–2NT or a second negative), Jacoby 2NT, a direct
 * 2NT over 1♣/1♦, a responder's jump shift, an opener's jump-shift rebid,
 * fourth-suit forcing, opener's cue-bid after a negative double, and
 * responder's new suit at the 3-level after opener's rebid.
 */
export function gameForcingCall(
  flat: readonly Call[],
  me: BiddingPosition,
): string | undefined {
  const { partner } = getRelatives(me);
  const ours = (s: BiddingPosition) => s === me || s === partner;
  const openIdx = flat.findIndex((e) => isRealBid(e.call));
  if (openIdx < 0) return undefined;
  if (!ours(flat[openIdx].seat)) return defendersGameForce(flat, ours, openIdx);
  const opener = flat[openIdx].seat;
  const opening = flat[openIdx].call;
  const responder = opener === me ? partner : me;
  const realBy = (seat: BiddingPosition) =>
    flat.filter((e) => e.seat === seat && isRealBid(e.call)).map((e) => e.call);
  // A passed hand cannot create a game force with its response.
  const responderPassedFirst =
    flat.find((e) => e.seat === responder)?.call === "Pass";
  const oppBidBefore = (idx: number) =>
    flat.slice(0, idx).some((e) => !ours(e.seat) && e.call !== "Pass");

  // Strong 2♣ forces to game (SAYC), except after the 2♦ waiting response:
  // the 2♣–2♦–2NT rebid (22-24, systems on), or responder's second negative
  // (3♣ over opener's 2♥/2♠ rebid). A positive response keeps the force.
  if (opening === "2♣") {
    const [, openerRebid] = realBy(opener);
    const [firstResponse, secondResponse] = realBy(responder);
    if (firstResponse === "2♦") {
      if (openerRebid?.endsWith("NT")) return undefined;
      if (secondResponse === "3♣" && /^2[♥♠]$/.test(openerRebid ?? ""))
        return undefined;
    }
    return "2♣ opening";
  }

  const responderFirst = realBy(responder)[0];
  for (let i = openIdx + 1; i < flat.length; i++) {
    const { seat, call } = flat[i];
    if (!ours(seat) || !isRealBid(call)) continue;
    const priorReal = flat.slice(0, i).map((e) => e.call);
    const mine = realBy(seat);
    const nth = mine.indexOf(call); // 0 = first real bid by this seat
    const contested = oppBidBefore(i);

    if (
      seat === responder &&
      nth === 0 &&
      !contested &&
      !responderPassedFirst
    ) {
      // Jacoby 2NT / direct game-forcing 2NT over a minor
      if (call === "2NT" && /^1[♣♦♥♠]$/.test(opening)) return `${opening}–2NT`;
      // responder's jump shift
      if (
        isSuit(call) &&
        /^1[♣♦♥♠]$/.test(opening) &&
        call.slice(1) !== opening.slice(1) &&
        belowThreeNT(call) &&
        isJumpOver(call, priorReal)
      )
        return `jump shift ${call}`;
    }

    if (seat === opener && nth === 1 && isSuit(call) && belowThreeNT(call)) {
      const partnerCalls = flat.slice(0, i).filter((e) => e.seat === responder);
      const lastPartner = partnerCalls.at(-1)?.call;
      // opener's cue-bid of the overcall after a negative double
      const overcall = flat
        .slice(openIdx + 1, i)
        .find((e) => !ours(e.seat) && isSuit(e.call))?.call;
      if (
        lastPartner === "Double" &&
        overcall &&
        call.slice(1) === overcall.slice(1)
      )
        return `cue-bid ${call} after a negative double`;
      // (after partner's negative double, opener's jumps are only
      // invitational — none of the rules below apply)
      if (lastPartner === "Double") continue;
      // opener's NEW suit at the 3-level after a 2-over-1 (a high reverse)
      const twoOverOne =
        !contested &&
        !flat.slice(openIdx + 1, i).some((e) => e.call === "Double") &&
        !!lastPartner &&
        partnerCalls.length === 1 &&
        isTwoOverOne(opening, lastPartner);
      if (
        twoOverOne &&
        call[0] === "3" &&
        call.slice(1) !== opening.slice(1) &&
        call.slice(1) !== lastPartner.slice(1)
      )
        return `new suit ${call} after a 2-over-1`;
      // opener's JUMP rebid of their own suit after a 2-over-1 (10+ and
      // 16+ make game)
      if (
        twoOverOne &&
        call.slice(1) === opening.slice(1) &&
        isJumpOver(call, priorReal)
      )
        return `jump rebid ${call} after a 2-over-1`;
      // opener's jump-shift rebid into a new suit
      const shown = new Set([
        opening.slice(1),
        ...partnerCalls
          .filter((e) => isSuit(e.call))
          .map((e) => e.call.slice(1)),
      ]);
      if (!shown.has(call.slice(1)) && isJumpOver(call, priorReal))
        return `jump-shift rebid ${call}`;
    }

    // A responder who initially passed can cue the overcall in answer
    // to opener's reopening double. This is responder's first real bid.
    if (
      seat === responder &&
      nth === 0 &&
      isSuit(call) &&
      belowThreeNT(call) &&
      flat[i - 2]?.call === "Double" &&
      flat[i - 2].seat === opener &&
      // The opponents may have cue-bid our opening suit (Michaels).
      call[1] !== opening[1] &&
      flat
        .slice(openIdx + 1, i - 2)
        .some((e) => !ours(e.seat) && isSuit(e.call) && e.call[1] === call[1])
    ) {
      return `cue-bid ${call} after opener's reopening double`;
    }

    if (seat === responder && nth >= 1 && isSuit(call) && belowThreeNT(call)) {
      const ourSuits = new Set(
        flat
          .slice(0, i)
          .filter((e) => ours(e.seat) && isSuit(e.call))
          .map((e) => e.call.slice(1)),
      );
      const openerRebidBefore =
        flat.slice(0, i).filter((e) => e.seat === opener && isRealBid(e.call))
          .length >= 2;
      // responder's cue-bid of the opponents' suit at a later turn
      if (
        flat
          .slice(0, i)
          .some((o) => !ours(o.seat) && isSuit(o.call) && o.call[1] === call[1])
      )
        return `responder's cue-bid ${call}`;
      // fourth-suit forcing (uncontested)
      if (!contested && ourSuits.size === 3 && !ourSuits.has(call.slice(1)))
        return `fourth suit ${call}`;
      // a JUMP by a 2-over-1 responder (e.g. a jump preference)
      const firstResp = responderFirst;
      if (
        isTwoOverOne(opening, firstResp) &&
        !contested &&
        isJumpOver(call, priorReal)
      )
        return `jump ${call} after a 2-over-1`;
      // responder's REVERSE: a new suit at the 2-level ranking above
      // responder's own (natural) first suit, after opener's rebid — not
      // after a notrump opening, where 2♣ is Stayman
      const myFirstSuitBid = responderFirst;
      if (
        !contested &&
        /^1[♣♦♥♠]$/.test(opening) &&
        openerRebidBefore &&
        call[0] === "2" &&
        !ourSuits.has(call.slice(1)) &&
        !!myFirstSuitBid &&
        isSuit(myFirstSuitBid) &&
        (SUIT_RANK[call[1]] ?? 0) > (SUIT_RANK[myFirstSuitBid[1]] ?? 0)
      )
        return `responder's reverse ${call}`;
      // a NEW suit at the 3-level after opener's rebid, or in competition
      // (not 1NT–2♠–3♣–3♦: the minor transfer's sign-off in diamonds)
      if (
        !(opening === "1NT" && responderFirst === "2♠") &&
        call[0] === "3" &&
        !ourSuits.has(call.slice(1)) &&
        (openerRebidBefore || contested)
      )
        return `new suit ${call} at the 3-level`;
    }
  }
  return undefined;
}

/**
 * Defenders: after a takeout double, the other partner's cue-bid of a suit
 * the opponents bid is game-forcing.
 */
function defendersGameForce(
  flat: readonly Call[],
  ours: (s: BiddingPosition) => boolean,
  openIdx: number,
): string | undefined {
  const doubleIdx = flat.findIndex(
    (e, i) => i > openIdx && ours(e.seat) && e.call === "Double",
  );
  if (doubleIdx < 0) return undefined;
  const doubler = flat[doubleIdx].seat;
  // Stayman and Jacoby transfers do not establish an opponent's natural suit.
  const artificial =
    flat[openIdx].call === "1NT" &&
    flat[openIdx + 1]?.call === "Pass" &&
    /^2[♣♦♥]$/.test(flat[openIdx + 2]?.call)
      ? openIdx + 2
      : -1;
  const cue = flat.find(
    (e, i) =>
      i > doubleIdx &&
      ours(e.seat) &&
      e.seat !== doubler &&
      isSuit(e.call) &&
      flat
        .slice(0, i)
        .some(
          (o, j) =>
            j !== artificial &&
            !ours(o.seat) &&
            isSuit(o.call) &&
            o.call[1] === e.call[1],
        ),
  );
  if (cue) return `cue-bid ${cue.call} after partner's double`;
  // the doubler's own later cue-bid of their suit is game-forcing too
  const doublerCue = flat.find(
    (e, i) =>
      i > doubleIdx &&
      e.seat === doubler &&
      isSuit(e.call) &&
      flat
        .slice(0, i)
        .some(
          (o, j) =>
            j !== artificial &&
            !ours(o.seat) &&
            isSuit(o.call) &&
            o.call[1] === e.call[1],
        ),
  );
  return doublerCue ? `the doubler's cue-bid ${doublerCue.call}` : undefined;
}

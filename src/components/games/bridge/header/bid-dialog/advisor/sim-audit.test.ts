/**
 * SAYC simulation regression — deals seeded hands and auto-plays full auctions
 * through deriveSituation → getRecommendation (same entry points as the Bid
 * Advisor UI). Optional SIM_OUT writes human-readable transcripts.
 */
import { describe, expect, it } from "vitest";
import {
  deriveSituation,
  getFinalContractInfo,
} from "./bidding/derive-situation";
import { getBidMeaning } from "./bidding/bid-meaning";
import { bidMeaningContext } from "./bidding/auction-knowledge";
import { gameForcingCall } from "./bidding/game-force";
import { getRecommendation } from "./bidding/router";
import type {
  AuctionState,
  BidRound,
  BiddingPosition,
  Hand,
  Vulnerability,
} from "./bidding/types";

// ─── Deck / deal ─────────────────────────────────────────────────────────────
type Card = { s: "S" | "H" | "D" | "C"; r: string };
const SUITS = ["S", "H", "D", "C"] as const;
const RANKS = "AKQJT98765432".split("");
const HCP_MAP: Record<string, number> = { A: 4, K: 3, Q: 2, J: 1 };

function mulberry32(a: number) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface DealtHand {
  cards: Record<"S" | "H" | "D" | "C", string[]>;
  hcp: number;
  aces: number;
  kings: number;
}

function dealHands(seed: number): DealtHand[] {
  const rand = mulberry32(seed);
  const deck: Card[] = [];
  for (const s of SUITS) for (const r of RANKS) deck.push({ s, r });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const players: Card[][] = [[], [], [], []];
  deck.forEach((card, i) => players[i % 4].push(card));
  return players.map((cs) => {
    const bySuit: DealtHand["cards"] = { S: [], H: [], D: [], C: [] };
    for (const c of cs) bySuit[c.s].push(c.r);
    for (const s of SUITS)
      bySuit[s].sort((a, b) => RANKS.indexOf(a) - RANKS.indexOf(b));
    return {
      cards: bySuit,
      hcp: cs.reduce((sum, c) => sum + (HCP_MAP[c.r] ?? 0), 0),
      aces: cs.filter((c) => c.r === "A").length,
      kings: cs.filter((c) => c.r === "K").length,
    };
  });
}

function hasStopper(cards: string[]): boolean {
  if (cards.includes("A")) return true;
  if (cards.includes("K") && cards.length >= 2) return true;
  if (cards.includes("Q") && cards.length >= 3) return true;
  if (cards.includes("J") && cards.length >= 4) return true;
  return false;
}

function goodSuit(cards: string[]): boolean {
  const top3 = ["A", "K", "Q"].filter((r) => cards.includes(r)).length;
  const top5 = ["A", "K", "Q", "J", "T"].filter((r) =>
    cards.includes(r),
  ).length;
  return top3 >= 2 || top5 >= 3;
}

const SYM_TO_SUIT: Record<string, "S" | "H" | "D" | "C"> = {
  "♠": "S",
  "♥": "H",
  "♦": "D",
  "♣": "C",
};

function handStr(h: DealtHand): string {
  return (["S", "H", "D", "C"] as const)
    .map((s) => `${s}:${h.cards[s].join("") || "—"}`)
    .join(" ");
}

// ─── Auction runner ──────────────────────────────────────────────────────────
const BID_ORDER_SIM = [
  "1♣",
  "1♦",
  "1♥",
  "1♠",
  "1NT",
  "2♣",
  "2♦",
  "2♥",
  "2♠",
  "2NT",
  "3♣",
  "3♦",
  "3♥",
  "3♠",
  "3NT",
  "4♣",
  "4♦",
  "4♥",
  "4♠",
  "4NT",
  "5♣",
  "5♦",
  "5♥",
  "5♠",
  "5NT",
  "6♣",
  "6♦",
  "6♥",
  "6♠",
  "6NT",
  "7♣",
  "7♦",
  "7♥",
  "7♠",
  "7NT",
];
const isReal = (b: string | undefined): b is string =>
  !!b && b !== "Pass" && b !== "Double" && b !== "Redouble";

type AuctionCall = { seat: BiddingPosition; call: string };

const samePartnership = (a: BiddingPosition, b: BiddingPosition): boolean =>
  a % 2 === b % 2;

/** True when a Double recommendation would be illegal for `seat`. */
function isIllegalDoubleRecommendation(
  seat: BiddingPosition,
  auction: AuctionCall[],
): boolean {
  const lastNonPass = [...auction].reverse().find((e) => e.call !== "Pass");
  return (
    !lastNonPass ||
    lastNonPass.call === "Double" ||
    lastNonPass.call === "Redouble" ||
    samePartnership(seat, lastNonPass.seat)
  );
}

interface DealResult {
  transcript: string;
  problems: string[];
  /** Machine-readable deal for the saycbridge oracle (SIM_JSON). */
  record: DealRecord;
}

/** One simulated deal in saycbridge notation (dealer North = P1). */
interface DealRecord {
  seed: number;
  vul: "None" | "N-S" | "E-W" | "Both";
  /** C.D.H.S card strings for P1-P4 */
  hands: string[];
  calls: { seat: BiddingPosition; call: string; category: string }[];
}

/** "1♣" → "1C", "1NT" → "1N", Pass → "P", Double → "X", Redouble → "XX". */
const toSaycCall = (call: string): string =>
  call === "Pass"
    ? "P"
    : call === "Double"
      ? "X"
      : call === "Redouble"
        ? "XX"
        : call
            .replace("NT", "N")
            .replace("♣", "C")
            .replace("♦", "D")
            .replace("♥", "H")
            .replace("♠", "S");

// ─── Round-trip checks: does partner read each call the way it was meant? ──
const isGameOrMoreSim = (b: string) =>
  /^[67]/.test(b) ||
  b[0] === "5" ||
  (b[0] === "4" && (/[♥♠]$/.test(b) || b.endsWith("NT"))) ||
  b === "3NT";
const FORCING_RE = /\bforcing\b|\bforces\b|game force/i;
// ("responding to your forcing bid" describes partner's call, not this one)
const NOT_FORCING_RE =
  /not forcing|non-?forcing|not a force|releas|no longer forcing|not .{0,12}forcing|your forcing|your force/i;
// A call below game is forcing when its own label or message says so
// ("a game-forcing auction is possible" is not a promise).
// (Only the label's parenthetical counts: "Answer Opener's Forcing New
// Suit" describes partner's call, not this one.)
const isForcingRec = (cat: string, tells: string, call: string) =>
  isReal(call) &&
  !isGameOrMoreSim(call) &&
  [cat.match(/\(([^)]*)\)/)?.[1] ?? "", tells].some(
    (t) =>
      FORCING_RE.test(t) && !NOT_FORCING_RE.test(t) && !/possible/i.test(t),
  );
const EXPLICIT_NOT_FORCING_RE = /not forcing|non-?forcing|not a force/i;
const TO_PLAY_RE =
  /\bto play\b|sign.?off|please pass|not forcing|non-?forcing/i;

interface SimRec {
  seat: BiddingPosition;
  call: string;
  category: string;
  forcing: boolean;
}

/** Round-trip problems for the call just made (strict mode only). */
function roundTripProblems(
  recs: readonly SimRec[],
  current: SimRec,
  tooltip: string,
  tells: string,
): string[] {
  const out: string[] = [];
  const n = recs.length;
  // Partner's forcing call, RHO passed, and I passed it.
  const partnerRec = recs[n - 2];
  const rhoRec = recs[n - 1];
  if (
    current.call === "Pass" &&
    partnerRec?.forcing &&
    partnerRec.call !== "Double" &&
    rhoRec?.call === "Pass"
  ) {
    out.push(
      `ROUND-TRIP forcing passed: P${partnerRec.seat} ${partnerRec.call} «${partnerRec.category}» → P${current.seat} Pass «${current.category}»`,
    );
  }
  // The tooltip partner sees contradicts the maker's own meaning.
  if (isReal(current.call)) {
    // point ranges that do not overlap ("10-12" vs "6-9")
    const range = (t: string) => {
      // a POINT range ("10-12 pts", "18-19 HCP"), not a shape like "5-5"
      const m = t.match(
        /\b(\d{1,2})\s*[-–]\s*(\d{1,2})\+?\s*(?:HCP|pts|points|total|support|TP)/i,
      );
      return m ? [Number(m[1]), Number(m[2])] : undefined;
    };
    const a = range(tells);
    const b = range(tooltip);
    if (a && b && a[0] <= a[1] && b[0] <= b[1] && (a[1] < b[0] || b[1] < a[0]))
      out.push(
        `ROUND-TRIP ranges disagree for P${current.seat} ${current.call} «${current.category}»: tells ${a.join("-")} vs tooltip ${b.join("-")}`,
      );
    // ("Not forcing" also matches FORCING_RE, so check the negation first)
    if (
      current.forcing &&
      TO_PLAY_RE.test(tooltip) &&
      (!FORCING_RE.test(tooltip) || EXPLICIT_NOT_FORCING_RE.test(tooltip))
    )
      out.push(
        `ROUND-TRIP tooltip says to-play for forcing P${current.seat} ${current.call} «${current.category}»: ${tooltip.slice(0, 90)}`,
      );
    if (
      /sign.?off|to play|please pass/i.test(`${current.category} ${tells}`) &&
      FORCING_RE.test(tooltip) &&
      !NOT_FORCING_RE.test(tooltip) &&
      // a sign-off tooltip may mention the EARLIER force it ends
      !/minimum|sign.?off|to play|no more|jump to game|accepting/i.test(tooltip)
    )
      out.push(
        `ROUND-TRIP tooltip says forcing for sign-off P${current.seat} ${current.call} «${current.category}»: ${tooltip.slice(0, 90)}`,
      );
  }
  return out;
}
const STRICT = process.env.SIM_STRICT === "1";

function runDeal(
  seed: number,
  nsVul: boolean,
  ewVul: boolean,
  strict = STRICT,
): DealResult {
  const hands = dealHands(seed);
  const lines: string[] = [];
  const problems: string[] = [];
  lines.push(
    `=== SEED ${seed}  (NS ${nsVul ? "VUL" : "nv"} / EW ${ewVul ? "VUL" : "nv"}) ===`,
  );
  hands.forEach((h, i) =>
    lines.push(
      `P${i + 1}: ${handStr(h)}  | ${h.hcp} HCP, ${h.aces}A ${h.kings}K`,
    ),
  );
  lines.push("");

  const completedRounds: BidRound[] = [];
  let currentRound: BidRound = {};
  const flatCalls: AuctionCall[] = [];
  const categories: string[] = [];
  const simRecs: SimRec[] = [];
  let done = false;

  for (let round = 0; round < 8 && !done; round++) {
    for (let p = 1 as BiddingPosition; p <= 4; p = (p + 1) as BiddingPosition) {
      const seat = p;
      const dealt = hands[seat - 1];
      const weV = seat === 1 || seat === 3 ? nsVul : ewVul;
      const theyV = seat === 1 || seat === 3 ? ewVul : nsVul;
      const vul: Vulnerability =
        weV && theyV ? "both" : weV ? "we-only" : theyV ? "they-only" : "none";

      const state: AuctionState = {
        myPosition: seat,
        completedRounds,
        currentRound: { ...currentRound },
      };
      const ctx = deriveSituation(state, vul);

      const lhoIsNT = ctx.lhoBid?.endsWith("NT") ?? false;
      const rhoIsNT = ctx.rhoBid?.endsWith("NT") ?? false;
      const isConv2C = (b: string) => b === "2♣" && (lhoIsNT || rhoIsNT);
      const oppSuitBid =
        (ctx.rhoBid?.match(/[♠♥♦♣]/) && !isConv2C(ctx.rhoBid)
          ? ctx.rhoBid
          : null) ??
        (ctx.lhoBid?.match(/[♠♥♦♣]/) && !isConv2C(ctx.lhoBid)
          ? ctx.lhoBid
          : null);
      const oppSuitSym = oppSuitBid?.match(/[♠♥♦♣]/)?.[0];
      const stopper = oppSuitSym
        ? hasStopper(dealt.cards[SYM_TO_SUIT[oppSuitSym]])
        : undefined;

      const longest = (["S", "H", "D", "C"] as const).reduce((a, b) =>
        dealt.cards[b].length > dealt.cards[a].length ? b : a,
      );
      const hand: Hand = {
        hcp: dealt.hcp,
        spades: dealt.cards.S.length,
        hearts: dealt.cards.H.length,
        diamonds: dealt.cards.D.length,
        clubs: dealt.cards.C.length,
        aces: dealt.aces,
        kings: dealt.kings,
        hasStopperInOpponentSuit: stopper,
        goodSuitQuality: goodSuit(dealt.cards[longest]),
        ...(ctx.agreedSuit &&
          SYM_TO_SUIT[ctx.agreedSuit.slice(-1)] && {
            topTrumpHonors:
              ["A", "K", "Q"].filter((r) =>
                dealt.cards[SYM_TO_SUIT[ctx.agreedSuit!.slice(-1)]].includes(r),
              ).length >= 2,
          }),
      };

      const rec = getRecommendation(hand, ctx);
      const call = rec.bid;

      const lastReal = [...flatCalls]
        .reverse()
        .map((e) => e.call)
        .find(isReal);
      if (isReal(call) && lastReal) {
        if (BID_ORDER_SIM.indexOf(call) <= BID_ORDER_SIM.indexOf(lastReal)) {
          problems.push(
            `P${seat} recommended ILLEGAL ${call} (floor ${lastReal})`,
          );
        }
      }
      if (call === "Double" && isIllegalDoubleRecommendation(seat, flatCalls)) {
        problems.push(`P${seat} recommended ILLEGAL Double`);
      }
      if (
        rec.category.includes("Auction Past Recommended Bid") ||
        rec.category.includes("Intended Bid No Longer Available")
      ) {
        problems.push(
          `P${seat}: safety-net fallback fired (handler produced an unavailable bid)`,
        );
      }

      if (strict) {
        // A pass that claims the contract is already game must be right.
        const liveBid = [...flatCalls].reverse().find((e) => isReal(e.call));
        if (
          call === "Pass" &&
          liveBid &&
          !isGameOrMoreSim(liveBid.call) &&
          /accept partner's game|game level|game reached|already at game|at or above game/i.test(
            rec.category,
          )
        )
          problems.push(
            `ROUND-TRIP pass claims game below game: P${seat} over ${liveBid.call} «${rec.category}»`,
          );
        const current: SimRec = {
          seat,
          call,
          category: rec.category,
          forcing:
            flatCalls.some((e) => isReal(e.call)) &&
            isForcingRec(rec.category, rec.whatYourBidTellsPartner, call),
        };
        const tooltip = isReal(call)
          ? getBidMeaning(call, "partner", bidMeaningContext(flatCalls, seat))
          : "";
        problems.push(
          ...roundTripProblems(
            simRecs,
            current,
            tooltip,
            rec.whatYourBidTellsPartner,
          ),
        );
        simRecs.push(current);
      }

      lines.push(
        `[R${round + 1}] P${seat} (${ctx.situation}${stopper !== undefined ? `, stopper:${stopper}` : ""}) → ${call}  «${rec.category}»  (${rec.confidence})`,
      );
      lines.push(`      why: ${rec.reasoning}`);
      lines.push(`      tells: ${rec.whatYourBidTellsPartner}`);
      if (rec.note) lines.push(`      note: ${rec.note}`);

      currentRound[seat] = call;
      flatCalls.push({ seat, call });
      categories.push(rec.category);

      const trailing = (() => {
        let n = 0;
        for (let i = flatCalls.length - 1; i >= 0; i--) {
          if (flatCalls[i].call === "Pass") n++;
          else break;
        }
        return n;
      })();
      const anyAction = flatCalls.some((e) => e.call !== "Pass");
      if (
        (anyAction && trailing >= 3 && flatCalls.length > 3) ||
        trailing >= 4
      ) {
        done = true;
        break;
      }
    }
    completedRounds.push(currentRound);
    currentRound = {};
  }

  if (!done) problems.push("AUCTION DID NOT TERMINATE within 8 rounds");

  // A side that created a game force must not stop in a partscore.
  if (strict && done) {
    const lastBid = [...flatCalls].reverse().find((e) => isReal(e.call));
    const doubled = flatCalls
      .slice(flatCalls.indexOf(lastBid!) + 1)
      .some((e) => e.call === "Double" || e.call === "Redouble");
    const gf = lastBid && gameForcingCall(flatCalls, lastBid.seat);
    if (lastBid && gf && !doubled && !isGameOrMoreSim(lastBid.call))
      problems.push(
        `ROUND-TRIP game force stopped in a partscore: ${lastBid.call} by P${lastBid.seat} after ${gf}`,
      );
  }

  const { isComplete, finalContract, doubling } = getFinalContractInfo(
    completedRounds,
    currentRound,
    1,
  );
  lines.push("");
  lines.push(
    `AUCTION: ${flatCalls.map((e) => e.call).join(" – ")}   FINAL: ${isComplete ? `${finalContract ?? "passed out"}${doubling ? ` (${doubling})` : ""}` : "(incomplete)"}`,
  );

  lines.push("");
  lines.push("── Tooltips (getBidMeaning) ──");
  flatCalls.forEach((entry, idx) => {
    if (entry.call === "Pass") return;
    // the same context the UI's tooltips use
    const meaningCtx = bidMeaningContext(flatCalls.slice(0, idx), entry.seat);
    const asPartner = getBidMeaning(entry.call, "partner", meaningCtx);
    const asOpp = getBidMeaning(entry.call, "rho", meaningCtx);
    lines.push(`#${idx + 1} P${entry.seat} ${entry.call}`);
    lines.push(`   partner-view: ${asPartner}`);
    lines.push(`   opp-view:     ${asOpp}`);
  });

  lines.push("");
  if (problems.length) {
    lines.push("!!! AUTO-FLAGGED PROBLEMS:");
    for (const p of problems) lines.push(`  - ${p}`);
  } else {
    lines.push("(no auto-flagged problems)");
  }
  lines.push("");
  const record: DealRecord = {
    seed,
    vul: nsVul && ewVul ? "Both" : nsVul ? "N-S" : ewVul ? "E-W" : "None",
    hands: hands.map((h) =>
      (["C", "D", "H", "S"] as const).map((s) => h.cards[s].join("")).join("."),
    ),
    calls: flatCalls.map((e, i) => ({
      seat: e.seat,
      call: toSaycCall(e.call),
      category: categories[i],
    })),
  };
  return { transcript: lines.join("\n"), problems, record };
}

// ─── Runner ──────────────────────────────────────────────────────────────────
const DEFAULT_SEEDS = [43, 44, 45];
const parseSeeds = (raw: string | undefined): number[] => {
  const parsed = (raw ?? DEFAULT_SEEDS.join(","))
    .split(",")
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n));
  return parsed.length > 0 ? parsed : DEFAULT_SEEDS;
};
const SEEDS = parseSeeds(process.env.SIM_SEEDS);
const OUT = process.env.SIM_OUT;
const JSON_OUT = process.env.SIM_JSON;

describe("bidding | SAYC seeded auction simulation", () => {
  it("flags doubles of a partner's bid as illegal", () => {
    expect(
      isIllegalDoubleRecommendation(3, [
        { seat: 1, call: "1♣" },
        { seat: 2, call: "Pass" },
      ]),
    ).toBe(true);
  });

  it("allows doubles of an opponent's bid", () => {
    expect(isIllegalDoubleRecommendation(2, [{ seat: 1, call: "1♣" }])).toBe(
      false,
    );
  });

  it("flags an opening Double with no prior bid", () => {
    expect(isIllegalDoubleRecommendation(1, [])).toBe(true);
  });

  it("flags doubles after Double or Redouble", () => {
    expect(
      isIllegalDoubleRecommendation(4, [
        { seat: 1, call: "1♣" },
        { seat: 2, call: "Double" },
      ]),
    ).toBe(true);
    expect(
      isIllegalDoubleRecommendation(1, [
        { seat: 2, call: "1♣" },
        { seat: 3, call: "Double" },
        { seat: 4, call: "Redouble" },
      ]),
    ).toBe(true);
  });

  it("partner reads every call as meant across 5,000 seeded deals", () => {
    // Round-trip checks: no forcing call below game is passed, no game force
    // stops in a partscore, and no tooltip contradicts its call.
    const vul: [boolean, boolean][] = [
      [false, false],
      [true, false],
      [false, true],
      [true, true],
    ];
    const problems = Array.from({ length: 5000 }, (_, i) =>
      runDeal(i + 1, ...vul[i % 4], true),
    ).flatMap((r, i) => r.problems.map((p) => `seed ${i + 1}: ${p}`));
    expect(problems).toEqual([]);
  });

  it("plays full auctions for each seed with no auto-flagged problems", async () => {
    const vulCycle: [boolean, boolean][] = [
      [false, false],
      [true, false],
      [false, true],
      [true, true],
    ];
    const results = SEEDS.map((seed, i) => runDeal(seed, ...vulCycle[i % 4]));
    const transcript = results.map((r) => r.transcript).join("\n\n");
    const problems = results.flatMap((r) => r.problems);

    if (OUT || JSON_OUT) {
      const { writeFileSync } = await import("node:fs");
      if (OUT) writeFileSync(OUT, transcript);
      if (JSON_OUT)
        writeFileSync(JSON_OUT, JSON.stringify(results.map((r) => r.record)));
    }
    expect(problems).toEqual([]);
  });
});

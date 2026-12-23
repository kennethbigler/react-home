import { describe, expect, it } from "vitest";
import { gameForcingCall } from "./game-force";
import type { BiddingPosition } from "./types";

/** Space-separated auction, dealer = seat 1; `me` asks about my side. */
const gf = (auction: string, me: BiddingPosition) =>
  gameForcingCall(
    auction.split(" ").map((call, i) => ({
      seat: ((i % 4) + 1) as BiddingPosition,
      call: call === "P" ? "Pass" : call === "X" ? "Double" : call,
    })),
    me,
  );

describe("bidding | game force detection", () => {
  it("2♣ forces to game, except 2♣–2♦–2NT and after a second negative", () => {
    expect(gf("2♣ P 2♦ P 2♠ P", 3)).toBeDefined();
    expect(gf("2♣ P 2♦ P 2NT P", 3)).toBeUndefined();
    expect(gf("2♣ P 2♦ P 2♠ P 3♣ P", 1)).toBeUndefined();
    // after a positive response the force stays
    expect(gf("2♣ P 2♥ P 2NT P", 3)).toBeDefined();
    expect(gf("2♣ P 2♥ P 2♠ P 3♣ P", 1)).toBeDefined();
  });

  it("no responder's reverse after Stayman", () => {
    expect(gf("1NT P 2♣ P 2♦ P 2♥ P", 1)).toBeUndefined();
    expect(gf("1NT P 2♣ P 2♥ P 2♠ P", 1)).toBeUndefined();
  });

  it("Jacoby 2NT and a direct 2NT over a minor", () => {
    expect(gf("1♥ P 2NT P", 1)).toBeDefined();
    expect(gf("1♦ P 2NT P", 1)).toBeDefined();
    // Jordan 2NT after a double is only a limit raise
    expect(gf("1♥ X 2NT P", 1)).toBeUndefined();
  });

  it("jump shifts, but not by a passed hand", () => {
    expect(gf("1♦ P 2♥ P", 1)).toBeDefined();
    expect(gf("P P 1♦ P 2♥ P", 3)).toBeUndefined();
    expect(gf("1♣ P 1♥ P 3♦ P", 1)).toBeDefined(); // opener's jump shift
  });

  it("fourth suit, responder's reverse and a 3-level new suit", () => {
    expect(gf("1♦ P 1♠ P 2♣ P 2♥ P", 1)).toBeDefined();
    expect(gf("1♦ P 1♥ P 1NT P 2♠ P", 1)).toBeDefined();
    expect(gf("1♣ P 1♠ P 2♣ P 3♦ P", 1)).toBeDefined();
    // a simple rebid of responder's own suit is not forcing
    expect(gf("1♣ P 1♠ P 2♣ P 2♠ P", 1)).toBeUndefined();
  });

  it("opener's cue-bid after a negative double; a jump answer is only invitational", () => {
    expect(gf("1♦ 1♠ X P 2♠ P", 3)).toBeDefined();
    expect(gf("1♦ 1♠ X P 3♥ P", 3)).toBeUndefined();
  });

  it("defenders: the advancer's cue-bid after a takeout double", () => {
    expect(gf("1♦ X P 2♦ P", 2)).toBeDefined();
    expect(gf("1♦ X P 2♥ P", 2)).toBeUndefined();
  });

  it("nothing before anyone has bid", () => {
    expect(gf("P P", 3)).toBeUndefined();
  });
});

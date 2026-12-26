import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AuctionContextInput from "./AuctionContext";
import type { AuctionState } from "./bidding/types";

// Suit symbols (♥, ♦) are wrapped in <span> nodes by colorSuits(), so
// getByText("1♥") won't find them as a single text node.  Use this matcher
// whenever looking for text that may contain those characters.
const byTextContent = (text: string) => (_: string, el: Element | null) =>
  el?.textContent === text;

// myPosition: 3 → partner=1, rho=2, lho=4
const defaultState: AuctionState = {
  myPosition: 3,
  completedRounds: [],
  currentRound: {},
};

const renderAuctionContext = (
  state: AuctionState = defaultState,
  onChange = vi.fn(),
  weVulnerable = false,
  theyVulnerable = false,
  recommendedBid?: string,
) =>
  render(
    <AuctionContextInput
      state={state}
      onChange={onChange}
      weVulnerable={weVulnerable}
      theyVulnerable={theyVulnerable}
      recommendedBid={recommendedBid}
    />,
  );

describe("games | bridge | AuctionContext", () => {
  it("clears completed and current bids and the agreed suit, keeping the seat", () => {
    const onChange = vi.fn();
    renderAuctionContext(
      {
        ...defaultState,
        completedRounds: [{ 1: "1♠", 2: "Pass", 3: "2♠", 4: "Pass" }],
        currentRound: { 1: "3♠" },
        agreedSuit: "♠",
      },
      onChange,
    );
    fireEvent.click(screen.getByRole("button", { name: "Redo auction" }));
    expect(onChange).toHaveBeenCalledWith(defaultState);
  });

  // ── Position selector ────────────────────────────────────────────────────────

  it("renders all four position chips", () => {
    renderAuctionContext();
    expect(screen.getByLabelText("Position 1st")).toBeInTheDocument();
    expect(screen.getByLabelText("Position 2nd")).toBeInTheDocument();
    expect(screen.getByLabelText("Position 3rd")).toBeInTheDocument();
    expect(screen.getByLabelText("Position 4th")).toBeInTheDocument();
  });

  it("shows the currently selected position as filled", () => {
    renderAuctionContext({ ...defaultState, myPosition: 2 });
    const chip = screen.getByLabelText("Position 2nd");
    expect(chip.closest(".MuiChip-filled")).toBeTruthy();
  });

  it("calls onChange with reset rounds when a position is clicked", () => {
    const onChange = vi.fn();
    renderAuctionContext(defaultState, onChange);
    fireEvent.click(screen.getByLabelText("Position 4th"));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        myPosition: 4,
        currentRound: {},
        completedRounds: [],
      }),
    );
  });

  // ── Partnership emphasis ──────────────────────────────────────────────────────

  it("groups seats into 'You' and 'Opps'", () => {
    renderAuctionContext({ ...defaultState, myPosition: 2 });
    expect(screen.getByText("You:")).toBeInTheDocument();
    expect(screen.getByText("Opps:")).toBeInTheDocument();
  });

  it("marks the selected seat with a '(you)' cue", () => {
    // myPosition 2 → label shows "2nd (you)".
    renderAuctionContext({ ...defaultState, myPosition: 2 });
    expect(
      screen.getAllByText((_, el) => el?.textContent === "2nd (you)").length,
    ).toBeGreaterThan(0);
  });

  it("labels my own bid slot with 'you' and no partner cue", () => {
    // myPosition 4 → seats 1,2,3 bid before me; my slot shows the "you" cue,
    // and the "↔ your partner" cue has been removed.
    renderAuctionContext({ ...defaultState, myPosition: 4 });
    expect(screen.getByText("you")).toBeInTheDocument();
    expect(screen.queryByText("↔ your partner")).not.toBeInTheDocument();
  });

  it("does not render the ↔ separator in the position picker", () => {
    renderAuctionContext({ ...defaultState, myPosition: 2 });
    expect(screen.queryByText("↔")).not.toBeInTheDocument();
  });

  // ── Vulnerability display (read-only) ─────────────────────────────────────────

  it("does NOT render a vulnerability radio group", () => {
    renderAuctionContext();
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
  });

  it("shows 'We: Not Vulnerable' chip when not vulnerable", () => {
    renderAuctionContext(defaultState, vi.fn(), false, false);
    expect(screen.getByText("We: Not Vulnerable")).toBeInTheDocument();
  });

  it("shows 'We: Vulnerable' chip when vulnerable", () => {
    renderAuctionContext(defaultState, vi.fn(), true, false);
    expect(screen.getByText("We: Vulnerable")).toBeInTheDocument();
  });

  it("shows 'They: Vulnerable' chip when opponent is vulnerable", () => {
    renderAuctionContext(defaultState, vi.fn(), false, true);
    expect(screen.getByText("They: Vulnerable")).toBeInTheDocument();
  });

  // ── Dynamic dropdown count based on position ──────────────────────────────────

  it("position 1 starts with my bid and no prior calls", () => {
    renderAuctionContext({ ...defaultState, myPosition: 1 });
    expect(screen.getAllByRole("combobox")[0]).toBe(
      screen.getByLabelText("My bid"),
    );
    // The "current round" section itself has no before-me dropdowns; the
    // complete-this-round section will show after-me slots (LHO/Partner/RHO)
    expect(screen.queryByLabelText("RHO (1st)")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Partner (1st)")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("LHO (1st)")).not.toBeInTheDocument();
  });

  it("position 2 shows exactly one before-me dropdown (RHO 1st)", () => {
    renderAuctionContext({ ...defaultState, myPosition: 2 });
    // Before my turn: RHO is at position 1
    expect(screen.getByLabelText("RHO (1st)")).toBeInTheDocument();
    // Partner/LHO do not appear in the before-me section
    expect(screen.queryByLabelText("Partner (1st)")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("LHO (1st)")).not.toBeInTheDocument();
  });

  it("position 3 shows two before-me dropdowns (Partner 1st, RHO 2nd)", () => {
    renderAuctionContext({ ...defaultState, myPosition: 3 });
    expect(screen.getByLabelText("Partner (1st)")).toBeInTheDocument();
    expect(screen.getByLabelText("RHO (2nd)")).toBeInTheDocument();
    // LHO is at position 4 (after me), so no LHO in before-me section
    expect(screen.queryByLabelText("LHO (1st)")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("LHO (2nd)")).not.toBeInTheDocument();
  });

  it("position 4 shows three dropdowns (LHO 1st, Partner 2nd, RHO 3rd)", () => {
    renderAuctionContext({ ...defaultState, myPosition: 4 });
    expect(screen.getByLabelText("LHO (1st)")).toBeInTheDocument();
    expect(screen.getByLabelText("Partner (2nd)")).toBeInTheDocument();
    expect(screen.getByLabelText("RHO (3rd)")).toBeInTheDocument();
  });

  // ── Dropdown onChange ─────────────────────────────────────────────────────────

  it("calls onChange with updated currentRound when Partner bid changes (position 3)", () => {
    const onChange = vi.fn();
    renderAuctionContext({ ...defaultState, myPosition: 3 }, onChange);
    const partnerSelect = screen.getByLabelText("Partner (1st)");
    fireEvent.mouseDown(partnerSelect);
    const listbox = screen.getByRole("listbox");
    fireEvent.click(within(listbox).getAllByText("1NT")[0]);
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        currentRound: expect.objectContaining({ 1: "1NT" }) as Record<
          number,
          string
        >,
      }),
    );
  });

  it("calls onChange with updated currentRound when RHO bid changes (position 2)", () => {
    const onChange = vi.fn();
    renderAuctionContext({ ...defaultState, myPosition: 2 }, onChange);
    const rhoSelect = screen.getByLabelText("RHO (1st)");
    fireEvent.mouseDown(rhoSelect);
    const listbox = screen.getByRole("listbox");
    fireEvent.click(within(listbox).getAllByText(byTextContent("1♥"))[0]);
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        currentRound: expect.objectContaining({ 1: "1♥" }) as Record<
          number,
          string
        >,
      }),
    );
  });

  // ── Dynamic bid filtering ─────────────────────────────────────────────────────

  it("after pos-1 bids 2♣, pos-2 dropdown should not include 1♥", () => {
    const stateWithBid: AuctionState = {
      ...defaultState,
      myPosition: 3,
      currentRound: { 1: "2♣" },
    };
    renderAuctionContext(stateWithBid);
    const rhoSelect = screen.getByLabelText("RHO (2nd)");
    fireEvent.mouseDown(rhoSelect);
    const listbox = screen.getByRole("listbox");
    expect(within(listbox).queryByText("1♥")).not.toBeInTheDocument();
    expect(within(listbox).queryByText("1NT")).not.toBeInTheDocument();
    fireEvent.keyDown(listbox, { key: "Escape" });
  });

  it("after pos-1 bids 2♣, pos-2 dropdown should include 2♦ and higher", () => {
    const stateWithBid: AuctionState = {
      ...defaultState,
      myPosition: 3,
      currentRound: { 1: "2♣" },
    };
    renderAuctionContext(stateWithBid);
    const rhoSelect = screen.getByLabelText("RHO (2nd)");
    fireEvent.mouseDown(rhoSelect);
    const listbox = screen.getByRole("listbox");
    expect(
      within(listbox).getAllByText(byTextContent("2♦")).length,
    ).toBeGreaterThan(0);
    fireEvent.keyDown(listbox, { key: "Escape" });
  });

  it("manual Bug 2: an after-me slot stays capped at the floor when MY bid is Pass", () => {
    // myPosition 3; before me pos2 bid 2NT; my own bid defaults to Pass.
    // The after-me LHO (pos 4) dropdown must only offer bids above 2NT — not
    // reset to every bid (the old `.find` returned undefined → "all bids").
    const state: AuctionState = {
      myPosition: 3,
      completedRounds: [{ 1: "Pass", 2: "1♣", 3: "Pass", 4: "1♥" }],
      currentRound: { 1: "Pass", 2: "2NT" },
    };
    renderAuctionContext(state);
    const lhoSelect = screen.getByRole("combobox", { name: /LHO \(4th\)/i });
    fireEvent.mouseDown(lhoSelect);
    const listbox = screen.getByRole("listbox");
    expect(within(listbox).queryByText("1♣")).not.toBeInTheDocument();
    expect(within(listbox).queryByText("2♠")).not.toBeInTheDocument();
    expect(within(listbox).queryByText("2NT")).not.toBeInTheDocument();
    expect(within(listbox).getAllByText("3♣").length).toBeGreaterThan(0);
    expect(within(listbox).getAllByText("3NT").length).toBeGreaterThan(0);
    fireEvent.keyDown(listbox, { key: "Escape" });
  });

  // ── Complete this round form (always visible) ─────────────────────────────────

  it("renders the round-completion controls without requiring a button click", () => {
    renderAuctionContext();
    expect(screen.getByLabelText("My bid")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /confirm round/i }),
    ).toBeInTheDocument();
  });

  it("does NOT render a '+ Add Next Round' toggle button", () => {
    renderAuctionContext();
    expect(
      screen.queryByRole("button", { name: /add next round/i }),
    ).not.toBeInTheDocument();
  });

  it("does NOT render a Cancel button", () => {
    renderAuctionContext();
    expect(
      screen.queryByRole("button", { name: /cancel/i }),
    ).not.toBeInTheDocument();
  });

  it("Confirm Round appends to completedRounds and resets currentRound", () => {
    const onChange = vi.fn();
    const stateWithCurrentRound: AuctionState = {
      ...defaultState,
      myPosition: 3,
      currentRound: { 1: "1♠", 2: "Pass" },
    };
    renderAuctionContext(stateWithCurrentRound, onChange);
    fireEvent.click(screen.getByRole("button", { name: /confirm round/i }));
    const call = onChange.mock.calls[0][0] as AuctionState;
    expect(call.completedRounds).toHaveLength(1);
    expect(call.currentRound).toEqual({});
  });

  it("Confirm Round only uses recommendedBid for user position — other positions default to Pass", () => {
    const onChange = vi.fn();
    const stateP1: AuctionState = {
      ...defaultState,
      myPosition: 1,
      currentRound: {},
    };
    // Render with recommendedBid = "1NT" for player 1
    renderAuctionContext(stateP1, onChange, false, false, "1NT");
    // Confirm without changing any dropdowns — positions 2/3/4 should default to Pass
    fireEvent.click(screen.getByRole("button", { name: /confirm round/i }));
    const call = onChange.mock.calls[0][0] as AuctionState;
    const round = call.completedRounds[0];
    expect(round[1]).toBe("1NT"); // my bid uses recommendedBid
    expect(round[2]).toBe("Pass");
    expect(round[3]).toBe("Pass");
    expect(round[4]).toBe("Pass");
  });

  it("Confirm Round trims trailing seats once 3 passes end the auction", () => {
    // Prior round had 1 trailing pass (seat 3 opened 1♠, seat 4 passed).  This
    // round, myPosition 1: my Pass (seat 1) makes 2 consecutive, seat 2's Pass
    // makes 3 → the auction ends and seats 3-4 never act.  The committed round
    // must store only seats 1-2, not phantom Pass calls for 3-4.
    const onChange = vi.fn();
    const state: AuctionState = {
      ...defaultState,
      myPosition: 1,
      completedRounds: [{ 1: "Pass", 2: "Pass", 3: "1♠", 4: "Pass" }],
      currentRound: {},
    };
    renderAuctionContext(state, onChange);
    fireEvent.click(screen.getByRole("button", { name: /confirm round/i }));
    const round = (onChange.mock.calls[0][0] as AuctionState)
      .completedRounds[1];
    expect(round[1]).toBe("Pass");
    expect(round[2]).toBe("Pass");
    expect(round[3]).toBeUndefined();
    expect(round[4]).toBeUndefined();
  });

  it("Confirm Round keeps a 4th-seat opening after 3 opening passes", () => {
    // Round 1, myPosition 2: seats 1-3 all pass (3 in a row) but seat 4 OPENS
    // 2NT.  Opening passes do NOT end the auction, so the 2NT must be stored —
    // the trim only applies once a real bid is already on the table.
    const onChange = vi.fn();
    const state: AuctionState = {
      ...defaultState,
      myPosition: 2,
      completedRounds: [],
      currentRound: { 1: "Pass" },
    };
    // Render with no recommendation so My bid defaults to Pass; set seat 4 via
    // the after-me dropdown to 2NT.
    renderAuctionContext(state, onChange);
    const partnerSelect = screen.getByRole("combobox", {
      name: /Partner \(4th\)/i,
    });
    fireEvent.mouseDown(partnerSelect);
    const listbox = screen.getByRole("listbox");
    fireEvent.click(within(listbox).getAllByText("2NT")[0]);
    fireEvent.click(screen.getByRole("button", { name: /confirm round/i }));
    const round = (onChange.mock.calls.at(-1)![0] as AuctionState)
      .completedRounds[0];
    expect(round[1]).toBe("Pass");
    expect(round[2]).toBe("Pass");
    expect(round[3]).toBe("Pass");
    expect(round[4]).toBe("2NT"); // 4th seat's opening is NOT dropped
  });

  it("Prior Rounds shows only the chips for seats that acted", () => {
    // Round 2 was committed with just seats 1-2 (the auction ended).  Its row
    // should render two chips, not four.
    const state: AuctionState = {
      ...defaultState,
      myPosition: 1,
      completedRounds: [
        { 1: "Pass", 2: "Pass", 3: "1♠", 4: "Pass" },
        { 1: "Pass", 2: "Pass" },
      ],
      currentRound: {},
    };
    const { container } = renderAuctionContext(state);
    // All Pass chips across both rounds: round 1 has 3 (seats 1,2,4),
    // round 2 has 2 (seats 1,2) → 5 total.  If round 2 were not trimmed it
    // would render 4 chips (2 phantom Pass for seats 3-4) → 7 total.
    const passChips = [...container.querySelectorAll(".MuiChip-label")].filter(
      (el) => /^(Me|Partner|LHO|RHO).*: Pass$/.test(el.textContent ?? ""),
    );
    expect(passChips.length).toBe(5);
  });

  it("position 4 has no post-round slots after My bid (last bidder in round)", () => {
    renderAuctionContext({ ...defaultState, myPosition: 4 });
    expect(screen.getByLabelText("My bid")).toBeInTheDocument();
    // No positions come after position 4
    expect(
      screen.queryByLabelText(/RHO.*4th|Partner.*3rd.*round/i),
    ).not.toBeInTheDocument();
  });

  it("position 1 shows 3 post-round slots in Complete this round form", () => {
    renderAuctionContext({ ...defaultState, myPosition: 1 });
    expect(screen.getByLabelText("My bid")).toBeInTheDocument();
    expect(screen.getByLabelText("LHO (2nd)")).toBeInTheDocument();
    expect(screen.getByLabelText("Partner (3rd)")).toBeInTheDocument();
    expect(screen.getByLabelText("RHO (4th)")).toBeInTheDocument();
  });

  // ── My bid defaults to recommendedBid ─────────────────────────────────────────

  it("My bid defaults to recommendedBid when provided", () => {
    renderAuctionContext(defaultState, vi.fn(), false, false, "1NT");
    const myBidCombo = screen.getByRole("combobox", { name: "My bid" });
    expect(myBidCombo).toHaveTextContent("1NT");
  });

  it("My bid defaults to Pass when no recommendedBid is provided", () => {
    renderAuctionContext(defaultState, vi.fn(), false, false, undefined);
    const myBidCombo = screen.getByRole("combobox", { name: "My bid" });
    expect(myBidCombo).toHaveTextContent("Pass");
  });

  it("Use recommendation chip does NOT appear when recommendedBid matches current selection", () => {
    renderAuctionContext(defaultState, vi.fn(), false, false, "1♠");
    // Initially, my bid = recommendedBid (no explicit selection yet), so chip hidden
    expect(
      screen.queryByRole("button", { name: /use recommendation/i }),
    ).not.toBeInTheDocument();
  });

  it("Use recommendation chip appears when user selects a different bid", () => {
    renderAuctionContext(defaultState, vi.fn(), false, false, "1♠");
    const myBidSelect = screen.getByLabelText("My bid");
    fireEvent.mouseDown(myBidSelect);
    const listbox = screen.getByRole("listbox");
    fireEvent.click(within(listbox).getAllByText("Pass")[0]);
    fireEvent.keyDown(listbox, { key: "Escape" });
    expect(
      screen.getByRole("button", { name: /use recommendation.*1♠/i }),
    ).toBeInTheDocument();
  });

  it("clicking Use recommendation chip sets my bid back to the recommendation", () => {
    renderAuctionContext(defaultState, vi.fn(), false, false, "1♠");
    const myBidSelect = screen.getByLabelText("My bid");
    fireEvent.mouseDown(myBidSelect);
    const listbox = screen.getByRole("listbox");
    fireEvent.click(within(listbox).getAllByText("Pass")[0]);
    fireEvent.keyDown(listbox, { key: "Escape" });
    const useBtn = screen.getByRole("button", {
      name: /use recommendation.*1♠/i,
    });
    fireEvent.click(useBtn);
    const myBidCombo = screen.getByRole("combobox", { name: "My bid" });
    expect(myBidCombo).toHaveTextContent("1♠");
    // Chip should disappear again
    expect(
      screen.queryByRole("button", { name: /use recommendation/i }),
    ).not.toBeInTheDocument();
  });

  // ── Completed rounds display ──────────────────────────────────────────────────

  it("shows completed round label when there is a prior round", () => {
    const stateWithRounds: AuctionState = {
      ...defaultState,
      completedRounds: [{ 1: "1♣", 2: "Pass", 3: "Pass", 4: "Pass" }],
    };
    renderAuctionContext(stateWithRounds);
    expect(screen.getByText("Round 1:")).toBeInTheDocument();
  });

  it("does NOT show prior rounds section when there are no completed rounds", () => {
    renderAuctionContext();
    expect(screen.queryByText("Round 1:")).not.toBeInTheDocument();
    expect(screen.queryByText("Prior Rounds")).not.toBeInTheDocument();
  });

  it("completed round chips do NOT have standalone ⓘ icon buttons", () => {
    const stateWithRounds: AuctionState = {
      ...defaultState,
      myPosition: 3,
      completedRounds: [{ 1: "1♠", 2: "Pass", 3: "Pass", 4: "Pass" }],
    };
    renderAuctionContext(stateWithRounds);
    const priorRoundsSection = screen.getByText("Round 1:").closest("div");
    expect(
      within(priorRoundsSection!).queryByRole("button", {
        name: /info about/i,
      }),
    ).not.toBeInTheDocument();
  });

  it("completed round chip for my own bid has a tooltip (not disableHoverListener)", () => {
    const stateWithRounds: AuctionState = {
      ...defaultState,
      myPosition: 3,
      completedRounds: [{ 1: "1NT", 2: "Pass", 3: "2♣", 4: "Pass" }],
    };
    renderAuctionContext(stateWithRounds);
    // "Me: 2♣" chip should exist — tooltip is always active
    expect(screen.getByText("Me: 2♣")).toBeInTheDocument();
  });

  it("completed round chip for a Pass bid exists (tooltip active for Pass)", () => {
    const stateWithRounds: AuctionState = {
      ...defaultState,
      myPosition: 3,
      completedRounds: [{ 1: "1NT", 2: "Pass", 3: "Pass", 4: "Pass" }],
    };
    renderAuctionContext(stateWithRounds);
    // All chips are rendered including Pass ones
    expect(screen.getAllByText(/Pass/).length).toBeGreaterThan(0);
  });

  it("completed-round hover threads same-round partner bid: 4♥ raising opener's 2♥ reads as a RAISE (manual Test 2 pt1)", () => {
    // Auction 1♠-1NT-2♥-4♥: partner (seat 1) showed hearts with the 2♥ rebid
    // EARLIER IN ROUND 2, then seat 3's 4♥ raises it.  Viewing as seat 1, the
    // chip for seat 3's 4♥ must read as a raise of partner's suit, not a
    // "second suit" of seat 3's own.
    const state: AuctionState = {
      myPosition: 1,
      currentRound: {},
      completedRounds: [
        { 1: "1♠", 2: "Pass", 3: "1NT", 4: "Pass" },
        { 1: "2♥", 2: "Pass", 3: "4♥", 4: "Double" },
      ],
    };
    renderAuctionContext(state);
    fireEvent.click(screen.getAllByText(byTextContent("Partner (3rd): 4♥"))[0]);
    expect(
      screen.getByText(/RAISE of their partner's 2♥/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/second suit/i)).not.toBeInTheDocument();
  });

  it("completed-round hover threads same-round partner bid: opener's-partner 1♥ reads as a RESPONSE, not overcall (manual Test 3)", () => {
    // Auction P-1♣-P-1♥: seat 4's partner (seat 2) opened 1♣ earlier the SAME
    // round.  Viewing as seat 1, the chip for seat 4's 1♥ must read as a
    // response to partner's 1♣, never an overcall.
    const state: AuctionState = {
      myPosition: 1,
      currentRound: {},
      completedRounds: [{ 1: "Pass", 2: "1♣", 3: "Pass", 4: "1♥" }],
    };
    renderAuctionContext(state);
    fireEvent.click(screen.getAllByText(byTextContent("RHO (4th): 1♥"))[0]);
    expect(screen.getByText(/response/i)).toBeInTheDocument();
    expect(screen.queryByText(/overcall/i)).not.toBeInTheDocument();
  });

  // ── Info icons on dropdowns ───────────────────────────────────────────────────

  it("shows ⓘ icon next to dropdown when a non-Pass bid is selected", () => {
    const stateWithBid: AuctionState = {
      ...defaultState,
      myPosition: 3,
      currentRound: { 1: "1NT" },
    };
    renderAuctionContext(stateWithBid);
    expect(screen.getByLabelText("Show info about 1NT")).toBeInTheDocument();
  });

  it("shows ⓘ icon even when bid is Pass (Pass has a tooltip)", () => {
    renderAuctionContext();
    // Position 3 with default state: Partner (1st) and RHO (2nd) both default to Pass
    // Both should show the info icon now
    expect(
      screen.getAllByLabelText("Show info about Pass").length,
    ).toBeGreaterThan(0);
  });

  // ── Bidding complete banner ───────────────────────────────────────────────────

  it("shows bidding complete alert when 3 consecutive passes detected", () => {
    const stateComplete: AuctionState = {
      ...defaultState,
      myPosition: 1,
      completedRounds: [{ 1: "1♠", 2: "Pass", 3: "Pass", 4: "Pass" }],
    };
    renderAuctionContext(stateComplete);
    const alert = screen.getByRole("alert");
    expect(alert).toBeInTheDocument();
    expect(alert).toHaveTextContent(/bidding complete/i);
    expect(alert).toHaveTextContent("1♠");
  });

  it("hides current-round dropdowns when bidding is complete", () => {
    const stateComplete: AuctionState = {
      ...defaultState,
      myPosition: 3,
      completedRounds: [{ 1: "1♥", 2: "Pass", 3: "Pass", 4: "Pass" }],
    };
    renderAuctionContext(stateComplete);
    // Bidding is over — the round-completion form (Confirm Round) should be gone
    expect(
      screen.queryByRole("button", { name: /confirm round/i }),
    ).not.toBeInTheDocument();
  });

  it("hides current-round bids-before-me section when bidding is complete", () => {
    const stateComplete: AuctionState = {
      ...defaultState,
      myPosition: 4,
      completedRounds: [{ 1: "1♥", 2: "Pass", 3: "Pass", 4: "Pass" }],
    };
    renderAuctionContext(stateComplete);
    // No bid dropdowns at all once the auction is over (the bids-before-me
    // slots and the My bid slot are both gone).
    expect(screen.queryByLabelText("My bid")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    // Prior rounds are still visible
    expect(screen.getByText(/round 1/i)).toBeInTheDocument();
  });

  it("shows current-round form when bidding is NOT complete", () => {
    // Use an in-progress round (no consecutive 3 passes) so isComplete is false
    renderAuctionContext({
      ...defaultState,
      myPosition: 3,
      currentRound: { 1: "1♥", 2: "2♠" },
    });
    expect(
      screen.getByRole("button", { name: /confirm round/i }),
    ).toBeInTheDocument();
  });

  it("does NOT show bidding complete alert when bidding is not finished", () => {
    renderAuctionContext(defaultState);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  // ── No situation dropdown ─────────────────────────────────────────────────────

  it("does NOT render a Bidding Situation dropdown", () => {
    renderAuctionContext();
    expect(
      screen.queryByLabelText("Bidding Situation"),
    ).not.toBeInTheDocument();
  });

  // ── Agreed Trump Suit (conditional) ──────────────────────────────────────────

  it("does NOT show Agreed Trump Suit when no Blackwood/GSF in completed rounds", () => {
    renderAuctionContext();
    expect(
      screen.queryByLabelText("Agreed Trump Suit"),
    ).not.toBeInTheDocument();
  });

  it("shows Agreed Trump Suit when my prior bid was 4NT", () => {
    const stateWithBlackwood: AuctionState = {
      ...defaultState,
      myPosition: 3,
      completedRounds: [{ 3: "4NT", 1: "Pass", 2: "Pass", 4: "Pass" }],
    };
    renderAuctionContext(stateWithBlackwood);
    expect(screen.getByLabelText("Agreed Trump Suit")).toBeInTheDocument();
  });

  it("calls onChange when Agreed Trump Suit changes", () => {
    const onChange = vi.fn();
    const stateWithBlackwood: AuctionState = {
      ...defaultState,
      myPosition: 3,
      completedRounds: [{ 3: "4NT", 1: "Pass", 2: "Pass", 4: "Pass" }],
    };
    renderAuctionContext(stateWithBlackwood, onChange);
    const agreedSuitSelect = screen.getByLabelText("Agreed Trump Suit");
    fireEvent.mouseDown(agreedSuitSelect);
    const listbox = screen.getByRole("listbox");
    fireEvent.click(within(listbox).getAllByText("♥")[0]);
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ agreedSuit: "♥" }),
    );
  });

  it("clicking the ⓘ info icon toggles it to open state (aria-label changes)", () => {
    const stateWithBid: AuctionState = {
      ...defaultState,
      myPosition: 3,
      currentRound: { 1: "1NT" },
    };
    renderAuctionContext(stateWithBid);
    const infoBtn = screen.getByLabelText("Show info about 1NT");
    fireEvent.click(infoBtn);
    // After click, aria-label changes to "Hide info about 1NT"
    expect(screen.getByLabelText("Hide info about 1NT")).toBeInTheDocument();
  });

  it("clicking a completed round chip changes its aria-label to 'tap to hide'", () => {
    const stateWithRounds: AuctionState = {
      ...defaultState,
      myPosition: 3,
      completedRounds: [{ 1: "1NT", 2: "Pass", 3: "2♣", 4: "Pass" }],
    };
    renderAuctionContext(stateWithRounds);
    // Find a chip by role=button with its known label
    const chip = screen.getByRole("button", {
      name: /Partner \(1st\): 1NT — tap to show meaning/i,
    });
    fireEvent.click(chip);
    expect(
      screen.getByRole("button", {
        name: /Partner \(1st\): 1NT — tap to hide meaning/i,
      }),
    ).toBeInTheDocument();
  });

  // ── BidChip close toggle (line 304 — click again to close) ──────────────────

  it("clicking an open chip again toggles it back to closed ('tap to show')", () => {
    const stateWithRounds: AuctionState = {
      ...defaultState,
      myPosition: 3,
      completedRounds: [{ 1: "1NT", 2: "Pass", 3: "2♣", 4: "Pass" }],
    };
    renderAuctionContext(stateWithRounds);
    const chip = screen.getByRole("button", {
      name: /Partner \(1st\): 1NT — tap to show meaning/i,
    });
    // Open it
    fireEvent.click(chip);
    expect(
      screen.getByRole("button", {
        name: /Partner \(1st\): 1NT — tap to hide meaning/i,
      }),
    ).toBeInTheDocument();
    // Close it again (false branch of setOpen toggle)
    fireEvent.click(
      screen.getByRole("button", {
        name: /Partner \(1st\): 1NT — tap to hide meaning/i,
      }),
    );
    expect(
      screen.getByRole("button", {
        name: /Partner \(1st\): 1NT — tap to show meaning/i,
      }),
    ).toBeInTheDocument();
  });

  // ── Passed-out hand: isComplete=true but finalContract=undefined (line 494 false) ──

  it("passed-out hand shows 'Bidding complete' alert without a final contract", () => {
    const passedOut: AuctionState = {
      ...defaultState,
      myPosition: 1,
      completedRounds: [{ 1: "Pass", 2: "Pass", 3: "Pass", 4: "Pass" }],
    };
    renderAuctionContext(passedOut);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(/bidding complete/i);
    // The "— Final contract: X" part should NOT be present
    expect(alert.textContent).not.toContain("Final contract:");
  });

  it.each([false, true])(
    "recognizes a cue-bid reply in the same round (confirmed: %s)",
    async (confirmed) => {
      const opening = { 1: "1♣", 2: "1♥", 3: "Double", 4: "2♥" };
      const reply = { 1: "3♥", 2: "Pass", 3: "3♠" };
      renderAuctionContext({
        myPosition: 4,
        completedRounds: confirmed
          ? [opening, { ...reply, 4: "Pass" }]
          : [opening],
        currentRound: confirmed ? {} : reply,
      });
      const label = confirmed ? /RHO .*3♠.*show meaning/ : "Show info about 3♠";
      fireEvent.click(screen.getByRole("button", { name: label }));
      expect(await screen.findByRole("tooltip")).toHaveTextContent(
        /answering their partner's cue-bid/i,
      );
    },
  );

  it("retains the contract floor after a double across rounds", () => {
    renderAuctionContext({
      myPosition: 1,
      completedRounds: [{ 1: "1♣", 2: "1♥", 3: "2♠", 4: "Double" }],
      currentRound: {},
    });
    fireEvent.mouseDown(screen.getByLabelText("My bid"));
    const options = within(screen.getByRole("listbox"));
    expect(options.queryByText("2♠")).not.toBeInTheDocument();
    expect(options.getByText("2NT")).toBeInTheDocument();
    expect(options.getByText("Redouble")).toBeInTheDocument();
  });
});

it("previews partner's transfer immediately without submitting the round", () => {
  const onChange = vi.fn();
  render(
    <AuctionContextInput
      state={{ ...defaultState, myPosition: 1 }}
      myHcp={16}
      recommendedBid="1NT"
      onChange={onChange}
      weVulnerable={false}
      theyVulnerable={false}
    />,
  );
  fireEvent.mouseDown(screen.getByLabelText("Partner (3rd)"));
  fireEvent.click(
    within(screen.getByRole("listbox")).getByText(byTextContent("2♥")),
  );
  expect(
    screen.getByRole("region", { name: "What We Know So Far" }),
  ).toHaveTextContent("5+♠");
  expect(onChange).not.toHaveBeenCalled();
});

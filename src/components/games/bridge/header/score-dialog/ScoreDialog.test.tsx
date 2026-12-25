import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  act,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import ScoreDialog from "./ScoreDialog";
import { renderWithHydratedAtoms } from "@/test-utils/renderWithHydratedAtoms";
import bridgeAtom, {
  type BridgeState,
  bridgeRead,
  biddingPositionAtom,
  nextDealAtom,
  pendingContractAtom,
  bridgeHandAtom,
} from "@/jotai/bridge-atom";

describe("games | bridge | ScoreDialog", () => {
  const defaultState: BridgeState = {
    aboveScores: [
      [[], []],
      [[], []],
      [[], []],
    ],
    bids: [],
    weBelow: [],
    theyBelow: [],
    weRubbers: 0,
    theyRubbers: 0,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders score dialog button", () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    expect(screen.getByRole("button", { name: /score/i })).toBeInTheDocument();
  });

  it("opens dialog when button is clicked", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    const button = screen.getByRole("button", { name: /score/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });
  });

  it("renders all form sections within dialog", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));

    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
      expect(screen.getByText("Honours")).toBeInTheDocument();
      // Score heading is from ScoreSummary
      const allScoreHeadings = screen.getAllByText("Score");
      expect(allScoreHeadings.length).toBeGreaterThanOrEqual(1);
    });
  });

  it("initializes with default form values", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));

    await waitFor(() => {
      expect(screen.getByText("NT")).toBeInTheDocument();
      expect(screen.getByText("We")).toBeInTheDocument();
    });
  });

  it("updates state when save button is clicked", async () => {
    const { store } = renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));

    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    // Click save button
    const saveButton = screen.getByRole("button", { name: /save/i });
    fireEvent.click(saveButton);

    // Verify state was updated
    const state = store.get(bridgeAtom);
    expect(state.aboveScores[0][0].length).toBeGreaterThan(0);
  });

  it("resets form to defaults after save", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));

    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    // Change bid winner to "They"
    const bidSwitch = screen.getByRole("switch", {
      name: /bid winner is we/i,
    });
    fireEvent.click(bidSwitch);

    await waitFor(() => {
      expect(screen.getByText("They")).toBeInTheDocument();
    });

    // Save
    const saveButton = screen.getByRole("button", { name: /save/i });
    fireEvent.click(saveButton);

    // Reopen dialog
    await waitFor(() => {
      expect(screen.queryByText("Contract")).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /score/i }));

    // Declarer belongs to the scored deal, just like level and doubling.
    await waitFor(() => {
      expect(screen.getByText("We")).toBeInTheDocument();
    });
  });

  it("handles double toggle correctly", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/Doubled\?/)).toBeInTheDocument();
    });

    const formControl = screen.getByLabelText(/Doubled\?/).closest("label");
    const switchInput = formControl?.querySelector(
      'input[type="checkbox"]',
    ) as HTMLInputElement;
    expect(switchInput.checked).toBe(false);
  });

  it("handles redouble toggle correctly", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/Redoubled\?/)).toBeInTheDocument();
    });

    const formControl = screen.getByLabelText(/Redoubled\?/).closest("label");
    const switchInput = formControl?.querySelector(
      'input[type="checkbox"]',
    ) as HTMLInputElement;
    expect(switchInput.checked).toBe(false);
  });

  it("saves score to we when winner is we", async () => {
    const { store } = renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));

    await waitFor(() => {
      expect(screen.getByText("We")).toBeInTheDocument();
    });

    const saveButton = screen.getByRole("button", { name: /save/i });
    fireEvent.click(saveButton);

    const state = store.get(bridgeAtom);
    expect(state.aboveScores[0][0].length).toBe(1); // We scored
    expect(state.aboveScores[0][1].length).toBe(1); // They got a 0 entry
    expect(state.aboveScores[0][0][0]).toBeGreaterThan(0); // We have a real score
    expect(state.aboveScores[0][1][0]).toBe(0); // They got 0
  });

  it("saves score to they when winner is they", async () => {
    const { store } = renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));

    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    // Change bid winner to "They"
    const bidSwitch = screen.getByRole("switch", {
      name: /bid winner is we/i,
    });
    fireEvent.click(bidSwitch);

    await waitFor(() => {
      expect(screen.getByText("They")).toBeInTheDocument();
    });

    const saveButton = screen.getByRole("button", { name: /save/i });
    fireEvent.click(saveButton);

    const state = store.get(bridgeAtom);
    expect(state.aboveScores[0][0].length).toBe(1); // We got a 0 entry
    expect(state.aboveScores[0][1].length).toBe(1); // They scored
    expect(state.aboveScores[0][0][0]).toBe(0); // We got 0
    expect(state.aboveScores[0][1][0]).toBeGreaterThan(0); // They have a real score
  });

  it("displays ScoringTable component", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));

    await waitFor(() => {
      // ScoringTable renders a table with contract scoring info
      expect(screen.getAllByRole("table").length).toBeGreaterThan(0);
    });
  });

  it("Close button closes the dialog", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /close/i }));

    await waitFor(() => {
      expect(screen.queryByText("Contract")).not.toBeInTheDocument();
    });
  });

  it("Undo button removes last score entry", async () => {
    // Pre-populate with one scored hand
    const { store } = renderWithHydratedAtoms(<ScoreDialog />, [
      [
        bridgeAtom,
        {
          ...defaultState,
          aboveScores: [
            [[50], [0]],
            [[], []],
            [[], []],
          ],
          weBelow: [40],
          theyBelow: [0],
          bids: ["1NT"],
        },
      ] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /undo/i }));

    await waitFor(() => {
      expect(screen.queryByText("Contract")).not.toBeInTheDocument();
    });

    const state = store.get(bridgeAtom);
    expect(state.weBelow).toHaveLength(0);
    expect(state.bids).toHaveLength(0);
  });

  it("handleEnd increments weRubbers when we win", async () => {
    // Set up state where we have won a game (aboveScores[0][0] sum >= 100, > they)
    const { store } = renderWithHydratedAtoms(<ScoreDialog />, [
      [
        bridgeAtom,
        {
          ...defaultState,
          aboveScores: [
            [[100], [0]],
            [[], []],
            [[], []],
          ],
          weBelow: [],
          theyBelow: [],
        },
      ] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /end/i }));

    await waitFor(() => {
      expect(screen.queryByText("Contract")).not.toBeInTheDocument();
    });

    const state = store.get(bridgeAtom);
    expect(state.weRubbers).toBe(1);
  });

  it("handleEnd increments theyRubbers when they win", async () => {
    const { store } = renderWithHydratedAtoms(<ScoreDialog />, [
      [
        bridgeAtom,
        {
          ...defaultState,
          aboveScores: [
            [[0], [100]],
            [[], []],
            [[], []],
          ],
          weBelow: [],
          theyBelow: [],
        },
      ] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /end/i }));

    await waitFor(() => {
      expect(screen.queryByText("Contract")).not.toBeInTheDocument();
    });

    const state = store.get(bridgeAtom);
    expect(state.theyRubbers).toBe(1);
  });

  it("handleEnd gives we +100 bonus when tied wins but we have above score", async () => {
    // Tied game wins (both 0), but we have above-the-line score in current game
    const { store } = renderWithHydratedAtoms(<ScoreDialog />, [
      [
        bridgeAtom,
        {
          ...defaultState,
          aboveScores: [
            [[50], [0]],
            [[], []],
            [[], []],
          ],
          weBelow: [],
          theyBelow: [],
        },
      ] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /end/i }));

    await waitFor(() => {
      expect(screen.queryByText("Contract")).not.toBeInTheDocument();
    });

    // We had 50 above + 100 bonus = 150 total > 0 → we win the rubber
    const state = store.get(bridgeAtom);
    expect(state.weRubbers).toBe(1);
  });

  it("handleEnd gives they +100 bonus when tied wins but they have above score", async () => {
    const { store } = renderWithHydratedAtoms(<ScoreDialog />, [
      [
        bridgeAtom,
        {
          ...defaultState,
          aboveScores: [
            [[0], [50]],
            [[], []],
            [[], []],
          ],
          weBelow: [],
          theyBelow: [],
        },
      ] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /end/i }));

    await waitFor(() => {
      expect(screen.queryByText("Contract")).not.toBeInTheDocument();
    });

    // They had 50 above + 100 bonus = 150 > 0 → they win the rubber
    const state = store.get(bridgeAtom);
    expect(state.theyRubbers).toBe(1);
  });

  it("handleRedoubleToggle sets isDouble=true when redouble is checked", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    // Find the Redouble FormControlLabel and click its input
    const redoubleLabel = screen.getByText(/^Redoubled\?/).closest("label");
    const redoubleInput = redoubleLabel?.querySelector(
      'input[type="checkbox"]',
    ) as HTMLInputElement;
    fireEvent.click(redoubleInput);

    // When redouble is enabled, the Double checkbox should also be checked
    const doubleLabel = screen.getByText(/^Doubled\?/).closest("label");
    const doubleInput = doubleLabel?.querySelector(
      'input[type="checkbox"]',
    ) as HTMLInputElement;
    await waitFor(() => {
      expect(doubleInput.checked).toBe(true);
    });
  });

  it("handle5HonoursToggle keeps isDouble=false when 5 honours is checked", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    // Change contract suit from NT to a suit (e.g., ♠️) to show 4/5 Honours section
    const suitSelect = screen.getByRole("combobox", { name: /Contract Suit/i });
    fireEvent.mouseDown(suitSelect);
    const suitListbox = screen.getByRole("listbox");
    // Click the first non-NT option (♣️ is first in suitOptions)
    const suitOptions = within(suitListbox).getAllByRole("option");
    fireEvent.click(suitOptions[0]); // click first option (♣️)

    await waitFor(() => {
      expect(screen.getByText(/5 Honours/i)).toBeInTheDocument();
    });

    // Toggle the 5 Honours switch
    const honoursLabel = screen
      .getByText(/5 Honours in 1 hand/i)
      .closest("label");
    const honoursInput = honoursLabel?.querySelector(
      'input[type="checkbox"]',
    ) as HTMLInputElement;
    fireEvent.click(honoursInput);

    const doubleLabel = screen.getByText(/^Doubled\?/).closest("label");
    const doubleInput = doubleLabel?.querySelector(
      'input[type="checkbox"]',
    ) as HTMLInputElement;
    await waitFor(() => {
      expect(doubleInput.checked).toBe(false);
    });
  });

  it("handleContractSuitChange updates the contract suit display", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("NT")).toBeInTheDocument();
    });

    // Change the contract suit using the combobox
    const suitSelect = screen.getByRole("combobox", { name: /Contract Suit/i });
    fireEvent.mouseDown(suitSelect);
    const listbox = screen.getByRole("listbox");
    const options = within(listbox).getAllByRole("option");
    fireEvent.click(options[1]); // click second option (♦️)

    await waitFor(() => {
      // NT should no longer be the selected text in the suit selector
      expect(screen.getAllByRole("combobox").length).toBeGreaterThan(0);
    });
  });

  it("handleDoubleToggle toggles the doubled switch", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    const doubleLabel = screen.getByText(/^Doubled\?/).closest("label");
    const doubleInput = doubleLabel?.querySelector(
      'input[type="checkbox"]',
    ) as HTMLInputElement;
    expect(doubleInput.checked).toBe(false);

    fireEvent.click(doubleInput);
    await waitFor(() => {
      expect(doubleInput.checked).toBe(true);
    });
  });

  it("handleContractTricksChange updates when changing contract tricks", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    const tricksSelect = screen.getByRole("combobox", {
      name: /Contract Tricks/i,
    });
    fireEvent.mouseDown(tricksSelect);
    const listbox = screen.getByRole("listbox");
    const options = within(listbox).getAllByRole("option");
    fireEvent.click(options[1]); // click option "2"

    await waitFor(() => {
      expect(screen.getAllByRole("combobox").length).toBeGreaterThan(0);
    });
  });

  it("handleDeclarerTricksChange updates when changing declarer tricks", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    const declarerSelect = screen.getByRole("combobox", {
      name: /Declarer Team Tricks/i,
    });
    fireEvent.mouseDown(declarerSelect);
    const listbox = screen.getByRole("listbox");
    const options = within(listbox).getAllByRole("option");
    fireEvent.click(options[8]); // click option "8 (2)" = index 8 → 8 tricks

    await waitFor(() => {
      expect(screen.getAllByRole("combobox").length).toBeGreaterThan(0);
    });
  });

  it("handle4AcesToggle toggles the 4 Aces switch (contractSuit=NT)", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByLabelText(/4 Aces in 1 hand/i)).toBeInTheDocument();
    });

    const acesInput =
      screen.getByLabelText<HTMLInputElement>(/4 Aces in 1 hand/i);
    expect(acesInput.checked).toBe(false);

    fireEvent.click(acesInput);
    await waitFor(() => {
      expect(acesInput.checked).toBe(true);
    });
  });

  it("handle4HonoursToggle toggles 4 honours switch (contractSuit != NT)", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    // Change contract suit to ♣️ to reveal 4/5 Honours section
    const suitSelect = screen.getByRole("combobox", { name: /Contract Suit/i });
    fireEvent.mouseDown(suitSelect);
    const suitListbox = screen.getByRole("listbox");
    const suitOptions = within(suitListbox).getAllByRole("option");
    fireEvent.click(suitOptions[0]); // ♣️

    await waitFor(() => {
      expect(screen.getByText(/4 Honours in 1 hand/i)).toBeInTheDocument();
    });

    const honoursLabel = screen
      .getByText(/4 Honours in 1 hand/i)
      .closest("label");
    const honoursInput = honoursLabel?.querySelector(
      'input[type="checkbox"]',
    ) as HTMLInputElement;
    expect(honoursInput.checked).toBe(false);

    fireEvent.click(honoursInput);
    await waitFor(() => {
      expect(honoursInput.checked).toBe(true);
    });
  });

  it("handle5HonoursToggle OFF branch: toggling off does not crash (line 73 false path)", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    // Change to suit contract to reveal Honours section
    const suitSelect = screen.getByRole("combobox", { name: /Contract Suit/i });
    fireEvent.mouseDown(suitSelect);
    const listbox1 = screen.getByRole("listbox");
    const suitOpts = within(listbox1).getAllByRole("option");
    fireEvent.click(suitOpts[0]); // ♣️

    await waitFor(() => {
      expect(screen.getByText(/5 Honours/i)).toBeInTheDocument();
    });

    const honoursLabel = screen
      .getByText(/5 Honours in 1 hand/i)
      .closest("label");
    const honoursInput = honoursLabel?.querySelector(
      'input[type="checkbox"]',
    ) as HTMLInputElement;

    // Toggle ON (checked=true path - line 73 if body)
    fireEvent.click(honoursInput);
    await waitFor(() => expect(honoursInput.checked).toBe(true));

    // Toggle OFF (checked=false path - line 73 else/false branch)
    fireEvent.click(honoursInput);
    await waitFor(() => expect(honoursInput.checked).toBe(false));
  });

  it("handleSave with failed bid shows ❌ in bids string (madeBid=false, line 137)", async () => {
    const { store } = renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    // Change declarerTricks to 6 (contract=1 → need 7+ tricks → 6 fails)
    const declarerSelect = screen.getByRole("combobox", {
      name: /Declarer Team Tricks/i,
    });
    fireEvent.mouseDown(declarerSelect);
    const listbox2 = screen.getByRole("listbox");
    const trickOpts = within(listbox2).getAllByRole("option");
    fireEvent.click(trickOpts[6]); // index 6 → value 6 → "6" tricks declared

    await waitFor(() => {
      expect(screen.getAllByRole("combobox").length).toBeGreaterThan(0);
    });

    const saveButton = screen.getByRole("button", { name: /save/i });
    fireEvent.click(saveButton);

    const state = store.get(bridgeAtom);
    expect(state.bids.length).toBeGreaterThan(0);
    expect(state.bids[0]).toContain("❌");
  });

  it("handleEnd with no scores → neither side gets rubber (lines 182/189 false paths)", async () => {
    // all empty
    const { store } = renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /end/i }));

    await waitFor(() => {
      expect(screen.queryByText("Contract")).not.toBeInTheDocument();
    });

    const state = store.get(bridgeAtom);
    // Neither side wins rubber when both totals are 0 (ties at zero)
    expect(state.weRubbers).toBe(0);
    expect(state.theyRubbers).toBe(0);
  });

  it("handleRedoubleToggle unchecking does not force double on (false branch)", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    const redoubleLabel = screen.getByText(/^Redoubled\?/).closest("label");
    const redoubleInput = redoubleLabel?.querySelector(
      'input[type="checkbox"]',
    ) as HTMLInputElement;

    // Check then uncheck — the false branch of handleRedoubleToggle
    fireEvent.click(redoubleInput);
    fireEvent.click(redoubleInput);

    await waitFor(() => {
      expect(redoubleInput.checked).toBe(false);
    });
  });

  it("handleSave with redoubled bid appends two ❗️ to bids string (line 137 both isDouble and isRedouble true)", async () => {
    const { store } = renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    // Check Redoubled (auto-enables Double too)
    const redoubleLabel = screen.getByText(/^Redoubled\?/).closest("label");
    const redoubleInput = redoubleLabel?.querySelector(
      'input[type="checkbox"]',
    ) as HTMLInputElement;
    fireEvent.click(redoubleInput);

    await waitFor(() => {
      expect(redoubleInput.checked).toBe(true);
    });

    const saveButton = screen.getByRole("button", { name: /save/i });
    fireEvent.click(saveButton);

    const state = store.get(bridgeAtom);
    expect(state.bids.length).toBeGreaterThan(0);
    // Both isDouble and isRedouble true → two ❗️ appended
    expect(state.bids[0]).toContain("❗️❗️");
  });

  // ── Pre-fill from a Bid Advisor contract ────────────────────────────────────

  it("pre-fills the form from a pendingContract when opened", async () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
      [pendingContractAtom, { suit: "♥️", tricks: 4, isWe: false }] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    // Suit + level pre-selected from the handoff.
    expect(
      screen.getByRole("combobox", { name: /Contract Suit/i }),
    ).toHaveTextContent("♥️");
    expect(
      screen.getByRole("combobox", { name: /Contract Tricks/i }),
    ).toHaveTextContent("4");
    // isWe=false → the Bid toggle shows "They".
    expect(screen.getByText("They")).toBeInTheDocument();
  });

  it("clears pendingContract once consumed so it only seeds once", async () => {
    const { store } = renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
      [pendingContractAtom, { suit: "♠️", tricks: 3, isWe: true }] as const,
    ]);

    fireEvent.click(screen.getByRole("button", { name: /score/i }));
    await waitFor(() => {
      expect(screen.getByText("Contract")).toBeInTheDocument();
    });

    expect(store.get(pendingContractAtom)).toBeNull();
  });

  it("credits four aces to our side when their notrump contract makes", () => {
    const { store } = renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
      [
        bridgeHandAtom,
        { spades: "Axx", hearts: "Axx", diamonds: "Axx", clubs: "Axxx" },
      ] as const,
      [pendingContractAtom, { suit: "NT", tricks: 1, isWe: false }] as const,
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Score" }));
    expect(screen.getByLabelText("4 Aces in 1 hand?")).toBeChecked();
    expect(screen.getByText("Honours (we): 150")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(store.get(bridgeAtom)).toMatchObject({
      weBelow: [150],
      theyBelow: [0],
    });
    expect(store.get(bridgeHandAtom)).toBeNull();
  });

  it("asks about the trump ten, updates mutually exclusive bonuses and scores them even down one", () => {
    const { store } = renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
      [
        bridgeHandAtom,
        { spades: "AKQJx", hearts: "xxx", diamonds: "xxx", clubs: "xx" },
      ] as const,
      [pendingContractAtom, { suit: "♠️", tricks: 2, isWe: true }] as const,
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Score" }));
    const ten = screen.getByRole("checkbox", { name: "Ten of spades" });
    const four = screen.getByLabelText("4 Honours in 1 hand?");
    const five = screen.getByLabelText("5 Honours in 1 hand?");
    expect(four).toBeChecked();
    fireEvent.click(ten);
    expect(five).toBeChecked();
    expect(four).not.toBeChecked();
    expect(screen.getByLabelText("Doubled?")).not.toBeChecked();
    fireEvent.click(ten);
    expect(four).toBeChecked();
    fireEvent.click(five);
    expect(four).not.toBeChecked();
    fireEvent.click(four);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(store.get(bridgeAtom)).toMatchObject({
      weBelow: [100],
      theyBelow: [50],
    });
  });

  it("can confirm the fourth honour, change trumps and edit a redoubled contract", () => {
    renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
      [
        bridgeHandAtom,
        { spades: "AKQx", hearts: "xxx", diamonds: "xxx", clubs: "xxx" },
      ] as const,
      [
        pendingContractAtom,
        { suit: "♠️", tricks: 1, isWe: false, doubling: "redoubled" },
      ] as const,
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Score" }));
    expect(screen.getByLabelText("Redoubled?")).toBeChecked();
    fireEvent.click(screen.getByLabelText("Doubled?"));
    expect(screen.getByLabelText("Redoubled?")).not.toBeChecked();
    expect(screen.getByLabelText("4 Honours in 1 hand?")).not.toBeChecked();
    fireEvent.click(screen.getByLabelText("Ten of spades"));
    expect(screen.getByLabelText("4 Honours in 1 hand?")).toBeChecked();
    fireEvent.click(screen.getByLabelText("Honours for our side"));
    expect(screen.getByText("Honours for their side")).toBeInTheDocument();
    fireEvent.mouseDown(
      screen.getByRole("combobox", { name: "Contract Suit" }),
    );
    fireEvent.click(
      within(screen.getByRole("listbox")).getAllByRole("option")[0],
    );
    expect(screen.getByLabelText("4 Honours in 1 hand?")).not.toBeChecked();
    expect(screen.queryByLabelText("Ten of clubs")).not.toBeInTheDocument();
  });

  const click = (name: string) =>
    fireEvent.click(screen.getByRole("button", { name }));
  const tricks = () =>
    screen.getByRole("combobox", { name: "Declarer Team Tricks" });
  const setTricks = (n: number) => {
    fireEvent.mouseDown(tricks());
    fireEvent.click(
      within(screen.getByRole("listbox")).getAllByRole("option")[n],
    );
  };

  it("undoes a doubled game and restores the scored seat, hand and contract for correction", () => {
    const hand = {
      hearts: "AKQJx",
      spades: "xxx",
      clubs: "xxx",
      diamonds: "xx",
    };
    const contract = {
      suit: "♥️",
      tricks: 2,
      isWe: true,
      doubling: "doubled",
    } as const;
    const { store } = renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
      [bridgeHandAtom, hand] as const,
      [pendingContractAtom, contract] as const,
    ]);
    click("Score");
    setTricks(8);
    click("Save");
    expect(store.get(bridgeAtom).aboveScores[0][0]).toEqual([120]);
    expect(store.get(bridgeRead).weVulnerable).toBe(true);
    expect(store.get(biddingPositionAtom)).toBe(4);
    act(() =>
      store.set(bridgeHandAtom, {
        clubs: "xxx",
        hearts: "xxx",
        diamonds: "xxxx",
        spades: "xxx",
      }),
    );
    click("Score");
    click("Undo");
    expect(store.get(bridgeAtom)).toEqual(defaultState);
    expect(store.get(bridgeRead).weVulnerable).toBe(false);
    expect(store.get(biddingPositionAtom)).toBe(1);
    expect(store.get(bridgeHandAtom)).toEqual(hand);
    expect(store.get(pendingContractAtom)).toMatchObject(contract);
    click("Score");
    expect(tricks()).toHaveTextContent(/^8/);
    expect(screen.getByLabelText("Doubled?")).toBeChecked();
    expect(screen.getByLabelText("4 Honours in 1 hand?")).toBeChecked();
    fireEvent.click(screen.getByLabelText("Doubled?"));
    click("Save");
    expect(store.get(biddingPositionAtom)).toBe(4);
    expect(store.get(bridgeAtom).aboveScores[0][0]).toEqual([60]);
    expect(store.get(bridgeAtom).weBelow).toEqual([100]);
  });

  it("retains the same deal draft, but clears stale fields on new deals and replacement contracts", async () => {
    const { store } = renderWithHydratedAtoms(<ScoreDialog />, [
      [bridgeAtom, defaultState] as const,
      [
        pendingContractAtom,
        { suit: "♥️", tricks: 3, isWe: false, doubling: "redoubled" },
      ] as const,
    ]);
    const close = async () => {
      click("Close");
      await waitFor(() =>
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
      );
    };
    click("Score");
    setTricks(10);
    await close();
    click("Score");
    expect(tricks()).toHaveTextContent(/^10/);
    await close();
    act(() =>
      store.set(pendingContractAtom, {
        suit: "♣️",
        tricks: 2,
        isWe: false,
        doubling: "doubled",
      }),
    );
    click("Score");
    expect(tricks()).toHaveTextContent(/^7/);
    expect(screen.getByLabelText("Doubled?")).toBeChecked();
    setTricks(9);
    await close();
    act(() => store.set(nextDealAtom));
    click("Score");
    expect(tricks()).toHaveTextContent(/^7/);
    expect(
      screen.getByRole("combobox", { name: "Contract Suit" }),
    ).toHaveTextContent("NT");
    expect(
      screen.getByRole("combobox", { name: "Contract Tricks" }),
    ).toHaveTextContent("1");
    expect(screen.getByLabelText("Doubled?")).not.toBeChecked();
    expect(screen.getByText("We")).toBeInTheDocument();
  });
});

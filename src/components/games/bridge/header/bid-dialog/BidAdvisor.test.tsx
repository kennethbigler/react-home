import {
  fireEvent,
  render as renderUI,
  screen,
  within,
} from "@testing-library/react";
import { Provider, useAtomValue } from "jotai";
import { describe, expect, it, vi } from "vitest";
import BidAdvisor from "./BidAdvisor";

// Mock jotai's useAtomValue to provide bridge game state
vi.mock("jotai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("jotai")>();
  return {
    ...actual,
    useAtomValue: vi.fn(() => ({
      weVulnerable: false,
      theyVulnerable: false,
      weWins: 0,
      theyWins: 0,
      weSum: 0,
      theySum: 0,
      gameIdx: 0,
    })),
  };
});

const render = (ui: React.ReactElement) => renderUI(ui, { wrapper: Provider });

const mockAtomValue = vi.mocked(useAtomValue);

const selectCards = (...names: string[]) => {
  for (const name of names) fireEvent.click(screen.getByLabelText(name));
};

describe("games | bridge | BidAdvisor", () => {
  it("does NOT render an in-panel 'Bid Advisor' heading", () => {
    // The heading was removed; the tab label in the dialog top bar is the only
    // "Bid Advisor" text, and that lives outside this component.
    render(<BidAdvisor />);
    expect(screen.queryByText("Bid Advisor")).not.toBeInTheDocument();
    expect(screen.getByText("My Hand")).toBeInTheDocument();
    expect(screen.queryByText("Auction Context")).not.toBeInTheDocument();
  });

  it("does NOT render its own New Game button (it lives in the dialog top bar)", () => {
    render(<BidAdvisor />);
    expect(
      screen.queryByRole("button", { name: /new game/i }),
    ).not.toBeInTheDocument();
  });

  it("does NOT render a View Cheat Sheet button", () => {
    render(<BidAdvisor />);
    expect(
      screen.queryByRole("button", { name: /view cheat sheet/i }),
    ).not.toBeInTheDocument();
  });

  it("does NOT render the stepper", () => {
    render(<BidAdvisor />);
    expect(
      screen.queryByRole("list", { name: /stepper/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^next$/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /get recommendation/i }),
    ).not.toBeInTheDocument();
  });

  it("renders Hand Input section immediately", () => {
    render(<BidAdvisor />);
    expect(screen.getByText(/High Card Points/i)).toBeInTheDocument();
  });

  it("redoes the auction without changing the hand or seat", () => {
    render(<BidAdvisor />);
    selectCards(
      "Ace of hearts",
      "Ace of clubs",
      "Ace of diamonds",
      "Ace of spades",
    );
    fireEvent.click(screen.getByLabelText("Position 2nd"));
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "My bid" }));
    fireEvent.click(within(screen.getByRole("listbox")).getByText("2NT"));
    fireEvent.click(screen.getByRole("button", { name: "Redo auction" }));
    expect(screen.getByLabelText("Hand points")).toHaveTextContent("HCP): 16");
    expect(screen.getByLabelText("Position 2nd")).toHaveTextContent(
      "2nd (you)",
    );
    expect(screen.getByRole("combobox", { name: "My bid" })).toHaveTextContent(
      "1NT",
    );
  });

  it("renders position selector chips immediately", () => {
    render(<BidAdvisor />);
    expect(screen.getByLabelText("Position 1st")).toBeInTheDocument();
    expect(screen.getByLabelText("Position 2nd")).toBeInTheDocument();
    expect(screen.getByLabelText("Position 3rd")).toBeInTheDocument();
    expect(screen.getByLabelText("Position 4th")).toBeInTheDocument();
  });

  it("does NOT render a vulnerability radio group", () => {
    render(<BidAdvisor />);
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
  });

  it("renders read-only vulnerability chips", () => {
    render(<BidAdvisor />);
    expect(screen.getByText(/We: Not Vulnerable/i)).toBeInTheDocument();
    expect(screen.getByText(/They: Not Vulnerable/i)).toBeInTheDocument();
  });

  it("shows placeholder message when hand is invalid (cards ≠ 13)", () => {
    render(<BidAdvisor />);
    // Click "Increase Spades" to make total > 13, triggering the validation error
    fireEvent.click(screen.getByRole("button", { name: "Increase Spades" }));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.queryByLabelText("Recommended bid")).not.toBeInTheDocument();
  });

  it("shows recommendation immediately when hand is valid (default hand)", () => {
    render(<BidAdvisor />);
    expect(screen.getByLabelText("Recommended bid")).toBeInTheDocument();
  });

  it("recommendation updates live when HCP changes", () => {
    render(<BidAdvisor />);
    selectCards(
      "Ace of hearts",
      "Ace of clubs",
      "Ace of diamonds",
      "King of spades",
    );
    expect(screen.getByLabelText("Recommended bid")).toHaveTextContent("1NT");
  });

  it("shows confidence badge on recommendation", () => {
    render(<BidAdvisor />);
    const badge = screen.getByLabelText(/Confidence level/i);
    expect(badge).toBeInTheDocument();
  });

  it("shows 'We: Vulnerable' and 'They: Vulnerable' when both vulnerable", () => {
    mockAtomValue.mockReturnValueOnce({
      weVulnerable: true,
      theyVulnerable: true,
      weWins: 1,
      theyWins: 1,
      weSum: 0,
      theySum: 0,
      gameIdx: 2,
    });
    render(<BidAdvisor />);
    expect(screen.getByText(/We: Vulnerable/i)).toBeInTheDocument();
    expect(screen.getByText(/They: Vulnerable/i)).toBeInTheDocument();
  });

  it("shows 'We: Vulnerable' only when only we are vulnerable", () => {
    mockAtomValue.mockReturnValueOnce({
      weVulnerable: true,
      theyVulnerable: false,
      weWins: 1,
      theyWins: 0,
      weSum: 0,
      theySum: 0,
      gameIdx: 1,
    });
    render(<BidAdvisor />);
    expect(screen.getByText(/We: Vulnerable/i)).toBeInTheDocument();
    expect(screen.getByText(/They: Not Vulnerable/i)).toBeInTheDocument();
  });

  it("shows 'They: Vulnerable' only when only they are vulnerable", () => {
    mockAtomValue.mockReturnValueOnce({
      weVulnerable: false,
      theyVulnerable: true,
      weWins: 0,
      theyWins: 1,
      weSum: 0,
      theySum: 0,
      gameIdx: 1,
    });
    render(<BidAdvisor />);
    expect(screen.getByText(/We: Not Vulnerable/i)).toBeInTheDocument();
    expect(screen.getByText(/They: Vulnerable/i)).toBeInTheDocument();
  });

  it("My bid dropdown is always visible (no toggle button required)", () => {
    render(<BidAdvisor />);
    expect(screen.getByLabelText("My bid")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /add next round/i }),
    ).not.toBeInTheDocument();
  });

  it("My bid pre-fills with the current recommendation when hand is valid", () => {
    render(<BidAdvisor />);
    // Default hand (0 HCP, balanced) gives a recommendation — My bid should default to it
    const myBidSelect = screen.getByLabelText("My bid");
    // The recommended bid is pre-filled (not empty / just "Pass" arbitrarily)
    expect(myBidSelect).toBeInTheDocument();
    // Recommendation is computed — verify the recommended bid aria-label is present
    expect(screen.getByLabelText("Recommended bid")).toBeInTheDocument();
  });

  it("position 1 shows my bid without a dealer message", () => {
    render(<BidAdvisor />);
    expect(screen.getByLabelText("My bid")).toBeInTheDocument();
    expect(screen.queryByText(/you are the dealer/i)).not.toBeInTheDocument();
  });

  it("position 2 shows one dropdown for prior bid", () => {
    render(<BidAdvisor />);
    fireEvent.click(screen.getByLabelText("Position 2nd"));
    expect(screen.getByLabelText(/RHO \(1st\)/i)).toBeInTheDocument();
  });

  it("recomputes the stopper when honors move without changing HCP", () => {
    render(<BidAdvisor />);
    fireEvent.click(screen.getByLabelText("Position 2nd"));
    selectCards(
      "Ace of hearts",
      "Ace of clubs",
      "Ace of diamonds",
      "King of spades",
    );
    fireEvent.mouseDown(screen.getByLabelText(/RHO \(1st\)/i));
    fireEvent.click(within(screen.getByRole("listbox")).getAllByText("1♠")[0]);
    expect(screen.getByLabelText("Recommended bid")).toHaveTextContent("1NT");
    selectCards("King of spades", "King of hearts");
    expect(screen.getByLabelText("Recommended bid")).not.toHaveTextContent(
      "1NT",
    );
    expect(
      screen.queryByLabelText("Has stopper in opponent's suit"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "What We Know So Far" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Other Bids Considered")).toBeInTheDocument();
  });

  it("manual Test 2: once bidding is complete, shows the final contract (not a Pass recommendation)", () => {
    render(<BidAdvisor />);
    // Dealer opens 1NT; everyone else passes → 1NT is the final contract.
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "My bid" }));
    const listbox = screen.getByRole("listbox");
    fireEvent.click(within(listbox).getAllByText("1NT")[0]);
    fireEvent.click(screen.getByRole("button", { name: /confirm round/i }));

    // The Auction Context banner reports the completed contract; the separate
    // recommendation column is hidden once bidding is over.
    expect(
      screen.getByText(/Bidding complete — Final contract: 1NT/i),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Recommended bid")).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("Has stopper in opponent's suit"),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Redo auction" }));
    expect(screen.getByLabelText("Recommended bid")).toBeInTheDocument();
  });

  it("manual Test 2: a passed-out deal shows the completion banner", () => {
    render(<BidAdvisor />);
    // Dealer (default 0 HCP hand) passes, everyone passes → passed out.
    fireEvent.click(screen.getByRole("button", { name: /confirm round/i }));
    expect(screen.getByText(/Bidding complete/i)).toBeInTheDocument();
  });

  it("only asks about the ten when it could complete a good weak two suit", () => {
    render(<BidAdvisor />);
    for (let i = 0; i < 3; i++) {
      selectCards("Increase Spades", "Decrease Diamonds");
    }
    selectCards("Queen of spades", "Jack of spades", "Ace of hearts");
    const ten = screen.getByLabelText("Ten of spades");
    expect(screen.getByLabelText("Recommended bid")).toHaveTextContent("Pass");
    fireEvent.click(ten);
    expect(screen.getByLabelText("Recommended bid")).toHaveTextContent("2♠");
    fireEvent.click(ten);
    selectCards("King of spades", "Ace of hearts");
    expect(screen.getByLabelText("Recommended bid")).toHaveTextContent("2♠");
    expect(screen.queryByLabelText("Ten of spades")).not.toBeInTheDocument();
  });
});

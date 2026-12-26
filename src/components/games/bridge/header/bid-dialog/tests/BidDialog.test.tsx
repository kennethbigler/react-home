import { describe, it, expect } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { renderWithHydratedAtoms } from "@/test-utils/renderWithHydratedAtoms";
import ScoreDialog from "../../score-dialog/ScoreDialog";
import BidDialog from "../BidDialog";

describe("games | bridge | BidDialog", () => {
  it("renders bid dialog button", () => {
    render(<BidDialog />);

    // InfoPopup should create a button with the title
    expect(screen.getByRole("button", { name: /bid/i })).toBeInTheDocument();
  });

  it("opens dialog when button is clicked", async () => {
    render(<BidDialog />);

    // Open the dialog
    fireEvent.click(screen.getByRole("button", { name: /bid/i }));

    await waitFor(() => {
      // Check that the dialog is open with the title
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: /bid/i, level: 2 }),
      ).toBeInTheDocument();
    });
  });

  it("displays BiddingTable content when opened", async () => {
    render(<BidDialog />);

    fireEvent.click(screen.getByRole("button", { name: /bid/i }));

    await waitFor(() => {
      // Switch to the Cheat Sheet tab (tab index 1)
      const cheatSheetTab = screen.getByRole("tab", { name: /cheat sheet/i });
      fireEvent.click(cheatSheetTab);
    });

    await waitFor(() => {
      // Check for main table structure - BiddingTable renders two tables
      const tables = screen.getAllByRole("table");
      expect(tables.length).toBe(2);

      // Check for main section headers from all three sub-components
      const openingBidsHeadings = screen.getAllByRole("heading", {
        name: /opening bids/i,
      });
      expect(openingBidsHeadings.length).toBeGreaterThanOrEqual(1);

      const respondingBidsHeadings = screen.getAllByRole("heading", {
        name: /responding bids/i,
      });
      expect(respondingBidsHeadings.length).toBeGreaterThanOrEqual(1);
    });
  });

  it("displays balanced hands section content", async () => {
    render(<BidDialog />);

    fireEvent.click(screen.getByRole("button", { name: /bid/i }));

    await waitFor(() => {
      fireEvent.click(screen.getByRole("tab", { name: /cheat sheet/i }));
    });

    await waitFor(() => {
      // Balanced Hands section content - appears multiple places, use getAllByText
      const balancedTexts = screen.getAllByText(/balanced hands/i);
      expect(balancedTexts.length).toBeGreaterThanOrEqual(1);
      // Check for multiple point ranges that exist
      const pointRanges = screen.getAllByText(/12-14/);
      expect(pointRanges.length).toBeGreaterThanOrEqual(1);
    });
  });

  it("displays unbalanced hands section content", async () => {
    render(<BidDialog />);

    fireEvent.click(screen.getByRole("button", { name: /bid/i }));

    await waitFor(() => {
      fireEvent.click(screen.getByRole("tab", { name: /cheat sheet/i }));
    });

    await waitFor(() => {
      // Unbalanced Hands section content
      expect(screen.getByText(/unbalanced hands/i)).toBeInTheDocument();
    });
  });

  it("displays overcalls section content", async () => {
    render(<BidDialog />);

    fireEvent.click(screen.getByRole("button", { name: /bid/i }));

    await waitFor(() => {
      fireEvent.click(screen.getByRole("tab", { name: /cheat sheet/i }));
    });

    await waitFor(() => {
      // Overcalls section content
      expect(
        screen.getByRole("heading", { name: /^overcalls$/i }),
      ).toBeInTheDocument();
    });
  });

  it("displays external link to nofearbridge.com", async () => {
    render(<BidDialog />);

    fireEvent.click(screen.getByRole("button", { name: /bid/i }));

    await waitFor(() => {
      fireEvent.click(screen.getByRole("tab", { name: /cheat sheet/i }));
    });

    await waitFor(() => {
      const link = screen.getByRole("link", { name: /nofearbridge\.com/i });
      expect(link).toBeInTheDocument();
      expect(link).toHaveAttribute("href", "https://www.nofearbridge.com");
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    });
  });

  it("Cheat Sheet tab is directly accessible from the tab bar", async () => {
    render(<BidDialog />);

    // Open the dialog
    fireEvent.click(screen.getByRole("button", { name: /bid/i }));

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    // Bid Advisor tab is shown by default
    expect(screen.getByRole("tab", { name: /bid advisor/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    // Click Cheat Sheet tab directly
    fireEvent.click(screen.getByRole("tab", { name: /cheat sheet/i }));

    await waitFor(() => {
      expect(screen.getByRole("tab", { name: /cheat sheet/i })).toHaveAttribute(
        "aria-selected",
        "true",
      );
    });
  });

  it("does NOT show a View Cheat Sheet button inside the Bid Advisor", async () => {
    render(<BidDialog />);
    fireEvent.click(screen.getByRole("button", { name: /bid/i }));

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    expect(
      screen.queryByRole("button", { name: /view cheat sheet/i }),
    ).not.toBeInTheDocument();
  });

  it("shows the New Game button in the always-visible top bar", async () => {
    render(<BidDialog />);
    fireEvent.click(screen.getByRole("button", { name: /bid/i }));

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    expect(
      screen.getByRole("button", { name: /new game/i }),
    ).toBeInTheDocument();
  });

  it("New Game (top bar) resets the Bid Advisor hand to defaults", async () => {
    render(<BidDialog />);
    fireEvent.click(screen.getByRole("button", { name: /bid/i }));

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText("Ace of hearts"));
    expect(screen.getByLabelText("Ace of hearts")).toBeChecked();

    fireEvent.click(screen.getByRole("button", { name: "Value" }));
    fireEvent.click(screen.getByRole("button", { name: /new game/i }));
    expect(screen.getByRole("button", { name: "Value" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "Hand" }));

    await waitFor(() => {
      // Remounted BidAdvisor → HCP back to the default 0
      expect(screen.getByLabelText("Ace of hearts")).not.toBeChecked();
    });
  });

  it("moves back from the selected seat on New Game and wraps after first", () => {
    render(<BidDialog />);
    fireEvent.click(screen.getByRole("button", { name: "Bid" }));
    fireEvent.click(screen.getByLabelText("Position 2nd"));
    const newGame = screen.getByRole("button", { name: /new game/i });
    for (const seat of ["1st", "4th", "3rd", "2nd"]) {
      fireEvent.click(newGame);
      expect(screen.getByLabelText(`Position ${seat}`)).toHaveTextContent(
        `${seat} (you)`,
      );
    }
  });

  it("moves the bid position back once on Score Save and leaves it alone on Close", async () => {
    renderWithHydratedAtoms(
      <>
        <BidDialog />
        <ScoreDialog />
      </>,
    );
    for (const action of ["Close", "Save"]) {
      fireEvent.click(screen.getByRole("button", { name: "Score" }));
      fireEvent.click(screen.getByRole("button", { name: action }));
      await waitFor(() =>
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
      );
    }
    fireEvent.click(screen.getByRole("button", { name: "Bid" }));
    expect(screen.getByLabelText("Position 4th")).toHaveTextContent(
      "4th (you)",
    );
  });

  it("ignores backdrop clicks but still closes on Escape", async () => {
    render(<BidDialog />);
    fireEvent.click(screen.getByRole("button", { name: "Bid" }));
    const dialog = screen.getByRole("dialog");
    const backdrop = dialog.parentElement!;
    fireEvent.mouseDown(backdrop);
    fireEvent.click(backdrop);
    expect(screen.getByRole("dialog")).toBeVisible();
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("shares a valid hand with Score even without a recorded auction", async () => {
    renderWithHydratedAtoms(
      <>
        <BidDialog />
        <ScoreDialog />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Bid" }));
    for (const suit of ["hearts", "diamonds", "spades", "clubs"])
      fireEvent.click(screen.getByLabelText("Ace of " + suit));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Score" }));
    expect(screen.getByLabelText("4 Aces in 1 hand?")).toBeChecked();
  });
});

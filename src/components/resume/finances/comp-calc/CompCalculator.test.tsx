import { render, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import CompCalculator from "./CompCalculator";

describe("resume | comp-calc | CompCalculator", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows a warning alert when there are no entries", () => {
    render(<CompCalculator />);

    expect(
      screen.getByText("Add a comp entry to see compensation data."),
    ).toBeInTheDocument();
  });

  it("renders as expected", async () => {
    render(<CompCalculator />);

    expect(screen.getByRole("button", { name: "+ Entry" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Stock" })).toBeInTheDocument();
    expect(
      screen.getByText("Add a comp entry to see compensation data."),
    ).toBeInTheDocument();

    // open entry modal
    expect(screen.queryByText("New Comp Entry")).toBeNull();
    fireEvent.click(screen.getByText("+ Entry"));
    expect(screen.getByText("New Comp Entry")).toBeInTheDocument();
    // enter info
    expect(screen.queryByText("TSLA")).toBeNull();
    fireEvent.change(screen.getByLabelText("Salary"), {
      target: { value: 10000 },
    });
    fireEvent.change(screen.getByLabelText("Stock Ticker"), {
      target: { value: "TSLA" },
    });
    fireEvent.click(screen.getByText("Add"));
    await waitFor(() => expect(screen.queryByText("Add")).toBeNull());
    expect(screen.getByText("Salary: $10,000.00")).toBeInTheDocument();
    expect(
      screen.getByText("* values use the latest stock price shown above."),
    ).toBeInTheDocument();

    // open edit entry modal
    expect(screen.queryByText("Edit Comp Entry")).toBeNull();
    fireEvent.click(screen.getByText("Salary: $10,000.00"));
    expect(screen.getByText("Edit Comp Entry")).toBeInTheDocument();
    // enter info
    fireEvent.change(screen.getByLabelText("Grant Quantity"), {
      target: { value: 1 },
    });
    fireEvent.click(screen.getByText("Update"));
    await waitFor(() => expect(screen.queryByText("Update")).toBeNull());
    expect(screen.getByText("TSLA")).toBeInTheDocument();

    // open stock modal
    expect(screen.queryByText("New Stock Entry")).toBeNull();
    fireEvent.click(screen.getByText("+ Stock"));
    expect(screen.getByText("New Stock Entry")).toBeInTheDocument();
    // enter info
    expect(screen.queryByText("TSLA: $666.00")).toBeNull();
    fireEvent.change(screen.getByLabelText("Stock"), {
      target: { value: "TSLA" },
    });
    fireEvent.change(screen.getByLabelText("Price Now"), {
      target: { value: 666 },
    });
    fireEvent.mouseDown(screen.getByLabelText("Color (Optional)"));
    fireEvent.click(screen.getByRole("option", { name: "Error" }));
    fireEvent.click(screen.getByText("Add"));
    await waitFor(() => expect(screen.queryByText("Add")).toBeNull());
    expect(screen.getByText("TSLA: $666.00")).toBeInTheDocument();
    // chip uses the selected color
    expect(
      screen.getByRole("button", { name: "Edit TSLA: $666.00" }),
    ).toHaveClass("MuiChip-colorError");

    // open edit stock modal
    expect(screen.queryByText("Edit Stock Entry")).toBeNull();
    fireEvent.click(screen.getByText("TSLA: $666.00"));
    expect(screen.getByText("Edit Stock Entry")).toBeInTheDocument();
    // enter info
    expect(screen.queryByText("TSLA: $665.00")).toBeNull();
    fireEvent.change(screen.getByLabelText("Price Now"), {
      target: { value: 665 },
    });
    fireEvent.click(screen.getByText("Update"));
    await waitFor(() => expect(screen.queryByText("Update")).toBeNull());
    expect(screen.getByText("TSLA: $665.00")).toBeInTheDocument();
    expect(screen.queryByText("TSLA: $666.00")).toBeNull();

    // rename stock without retaining the old ticker
    fireEvent.click(screen.getByText("TSLA: $665.00"));
    fireEvent.change(screen.getByLabelText("Stock"), {
      target: { value: "AAPL" },
    });
    fireEvent.click(screen.getByText("Update"));
    await waitFor(() => expect(screen.queryByText("Update")).toBeNull());
    expect(screen.getByText("AAPL: $665.00")).toBeInTheDocument();
    expect(screen.queryByText("TSLA: $665.00")).toBeNull();

    // open edit stock modal
    fireEvent.click(screen.getByText("AAPL: $665.00"));
    expect(screen.getByText("Edit Stock Entry")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete stock entry" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete entry" }));
    await waitFor(() => expect(screen.queryByText("AAPL: $665.00")).toBeNull());

    // delete comp entry
    fireEvent.click(screen.getByText("Salary: $10,000.00"));
    expect(screen.getByText("Edit Comp Entry")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete entry" }));
    await waitFor(() =>
      expect(screen.queryByText("Salary: $10,000.00")).toBeNull(),
    );
  });
});

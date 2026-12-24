import { render, screen, fireEvent } from "@testing-library/react";
import { vi } from "vitest";
import Card from "./Card";

describe("games | game-table | Card", () => {
  it("leaves a 2px transparent gap around a poker discard", () => {
    render(
      <Card cardNo={1} dropped handNo={2} name="K" playerNo={3} suit="O" />,
    );

    expect(screen.getByText("KO")).toBeInTheDocument();
    expect(screen.getByText("O")).toBeInTheDocument();
    const card = screen.getByRole("button", { pressed: true });
    expect(card.querySelector('[aria-hidden="true"]')).toHaveStyle({
      inset: "-5px",
      borderWidth: "3px",
      borderStyle: "solid",
    });
    expect(card).toHaveStyle({
      backgroundColor: "rgb(255, 205, 210)",
    });
  });

  it("calls cardHandler with correct args when clicked (line 28 true branch)", () => {
    const handler = vi.fn();
    render(
      <Card
        cardNo={2}
        dropped={false}
        handNo={1}
        name="A"
        playerNo={0}
        suit="♠"
        cardHandler={handler}
      />,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(handler).toHaveBeenCalledWith(0, 1, 2);
  });

  it("toggles a visible border and pressed state on blackjack cards", () => {
    render(
      <Card
        cardNo={0}
        dropped={false}
        handNo={0}
        name="2"
        playerNo={1}
        suit="♣"
      />,
    );
    const card = screen.getByRole("button", { pressed: false });
    fireEvent.click(card);
    expect(card).toHaveAttribute("aria-pressed", "true");
    expect(card.querySelector('[aria-hidden="true"]')).toHaveStyle({
      inset: "0",
      borderWidth: "3px",
      borderStyle: "solid",
    });
    fireEvent.click(card);
    expect(card).toHaveAttribute("aria-pressed", "false");
  });
});

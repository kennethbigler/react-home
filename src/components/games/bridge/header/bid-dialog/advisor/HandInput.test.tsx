import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import HandInput from "./HandInput";
import { evaluateHoldings, type Holdings } from "./bidding/holdings";
import { deriveSituation } from "./bidding/derive-situation";

const context = deriveSituation(
  { myPosition: 1, completedRounds: [], currentRound: {} },
  "none",
);
function Editor() {
  const [cards, setCards] = useState<Holdings>({
    spades: "xxxx",
    hearts: "xxx",
    diamonds: "xxx",
    clubs: "xxx",
  });
  return (
    <HandInput
      cards={cards}
      hand={evaluateHoldings(cards, context)}
      onChange={setCards}
    />
  );
}

describe("games | bridge | HandInput", () => {
  it("renders 16 named checkboxes with points calculated from the selected cards", () => {
    render(<Editor />);
    expect(screen.getAllByRole("checkbox")).toHaveLength(16);
    expect(
      screen
        .getAllByRole("checkbox", { name: /of spades/ })
        .map((card) => card.getAttribute("aria-label")),
    ).toEqual([
      "Ace of spades",
      "King of spades",
      "Queen of spades",
      "Jack of spades",
    ]);
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
    const status = screen.getByLabelText("Hand points");
    for (const [rank, total] of [
      ["Jack", 1],
      ["Queen", 3],
      ["King", 6],
      ["Ace", 10],
    ]) {
      const card = screen.getByRole("checkbox", { name: rank + " of spades" });
      fireEvent.click(card);
      expect(card).toBeChecked();
      expect(status).toHaveTextContent("HCP): " + total);
    }
    expect(screen.getByLabelText("Decrease Spades")).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Increase Spades"));
    expect(status).toHaveTextContent("TP): 11");
    expect(screen.getByRole("alert")).toHaveTextContent("currently 14");
    fireEvent.click(screen.getByLabelText("Decrease Spades"));
    fireEvent.click(screen.getByLabelText("King of spades"));
    expect(status).toHaveTextContent("HCP): 7");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  it("shows the weak-two inquiry valuation separately from ordinary length points", () => {
    const cards = {
      spades: "x",
      hearts: "AKJxx",
      diamonds: "xx",
      clubs: "KQxxx",
    };
    const props = {
      cards,
      hand: evaluateHoldings(cards, context),
      onChange: () => undefined,
    };
    const { rerender } = render(<HandInput {...props} weakTwoSuit="spades" />);
    expect(screen.getByLabelText("Hand points")).toHaveTextContent(
      "2NT inquiry points: 13",
    );
    rerender(<HandInput {...props} />);
    expect(screen.getByLabelText("Hand points")).toHaveTextContent("TP): 15");
  });
  it("switches order without moving honors or counts", () => {
    render(<Editor />);
    const order = () =>
      screen
        .getAllByRole("group")
        .map((el) => el.getAttribute("aria-label"))
        .filter((label) => label !== "Suit order");
    fireEvent.click(screen.getByLabelText("Ace of spades"));
    const original = ["Spades", "Hearts", "Clubs", "Diamonds"];
    expect(order()).toEqual(original);
    fireEvent.click(screen.getByRole("button", { name: "Value" }));
    expect(order()).toEqual(["Clubs", "Diamonds", "Hearts", "Spades"]);
    expect(screen.getByLabelText("Ace of spades")).toBeChecked();
    expect(screen.getByLabelText("Spades count")).toHaveTextContent("4");
    fireEvent.click(screen.getByRole("button", { name: "Hand" }));
    expect(order()).toEqual(original);
  });
  it("adds a card if a suit has no low cards left and stops at thirteen", () => {
    render(<Editor />);
    const minus = screen.getByLabelText("Decrease Hearts");
    for (let i = 0; i < 3; i++) fireEvent.click(minus);
    expect(minus).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Queen of hearts"));
    expect(screen.getByLabelText("Hearts count")).toHaveTextContent("1");
    const plus = screen.getByLabelText("Increase Hearts");
    for (let i = 0; i < 12; i++) fireEvent.click(plus);
    expect(plus).toBeDisabled();
  });
});

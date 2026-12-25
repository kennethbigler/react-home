import { render, screen, fireEvent } from "@testing-library/react";
import { createTheme, ThemeProvider } from "@mui/material";
import { Card } from "./Card";

describe("games | Card", () => {
  it.each(["primary", "error"] as const)(
    "uses only a spaced %s border for selection",
    (color) => {
      const theme = createTheme({
        palette: { primary: { main: "#4527a0" }, error: { main: "#b71c1c" } },
      });
      const label = color === "primary" ? "Ace of diamonds" : undefined;
      render(
        <ThemeProvider theme={theme}>
          <Card
            selected
            name="A"
            suit="♦"
            color={color}
            checkboxLabel={label}
          />
        </ThemeProvider>,
      );
      const card = label
        ? screen.getByRole("checkbox", { name: label, checked: true })
        : screen.getByRole("button", { pressed: true });
      expect(card).toHaveStyle({ backgroundColor: "rgb(255, 255, 255)" });
      expect(card).not.toHaveTextContent("✓");
      expect(screen.getByText("A")).toHaveStyle({
        transform: "rotate(180deg)",
      });
      expect(card.querySelector('[aria-hidden="true"]')).toHaveStyle({
        inset: "-5px",
        border: `3px solid ${theme.palette[color].main}`,
      });
    },
  );

  it("toggles blackjack cards locally", () => {
    render(<Card name="2" suit="♣" />);
    const card = screen.getByRole("button", { pressed: false });
    fireEvent.click(card);
    expect(card).toHaveAttribute("aria-pressed", "true");
    expect(card.querySelector('[aria-hidden="true"]')).toHaveStyle({
      inset: "-5px",
    });
    fireEvent.click(card);
    expect(card).toHaveAttribute("aria-pressed", "false");
    expect(card.querySelector('[aria-hidden="true"]')).toBeNull();
  });
});

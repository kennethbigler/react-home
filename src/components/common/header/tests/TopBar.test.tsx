import { render, fireEvent, screen } from "@testing-library/react";
import { vi } from "vitest";
import { orange, blueGrey } from "@mui/material/colors";
import themeAtom, { darkTheme, lightTheme } from "@/jotai/theme-atom";
import { renderWithHydratedAtoms } from "@/test-utils/renderWithHydratedAtoms";
import TopBar from "../TopBar";

describe("common | header | TopBar", () => {
  describe("basic props tests", () => {
    it("changes textColor as expected", () => {
      const { rerender } = render(
        <TopBar textColor="primary" toggleOpen={vi.fn()} />,
      );
      expect(screen.getByTitle("Icon Menu Button").className).toContain(
        "MuiIconButton-colorPrimary",
      );

      rerender(<TopBar textColor="secondary" toggleOpen={vi.fn()} />);
      expect(screen.getByTitle("Icon Menu Button").className).toContain(
        "MuiIconButton-colorSecondary",
      );
    });

    it("toggles open as expected", () => {
      const handleOpen = vi.fn();
      render(<TopBar textColor="primary" toggleOpen={handleOpen} />);
      fireEvent.click(screen.getByText("Menu"));
      expect(handleOpen).toHaveBeenCalledTimes(1);
      fireEvent.click(screen.getByTitle("Icon Menu Button"));
      expect(handleOpen).toHaveBeenCalledTimes(2);
    });
  });

  it("preserves both default and custom colors across modes", async () => {
    const { store } = renderWithHydratedAtoms(
      <TopBar textColor="inherit" toggleOpen={vi.fn()} />,
      [[themeAtom, darkTheme]],
    );
    const button = screen.getByRole("button", { name: "Settings" });
    expect(screen.queryByLabelText("Dark")).not.toBeInTheDocument();
    fireEvent.click(button);
    const toggle = screen.getByLabelText("Dark");
    fireEvent.click(toggle);
    expect(store.get(themeAtom)).toEqual(lightTheme);
    expect(lightTheme).toEqual({ ...darkTheme, mode: "light" });
    const choose = async (name: string, option: string) => {
      fireEvent.mouseDown(await screen.findByRole("combobox", { name }));
      fireEvent.click(screen.getByRole("option", { name: option }));
    };
    await choose("Primary", "Orange");
    await choose("Secondary", "Blue Grey");
    fireEvent.click(toggle);
    expect(store.get(themeAtom)).toMatchObject({
      mode: "dark",
      primary: orange,
      secondary: blueGrey,
    });
    fireEvent.keyDown(
      await screen.findByRole("dialog", { name: "Theme settings" }),
      { key: "Escape" },
    );
    expect(button).toHaveAttribute("aria-expanded", "false");
  });
});

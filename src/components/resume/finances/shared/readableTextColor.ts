import {
  darken,
  getContrastRatio,
  lighten,
  type Theme,
} from "@mui/material/styles";
import type { ExpenseEntryColor } from "@/apis/budget";

const MIN_TEXT_CONTRAST = 4.5; // WCAG 1.4.3 normal text
const STEP = 0.1;

/**
 * Palette color shifted just far enough (darker in light mode, lighter in
 * dark mode) for text on the paper background to meet 4.5:1 contrast.
 */
const readableTextColor = (theme: Theme, color: ExpenseEntryColor): string => {
  const { mode, background } = theme.palette;
  const shift = mode === "dark" ? lighten : darken;
  let candidate: string = theme.palette[color].main;
  for (
    let amount = STEP;
    getContrastRatio(candidate, background.paper) < MIN_TEXT_CONTRAST &&
    amount <= 1;
    amount += STEP
  ) {
    candidate = shift(theme.palette[color].main, amount);
  }
  return candidate;
};

export default readableTextColor;

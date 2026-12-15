import {
  darken,
  decomposeColor,
  getContrastRatio,
  lighten,
  recomposeColor,
  type Theme,
} from "@mui/material/styles";
import type { ExpenseEntryColor } from "@/apis/budget";

const MIN_TEXT_CONTRAST = 4.5; // WCAG 1.4.3 normal text
const STEP = 0.1;

/** Composites a translucent color over an opaque base (both CSS colors). */
const blend = (overlay: string, base: string): string => {
  const top = decomposeColor(overlay);
  const bottom = decomposeColor(base);
  const alpha = top.values[3] ?? 1;
  const mix = (i: number) =>
    Math.round(top.values[i] * alpha + bottom.values[i] * (1 - alpha));
  return recomposeColor({ type: "rgb", values: [mix(0), mix(1), mix(2)] });
};

/**
 * Palette color shifted just far enough (darker in light mode, lighter in
 * dark mode) for text on a finance entry card to meet 4.5:1 contrast. The
 * card surface is `action.hover` blended over `background.paper`.
 */
const readableTextColor = (theme: Theme, color: ExpenseEntryColor): string => {
  const { mode, background, action } = theme.palette;
  const surface = blend(action.hover, background.paper);
  const shift = mode === "dark" ? lighten : darken;
  let candidate: string = theme.palette[color].main;
  for (
    let amount = STEP;
    getContrastRatio(candidate, surface) < MIN_TEXT_CONTRAST && amount <= 1;
    amount += STEP
  ) {
    candidate = shift(theme.palette[color].main, amount);
  }
  return candidate;
};

export default readableTextColor;

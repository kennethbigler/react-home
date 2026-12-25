import { useState } from "react";
import { Box, useTheme } from "@mui/material";
import { red } from "@mui/material/colors";

interface CardProps {
  name: string;
  suit: string;
  selected?: boolean;
  onToggle?: () => void;
  checkboxLabel?: string;
  color?: "error" | "primary";
}

const corner = {
  position: "absolute",
  fontSize: 14,
  fontWeight: 700,
  lineHeight: 1,
} as const;

export function Card({
  name,
  suit,
  selected,
  onToggle,
  checkboxLabel,
  color = "error",
}: CardProps) {
  const theme = useTheme();
  // Blackjack marks cards locally. Poker and Bridge control selection.
  const [marked, setMarked] = useState(false);
  const active = selected ?? marked;

  return (
    <Box
      component="button"
      type="button"
      {...(checkboxLabel
        ? {
            role: "checkbox",
            "aria-label": checkboxLabel,
            "aria-checked": active,
          }
        : { "aria-label": `Select ${name}${suit}`, "aria-pressed": active })}
      onClick={onToggle ?? (() => setMarked((previous) => !previous))}
      sx={{
        position: "relative",
        display: "inline-grid",
        placeItems: "center",
        verticalAlign: "middle",
        border: 0,
        borderRadius: "5px",
        p: 0,
        cursor: "pointer",
        width: "min(50px, calc(100% - 12px))",
        aspectRatio: "50 / 78",
        bgcolor: "common.white",
        color: suit === "♥" || suit === "♦" ? red[900] : "common.black",
        boxShadow: 1,
        fontSize: 32,
        lineHeight: 1,
        "&:focus-visible": {
          outline: "2px dashed",
          outlineColor: "common.black",
          outlineOffset: "-3px",
        },
      }}
    >
      {active ? (
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            pointerEvents: "none",
            inset: -5,
            border: `3px solid ${theme.palette[color].main}`,
            borderRadius: 10,
          }}
        />
      ) : null}
      <Box component="span" sx={{ ...corner, top: 4, left: 4 }}>
        {name + suit}
      </Box>
      <span>{suit}</span>
      <Box
        component="span"
        sx={{ ...corner, bottom: 4, right: 4, transform: "rotate(180deg)" }}
      >
        {name}
      </Box>
    </Box>
  );
}

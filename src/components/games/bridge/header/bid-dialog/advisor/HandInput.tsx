import { Card } from "@/components/games/game-table/board/card/Card";
import { useState } from "react";
import {
  Box,
  IconButton,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import RemoveIcon from "@mui/icons-material/Remove";
import AddIcon from "@mui/icons-material/Add";
import {
  calcTP,
  weakTwoInquiryPoints,
  SUIT_NAMES,
  suitSymbol,
  type SuitName,
} from "./bidding/hand-evaluation";
import { HONORS, validateHoldings, type Holdings } from "./bidding/holdings";
import type { Hand } from "./bidding/types";
import { colorSuits } from "@/components/games/bridge/suitColor";

const HAND_ORDER: SuitName[] = ["spades", "hearts", "clubs", "diamonds"];
const VALUE_ORDER = [...SUIT_NAMES].reverse();

interface HandInputProps {
  cards: Holdings;
  hand: Hand;
  askTens?: SuitName[];
  weakTwoSuit?: SuitName;
  onChange: (cards: Holdings) => void;
}

export default function HandInput({
  cards,
  hand,
  askTens = [],
  weakTwoSuit,
  onChange,
}: HandInputProps) {
  const [order, setOrder] = useState<"hand" | "value">("hand");
  const suits = order === "hand" ? HAND_ORDER : VALUE_ORDER;
  const { total: totalCards, error } = validateHoldings(cards);

  function toggle(suit: SuitName, rank: string) {
    const holding = cards[suit];
    const value = holding.includes(rank)
      ? holding.replace(rank, "x")
      : holding.includes("x")
        ? holding.replace("x", rank)
        : holding + rank;
    onChange({ ...cards, [suit]: value });
  }

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        My Hand
      </Typography>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1,
          mb: 1,
        }}
      >
        <Typography>
          Card Count per Suit{" "}
          <Typography
            component="span"
            variant="body2"
            color={totalCards === 13 ? "success.main" : "error"}
            sx={{ fontWeight: "bold" }}
          >
            ({totalCards}/13)
          </Typography>
        </Typography>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography variant="body2">Order</Typography>
          <ToggleButtonGroup
            aria-label="Suit order"
            color="primary"
            size="small"
            exclusive
            value={order}
            onChange={(_, value: "hand" | "value" | null) => {
              if (value) setOrder(value);
            }}
          >
            <ToggleButton value="hand">Hand</ToggleButton>
            <ToggleButton value="value">Value</ToggleButton>
          </ToggleButtonGroup>
        </Box>
      </Box>
      <Typography variant="body2" color="text.secondary">
        Count all cards, then select the honors you hold.
      </Typography>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          containerType: "inline-size",
          my: 1,
        }}
      >
        {suits.map((suit, index) => {
          const label = suit[0].toUpperCase() + suit.slice(1);
          const symbol = suitSymbol(suit);
          const holding = cards[suit];
          const update = (value: string) =>
            onChange({ ...cards, [suit]: value });
          return (
            <Box
              key={suit}
              role="group"
              aria-label={label}
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 1.5,
                borderLeft: index ? 1 : 0,
                borderColor: "divider",
                py: 1,
              }}
            >
              {HONORS.map(({ rank, name }) => (
                <Card
                  key={rank}
                  name={rank}
                  suit={symbol}
                  color="primary"
                  checkboxLabel={name + " of " + suit}
                  selected={holding.includes(rank)}
                  onToggle={() => toggle(suit, rank)}
                />
              ))}
              {askTens.includes(suit) && (
                <Card
                  name="10"
                  suit={symbol}
                  color="primary"
                  checkboxLabel={"Ten of " + suit}
                  selected={holding.includes("T")}
                  onToggle={() => toggle(suit, "T")}
                />
              )}
              <Box
                sx={{
                  display: "flex",
                  mt: "auto",
                  alignItems: "center",
                  "@container (max-width: 400px)": {
                    display: "grid",
                    gridTemplateColumns: "repeat(2, 1fr)",
                    "& > p": { gridArea: "1 / 1 / 2 / 3" },
                    "& button": { p: 0, width: 24, height: 28 },
                  },
                }}
              >
                <IconButton
                  size="small"
                  aria-label={`Decrease ${label}`}
                  disabled={!holding.includes("x")}
                  onClick={() => update(holding.replace("x", ""))}
                >
                  <RemoveIcon fontSize="inherit" />
                </IconButton>
                <Typography
                  aria-label={`${label} count`}
                  sx={{ fontWeight: "bold", minWidth: 32, textAlign: "center" }}
                >
                  {holding.length}
                  {colorSuits(symbol)}
                </Typography>
                <IconButton
                  size="small"
                  aria-label={`Increase ${label}`}
                  disabled={holding.length >= 13}
                  onClick={() => update(holding + "x")}
                >
                  <AddIcon fontSize="inherit" />
                </IconButton>
              </Box>
            </Box>
          );
        })}
      </Box>
      {error ? (
        <Typography role="alert" color="error" variant="body2">
          {error}
        </Typography>
      ) : null}
      <Box
        role="status"
        aria-label="Hand points"
        sx={{
          display: "flex",
          gap: 2,
          flexWrap: "wrap",
          mt: 1,
          p: 1,
          bgcolor: "action.hover",
          borderRadius: 1,
        }}
      >
        <Typography variant="body2">
          High Card Points (HCP): <strong>{hand.hcp}</strong>
        </Typography>
        <Typography variant="body2">
          {weakTwoSuit ? "2NT inquiry points" : "Total Points (TP)"}:{" "}
          <strong>
            {weakTwoSuit
              ? weakTwoInquiryPoints(hand, weakTwoSuit)
              : calcTP(hand)}
          </strong>
        </Typography>
      </Box>
    </Box>
  );
}

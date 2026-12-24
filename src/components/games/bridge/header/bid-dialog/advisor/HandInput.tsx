import { useState } from "react";
import {
  Box,
  Checkbox,
  FormControlLabel,
  Grid,
  IconButton,
  Slider,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import RemoveIcon from "@mui/icons-material/Remove";
import AddIcon from "@mui/icons-material/Add";
import { calcTP, SUIT_RANK, type SuitName } from "./bidding/hand-evaluation";
import type { HandQuestions } from "./bidding/conditional-inputs";
import type { Hand } from "./bidding/types";
import { colorSuits } from "@/components/games/bridge/suitColor";

interface HandInputProps {
  hand: Hand;
  onChange: (hand: Hand) => void;
  /** Show the optional "Aces in hand" field — appears when partner bids 4NT (Blackwood). */
  showAcesInput?: boolean;
  /** Show the optional "Kings in hand" field — appears when partner bids 5NT (kings ask). */
  showKingsInput?: boolean;
  /**
   * Show the stopper question — appears when the opponent has bid a suit.
   * Pass the opponent's suit name (e.g. "spades") so we can label it correctly.
   */
  showStopperInput?: boolean;
  opponentSuitLabel?: string;
  /**
   * Show the suit-quality question — appears when suit quality (not just
   * length + HCP) decides the bid.
   */
  showSuitQualityInput?: boolean;
  /** The player's longest suit name (e.g. "hearts") for labeling the question. */
  longSuitLabel?: string;
  /** What the answer decides: a preempt, a 9-card-suit strong 2♣, or other. */
  suitQualityPurpose?: HandQuestions["suitQualityPurpose"];
  /** Ask for 2 of the top 3 trump honors (answers the Grand Slam Force). */
  showTopHonorsInput?: boolean;
  /** The agreed trump suit (e.g. "♠ spades") for labeling that question. */
  trumpSuitLabel?: string;
}

const SUIT_LABELS: {
  key: SuitName;
  label: string;
  symbol: string;
}[] = [
  { key: "spades", label: "Spades", symbol: "♠" },
  { key: "hearts", label: "Hearts", symbol: "♥" },
  { key: "clubs", label: "Clubs", symbol: "♣" },
  { key: "diamonds", label: "Diamonds", symbol: "♦" },
];

const VALUE_ORDER = [...SUIT_LABELS].sort(
  (a, b) => SUIT_RANK[a.key] - SUIT_RANK[b.key],
);

export default function HandInput({
  hand,
  onChange,
  showAcesInput = false,
  showKingsInput = false,
  showStopperInput = false,
  opponentSuitLabel = "the opponent's suit",
  showSuitQualityInput = false,
  longSuitLabel = "your long suit",
  suitQualityPurpose = "preempt",
  showTopHonorsInput = false,
  trumpSuitLabel = "the trump suit",
}: HandInputProps) {
  const [order, setOrder] = useState<"hand" | "value">("hand");
  const suits = order === "hand" ? SUIT_LABELS : VALUE_ORDER;
  const totalCards = hand.spades + hand.hearts + hand.diamonds + hand.clubs;
  const cardCountError =
    totalCards !== 13
      ? `Card counts must total 13 (currently ${totalCards})`
      : "";
  const tp = calcTP(hand);

  const handleHcpChange = (value: number) => {
    const clamped = Math.max(0, Math.min(37, value));
    onChange({ ...hand, hcp: clamped });
  };

  const handleSuitChange = (key: SuitName, value: number) => {
    const clamped = Math.max(0, Math.min(13, value));
    onChange({ ...hand, [key]: clamped });
  };

  const handleAcesChange = (value: number) => {
    const clamped = Math.max(0, Math.min(4, value));
    onChange({ ...hand, aces: clamped });
  };

  const handleKingsChange = (value: number) => {
    const clamped = Math.max(0, Math.min(4, value));
    onChange({ ...hand, kings: clamped });
  };

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        My Hand
      </Typography>
      {/* HCP input */}
      <Box
        sx={{
          mb: 3,
        }}
      >
        <Typography id="hcp-label" gutterBottom>
          High Card Points (HCP): <strong>{hand.hcp}</strong>
        </Typography>
        <Grid
          container
          spacing={2}
          sx={{
            alignItems: "center",
          }}
        >
          <Grid size="grow">
            <Slider
              aria-labelledby="hcp-label"
              value={hand.hcp}
              min={0}
              max={37}
              marks={[
                { value: 0 },
                { value: 10 },
                { value: 20 },
                { value: 37 },
              ]}
              onChange={(_, v) => handleHcpChange(v)}
              data-testid="hcp-slider"
            />
          </Grid>
          <Grid size="auto">
            <TextField
              label="HCP"
              type="number"
              value={hand.hcp}
              onChange={(e) =>
                handleHcpChange(parseInt(e.target.value, 10) || 0)
              }
              size="small"
              sx={{ width: 80 }}
              slotProps={{
                htmlInput: { min: 0, max: 37, "aria-label": "HCP value" },
              }}
            />
          </Grid>
        </Grid>
      </Box>
      {/* Suit counts */}
      <Box
        sx={{
          mb: 2,
        }}
      >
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
              sx={{
                fontWeight: "bold",
              }}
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
        <Grid container>
          {suits.map(({ key, label, symbol }, index) => {
            const current = hand[key];
            return (
              <Grid
                key={key}
                size={{ xs: 6, lg: 3 }}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  py: 0.5,
                  // Borders divide the 2x2 grid (left between the pair, top on
                  // the second row).  In the single-row lg layout, no borders.
                  borderLeft: {
                    xs: index % 2 !== 0 ? "1px solid" : "none",
                    lg: "none",
                  },
                  borderTop: {
                    xs: index >= 2 ? "1px solid" : "none",
                    lg: "none",
                  },
                  borderColor: "divider",
                }}
              >
                <IconButton
                  size="small"
                  aria-label={`Decrease ${label}`}
                  onClick={() => handleSuitChange(key, current - 1)}
                  disabled={current <= 0}
                >
                  <RemoveIcon fontSize="inherit" />
                </IconButton>
                <Typography
                  variant="body2"
                  sx={{
                    minWidth: 28,
                    textAlign: "center",
                    fontWeight: "bold",
                  }}
                  aria-label={`${label} count`}
                >
                  {current}
                  {colorSuits(symbol)}
                </Typography>
                <IconButton
                  size="small"
                  aria-label={`Increase ${label}`}
                  onClick={() => handleSuitChange(key, current + 1)}
                  disabled={current >= 13}
                >
                  <AddIcon fontSize="inherit" />
                </IconButton>
              </Grid>
            );
          })}
        </Grid>
        {cardCountError ? (
          <Typography
            color="error"
            variant="caption"
            role="alert"
            sx={{ mt: 0.5, display: "block" }}
          >
            {cardCountError}
          </Typography>
        ) : null}
      </Box>
      {/* Blackwood: Aces input (shown only when partner bids 4NT) */}
      {showAcesInput ? (
        <Box
          sx={{
            mb: 2,
            border: "1px solid",
            borderColor: "info.main",
            borderRadius: 1,
            p: 1.5,
          }}
        >
          <Typography
            variant="caption"
            sx={{
              color: "info.main",
              display: "block",
              mb: 1,
            }}
          >
            Partner bid 4NT (Blackwood) — how many aces do you hold?
          </Typography>
          <TextField
            label="Aces in hand (0-4)"
            type="number"
            value={hand.aces ?? ""}
            onChange={(e) =>
              handleAcesChange(parseInt(e.target.value, 10) || 0)
            }
            size="small"
            sx={{ width: 160 }}
            slotProps={{
              htmlInput: { min: 0, max: 4, "aria-label": "Aces count" },
            }}
          />
        </Box>
      ) : null}
      {/* Blackwood: Kings input (shown only when partner bids 5NT kings ask) */}
      {showKingsInput ? (
        <Box
          sx={{
            mb: 2,
            border: "1px solid",
            borderColor: "info.main",
            borderRadius: 1,
            p: 1.5,
          }}
        >
          <Typography
            variant="caption"
            sx={{
              color: "info.main",
              display: "block",
              mb: 1,
            }}
          >
            Partner bid 5NT (kings ask) — how many kings do you hold?
          </Typography>
          <TextField
            label="Kings in hand (0-4)"
            type="number"
            value={hand.kings ?? ""}
            onChange={(e) =>
              handleKingsChange(parseInt(e.target.value, 10) || 0)
            }
            size="small"
            sx={{ width: 160 }}
            slotProps={{
              htmlInput: { min: 0, max: 4, "aria-label": "Kings count" },
            }}
          />
        </Box>
      ) : null}
      {/* Stopper question (shown when opponent has bid a suit) */}
      {showStopperInput ? (
        <Box
          sx={{
            mb: 2,
            border: "1px solid",
            borderColor: "warning.main",
            borderRadius: 1,
            p: 1.5,
          }}
        >
          <Typography
            variant="caption"
            sx={{
              color: "warning.main",
              display: "block",
              mb: 0.5,
            }}
          >
            Opponent bid {opponentSuitLabel} — do you have a stopper in their
            suit?
          </Typography>
          <Typography
            variant="caption"
            sx={{
              color: "text.secondary",
              display: "block",
              mb: 1,
            }}
          >
            A <strong>stopper</strong> is a card (or cards) that can win a trick
            in the opponent&apos;s suit: <strong>Ace</strong> (always stops it),{" "}
            <strong>King + one other card</strong> (Kx),{" "}
            <strong>Queen + two others</strong> (Qxx), or{" "}
            <strong>Jack + three others</strong> (Jxxx). Without a stopper, the
            opponents can run that suit against a NT contract.
          </Typography>
          <FormControlLabel
            control={
              <Checkbox
                checked={hand.hasStopperInOpponentSuit ?? false}
                indeterminate={hand.hasStopperInOpponentSuit === undefined}
                onChange={(e) =>
                  onChange({
                    ...hand,
                    hasStopperInOpponentSuit: e.target.checked,
                  })
                }
                slotProps={{
                  input: { "aria-label": "Has stopper in opponent's suit" },
                }}
              />
            }
            label={
              hand.hasStopperInOpponentSuit === undefined
                ? "Unknown — please check your hand"
                : hand.hasStopperInOpponentSuit
                  ? "Yes, I have a stopper"
                  : "No stopper in their suit"
            }
          />
        </Box>
      ) : null}
      {/* Suit-quality question (shown when the answer changes the bid) */}
      {showSuitQualityInput ? (
        <Box
          sx={{
            mb: 2,
            border: "1px solid",
            borderColor: "warning.main",
            borderRadius: 1,
            p: 1.5,
          }}
        >
          <Typography
            variant="caption"
            sx={{
              color: "warning.main",
              display: "block",
              mb: 0.5,
            }}
          >
            {suitQualityPurpose === "preempt" ? (
              <>
                Is your {longSuitLabel} suit a <strong>good</strong> suit for a
                preempt?
              </>
            ) : suitQualityPurpose === "strong" ? (
              <>
                Is your {longSuitLabel} suit <strong>good</strong> enough to
                count about nine tricks?
              </>
            ) : (
              <>
                Is your {longSuitLabel} suit a <strong>good</strong> suit?
              </>
            )}
          </Typography>
          <Typography
            variant="caption"
            sx={{
              color: "text.secondary",
              display: "block",
              mb: 1,
            }}
          >
            {suitQualityPurpose === "preempt"
              ? "A weak-2 or preempt promises a good suit"
              : suitQualityPurpose === "strong"
                ? "A 9-card suit with opening values opens the strong 2♣ only with a good suit"
                : "A good suit"}
            : at least two of the top three honors (<strong>AK</strong>,{" "}
            <strong>AQ</strong>, or <strong>KQ</strong>) or three of the top
            five (e.g. <strong>QJT</strong>).{" "}
            {suitQualityPurpose === "preempt"
              ? "Without it, preempting on a ragged suit can cost a big penalty — so the recommendation changes."
              : "Your answer changes the recommendation."}
          </Typography>
          <FormControlLabel
            control={
              <Checkbox
                checked={hand.goodSuitQuality ?? false}
                indeterminate={hand.goodSuitQuality === undefined}
                onChange={(e) =>
                  onChange({
                    ...hand,
                    goodSuitQuality: e.target.checked,
                  })
                }
                slotProps={{
                  input: { "aria-label": "Long suit is a good suit" },
                }}
              />
            }
            label={
              hand.goodSuitQuality === undefined
                ? "Unknown — please check your suit"
                : hand.goodSuitQuality
                  ? "Yes, it's a good suit"
                  : "No, it's a ragged suit"
            }
          />
        </Box>
      ) : null}
      {/* Trump-honors question (answers partner's Grand Slam Force) */}
      {showTopHonorsInput ? (
        <Box
          sx={{
            mb: 2,
            border: "1px solid",
            borderColor: "warning.main",
            borderRadius: 1,
            p: 1.5,
          }}
        >
          <Typography
            variant="caption"
            sx={{ color: "warning.main", display: "block", mb: 0.5 }}
          >
            Partner&apos;s 5NT asks about your {trumpSuitLabel}: do you hold{" "}
            <strong>two of the top three</strong> honors?
          </Typography>
          <Typography
            variant="caption"
            sx={{ color: "text.secondary", display: "block", mb: 1 }}
          >
            Two of the <strong>Ace</strong>, <strong>King</strong> and{" "}
            <strong>Queen</strong> of trumps (AK, AQ or KQ). With them, bid the
            grand slam.
          </Typography>
          <FormControlLabel
            control={
              <Checkbox
                checked={hand.topTrumpHonors ?? false}
                indeterminate={hand.topTrumpHonors === undefined}
                onChange={(e) =>
                  onChange({ ...hand, topTrumpHonors: e.target.checked })
                }
                slotProps={{
                  input: {
                    "aria-label": "Two of the top three trump honors",
                  },
                }}
              />
            }
            label={
              hand.topTrumpHonors === undefined
                ? "Unknown — please check your trumps"
                : hand.topTrumpHonors
                  ? "Yes, two of the top three"
                  : "No, at most one of them"
            }
          />
        </Box>
      ) : null}
      {/* TP display */}
      <Box
        sx={{
          bgcolor: "action.hover",
          borderRadius: 1,
          px: 2,
          py: 1,
          display: "flex",
          gap: 3,
        }}
      >
        <Typography variant="body2">
          <strong>HCP:</strong> {hand.hcp}
        </Typography>
        <Typography variant="body2">
          <strong>Total Points (TP):</strong> {tp}
        </Typography>
        <Typography
          variant="body2"
          color={totalCards === 13 ? "success.main" : "error"}
        >
          <strong>Cards:</strong> {totalCards}/13
        </Typography>
      </Box>
    </Box>
  );
}

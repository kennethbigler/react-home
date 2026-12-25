import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import {
  Alert,
  Box,
  Button,
  Chip,
  ClickAwayListener,
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Tooltip,
  Typography,
} from "@mui/material";
import { alpha, type Theme } from "@mui/material/styles";
import { useState } from "react";
import type { AuctionState, BidRound, BiddingPosition } from "./bidding/types";
import { getBidMeaning } from "./bidding/bid-meaning";
import { bidMeaningContext } from "./bidding/auction-knowledge";
import { getFinalContractInfo } from "./bidding/derive-situation";
import { callsBefore, getRelatives, POSITIONS } from "./bidding/positions";
import { getValidBidsAfter, isRealBid } from "./bidding/bid-order";
import { colorSuits } from "@/components/games/bridge/suitColor";

// ─── Props ────────────────────────────────────────────────────────────────────

interface AuctionContextProps {
  state: AuctionState;
  onChange: (state: AuctionState) => void;
  weVulnerable: boolean;
  theyVulnerable: boolean;
  recommendedBid?: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const POSITION_LABELS: Record<BiddingPosition, string> = {
  1: "1st",
  2: "2nd",
  3: "3rd",
  4: "4th",
};

const AGREED_SUIT_OPTIONS = ["♠", "♥", "♦", "♣"];

// ─── Relationship label helpers ───────────────────────────────────────────────

type Relationship = "partner" | "lho" | "rho";

function getRelationshipLabel(
  pos: BiddingPosition,
  myPosition: BiddingPosition,
): string {
  const { partner, lho, rho } = getRelatives(myPosition);
  if (pos === partner) return `Partner (${POSITION_LABELS[pos]})`;
  if (pos === rho) return `RHO (${POSITION_LABELS[pos]})`;
  if (pos === lho) return `LHO (${POSITION_LABELS[pos]})`;
  return POSITION_LABELS[pos];
}

function getRelationship(
  pos: BiddingPosition,
  myPosition: BiddingPosition,
): Relationship {
  const { partner, lho } = getRelatives(myPosition);
  if (pos === partner) return "partner";
  if (pos === lho) return "lho";
  return "rho";
}

// ─── Partnership (side) helpers ────────────────────────────────────────────────
// Seats pair up as {1,3} and {2,4}.  "us" = me + my partner, "them" = the two
// opponents.  Coloring seats by side makes it easy to see where my bid and my
// partner's bid sit, versus the opponents'.

type Side = "us" | "them";

function getSide(pos: BiddingPosition, myPosition: BiddingPosition): Side {
  const { partner } = getRelatives(myPosition);
  return pos === myPosition || pos === partner ? "us" : "them";
}

/** sx fragment that tints a seat by partnership side. Uses alpha over the
 *  primary color so it reads correctly in both light and dark themes. */
function sideSx(side: Side) {
  return side === "us"
    ? {
        backgroundColor: (t: Theme) => alpha(t.palette.primary.main, 0.12),
        borderColor: "primary.main",
      }
    : {
        backgroundColor: "action.hover",
        borderColor: "divider",
      };
}

// ─── Info icon with tooltip ────────────────────────────────────────────────────

interface BidInfoIconProps {
  bid: string;
  meaning: () => string;
}

function BidInfoIcon({ bid, meaning }: BidInfoIconProps) {
  const [open, setOpen] = useState(false);
  if (!bid) return null;
  return (
    <ClickAwayListener onClickAway={() => setOpen(false)}>
      <Tooltip
        title={open ? meaning() : ""}
        placement="right"
        arrow
        open={open}
        disableHoverListener
        disableFocusListener
        disableTouchListener
        slotProps={{
          popper: { disablePortal: true },
        }}
      >
        <IconButton
          size="small"
          sx={{
            p: 0.25,
            color: open ? "primary.main" : "text.secondary",
            transition: "color 0.15s",
          }}
          aria-label={`${open ? "Hide" : "Show"} info about ${bid}`}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <InfoOutlinedIcon fontSize="inherit" />
        </IconButton>
      </Tooltip>
    </ClickAwayListener>
  );
}

// ─── Single bid dropdown with info icon ────────────────────────────────────────

interface BidSlotProps {
  slotLabel: string;
  relationship: Relationship | "me";
  value: string;
  options: string[];
  onChange: (val: string) => void;
  meaning?: () => string;
}

function BidSlot({
  slotLabel,
  relationship,
  value,
  options,
  onChange,
  meaning,
}: BidSlotProps) {
  const currentValue = value || "Pass";
  const labelId = `bid-label-${slotLabel.replace(/[\s()]+/g, "-").toLowerCase()}`;
  // "me" and "partner" are on your side; "lho"/"rho" are opponents.  A colored
  // left edge ties each slot to its partnership; the "you" slot is also labeled.
  const side: Side =
    relationship === "me" || relationship === "partner" ? "us" : "them";
  const cue = relationship === "me" ? "you" : undefined;
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 0.5,
        pl: 1,
        borderLeft: "3px solid",
        borderLeftColor: side === "us" ? "primary.main" : "divider",
        borderRadius: 0.5,
      }}
    >
      <FormControl sx={{ flex: 1 }} size="small">
        <InputLabel id={labelId}>{slotLabel}</InputLabel>
        <Select
          labelId={labelId}
          label={slotLabel}
          value={currentValue}
          onChange={(e) => onChange(e.target.value)}
          slotProps={{ input: { "aria-label": slotLabel } }}
        >
          {options.map((b) => (
            <MenuItem key={b} value={b}>
              {colorSuits(b)}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      {cue ? (
        <Typography
          variant="caption"
          sx={{
            color: side === "us" ? "primary.main" : "text.secondary",
            whiteSpace: "nowrap",
            fontWeight: relationship === "me" ? 600 : 400,
          }}
        >
          {cue}
        </Typography>
      ) : null}
      {meaning ? <BidInfoIcon bid={currentValue} meaning={meaning} /> : null}
    </Box>
  );
}

// ─── Single bid chip with tap-to-toggle tooltip ───────────────────────────────

interface BidChipProps {
  chipLabel: string;
  meaning: () => string;
  isMe: boolean;
  side: Side;
}

function BidChip({ chipLabel, meaning, isMe, side }: BidChipProps) {
  const [open, setOpen] = useState(false);
  return (
    <ClickAwayListener onClickAway={() => setOpen(false)}>
      <Tooltip
        title={open ? meaning() : ""}
        placement="top"
        arrow
        open={open}
        disableHoverListener
        disableFocusListener
        disableTouchListener
        slotProps={{
          popper: { disablePortal: true },
        }}
      >
        <Chip
          label={colorSuits(chipLabel)}
          size="small"
          variant={isMe ? "filled" : "outlined"}
          color={isMe ? "primary" : "default"}
          sx={{
            fontSize: "0.7rem",
            cursor: "pointer",
            // Tint by partnership side so your side's bids stand apart from the
            // opponents'.  "Me" stays filled-primary and is left untouched.
            ...(isMe ? {} : sideSx(side)),
            outline: open ? "2px solid" : "none",
            outlineColor: "primary.main",
            outlineOffset: "2px",
          }}
          aria-expanded={open}
          aria-label={`${chipLabel} — tap to ${open ? "hide" : "show"} meaning`}
          onClick={() => setOpen((v) => !v)}
        />
      </Tooltip>
    </ClickAwayListener>
  );
}

// ─── Completed round row (read-only chips with tooltips) ──────────────────────

interface CompletedRoundRowProps {
  round: BidRound;
  roundIndex: number;
  myPosition: BiddingPosition;
  allCompletedRounds: BidRound[];
}

function CompletedRoundRow({
  round,
  roundIndex,
  myPosition,
  allCompletedRounds,
}: CompletedRoundRowProps) {
  return (
    <Box
      sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}
    >
      <Typography
        variant="caption"
        sx={{
          color: "text.secondary",
          minWidth: 60,
        }}
      >
        Round {roundIndex + 1}:
      </Typography>
      {/* Only show seats that actually acted this round.  A round that ended
          the auction may hold fewer than 4 calls (bidding stops after the 3rd
          consecutive pass), so iterate the seats present rather than 1-4. */}
      {POSITIONS.filter((pos) => round[pos] !== undefined).map((pos) => {
        const isMe = pos === myPosition;
        const bid = round[pos] ?? "Pass";
        const rel = isMe ? "partner" : getRelationship(pos, myPosition);

        const chipLabel = `${isMe ? "Me" : getRelationshipLabel(pos, myPosition)}: ${bid}`;
        return (
          <BidChip
            key={pos}
            chipLabel={chipLabel}
            meaning={() =>
              getBidMeaning(
                bid,
                rel,
                bidMeaningContext(
                  callsBefore(
                    allCompletedRounds.slice(0, roundIndex),
                    round,
                    pos,
                  ),
                  pos,
                ),
              )
            }
            isMe={isMe}
            side={getSide(pos, myPosition)}
          />
        );
      })}
    </Box>
  );
}

// Use the same calls for visible slots, dropdowns and confirmation.
// A double changes the legal actions but leaves the contract in place.
function buildRound(
  { completedRounds, currentRound, myPosition }: AuctionState,
  myBid: string,
  laterBids: BidRound,
) {
  let lastAction: string | undefined;
  let contract: string | undefined;
  let passes = 0;
  function record(call: string) {
    if (call === "Pass") {
      passes++;
      return;
    }
    passes = 0;
    lastAction = call;
    if (isRealBid(call)) contract = call;
  }

  for (const round of completedRounds) {
    for (const seat of POSITIONS) record(round[seat] ?? "Pass");
  }

  const draft: BidRound = {};
  const options: string[][] = [];
  for (const seat of POSITIONS) {
    options.push(getValidBidsAfter(lastAction, contract));
    // Three opening passes still leave fourth seat free to open.
    if (contract && passes >= 3) continue;
    const call =
      seat < myPosition
        ? (currentRound[seat] ?? "Pass")
        : seat === myPosition
          ? myBid
          : (laterBids[seat] ?? "Pass");
    draft[seat] = call;
    record(call);
  }
  return { draft, options };
}

// ─── Main component ──────────────────────────────────────────────────────────

export default function AuctionContextInput({
  state,
  onChange,
  weVulnerable,
  theyVulnerable,
  recommendedBid,
}: AuctionContextProps) {
  const { myPosition, completedRounds, currentRound, agreedSuit } = state;

  const [nextRoundBids, setNextRoundBids] = useState<BidRound>({});

  const update = (partial: Partial<AuctionState>) =>
    onChange({ ...state, ...partial });

  const resetAuction = (position: BiddingPosition) => {
    setNextRoundBids({});
    onChange({ myPosition: position, completedRounds: [], currentRound: {} });
  };

  const updateCurrentRound = (pos: BiddingPosition, bid: string) => {
    update({ currentRound: { ...currentRound, [pos]: bid || "Pass" } });
  };

  const myBidCurrent = nextRoundBids[myPosition] ?? recommendedBid ?? "Pass";
  const showUseRecommendation =
    !!recommendedBid &&
    nextRoundBids[myPosition] !== undefined &&
    nextRoundBids[myPosition] !== recommendedBid;

  const { draft, options } = buildRound(state, myBidCurrent, nextRoundBids);

  const confirmNextRound = () => {
    update({ completedRounds: [...completedRounds, draft], currentRound: {} });
    setNextRoundBids({});
  };

  const otherSlot = (pos: BiddingPosition) => {
    const beforeMe = pos < myPosition;
    const value = beforeMe
      ? (currentRound[pos] ?? "Pass")
      : (draft[pos] ?? "Pass");
    const relationship = getRelationship(pos, myPosition);
    return (
      <BidSlot
        key={pos}
        slotLabel={getRelationshipLabel(pos, myPosition)}
        relationship={relationship}
        value={value}
        options={options[pos - 1]}
        onChange={(bid) =>
          beforeMe
            ? updateCurrentRound(pos, bid)
            : setNextRoundBids((prev) => ({ ...prev, [pos]: bid }))
        }
        meaning={() =>
          getBidMeaning(
            value,
            relationship,
            bidMeaningContext(callsBefore(completedRounds, draft, pos), pos),
          )
        }
      />
    );
  };

  // ── Agreed suit detection (Blackwood / GSF) ───────────────────────────────────
  const myCompletedBids = completedRounds
    .map((r) => r[myPosition])
    .filter(Boolean);
  const needsAgreedSuit = myCompletedBids.some(
    (b) => b === "4NT" || b === "5NT",
  );

  // ── 3 consecutive passes detection ───────────────────────────────────────────
  const { isComplete, finalContract, doubling } = getFinalContractInfo(
    completedRounds,
    currentRound,
    myPosition,
  );

  return (
    <Box>
      {/* ── My bidding position ────────────────────────────────────────── */}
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
            mb: 0.5,
          }}
        >
          <Typography variant="caption" color="text.secondary">
            My bidding position
          </Typography>
          <Button
            size="small"
            variant="outlined"
            aria-label="Redo auction"
            onClick={() => resetAuction(myPosition)}
          >
            Redo
          </Button>
        </Box>
        {/* Seats grouped by partnership so it's clear who is on your side
            (you + partner) versus the opponents.  Each pair shows a ↔ link. */}
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          {(["us", "them"] as const).map((side) => (
            <Box
              key={side}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 0.5,
                px: 1,
                py: 0.5,
                borderRadius: 1,
                border: "1px solid",
                ...sideSx(side),
              }}
            >
              <Typography
                variant="caption"
                sx={{ color: "text.secondary", mr: 0.25 }}
              >
                {side === "us" ? "You" : "Opps"}:
              </Typography>
              {POSITIONS.filter((p) => getSide(p, myPosition) === side).map(
                (p) => (
                  <Chip
                    key={p}
                    label={
                      myPosition === p
                        ? `${POSITION_LABELS[p]} (you)`
                        : POSITION_LABELS[p]
                    }
                    size="small"
                    clickable
                    variant={myPosition === p ? "filled" : "outlined"}
                    color={side === "us" ? "primary" : "default"}
                    onClick={() => resetAuction(p)}
                    aria-label={`Position ${POSITION_LABELS[p]}`}
                  />
                ),
              )}
            </Box>
          ))}
        </Box>
      </Box>
      <Divider sx={{ mb: 2 }} />
      {/* ── Vulnerability (read-only from game state) ─────────────────── */}
      <Box
        sx={{
          mb: 2,
        }}
      >
        <Typography
          variant="caption"
          gutterBottom
          sx={{
            color: "text.secondary",
            display: "block",
          }}
        >
          Vulnerability
        </Typography>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          <Chip
            label={`We: ${weVulnerable ? "Vulnerable" : "Not Vulnerable"}`}
            size="small"
            color={weVulnerable ? "warning" : "default"}
            variant={weVulnerable ? "filled" : "outlined"}
          />
          <Chip
            label={`They: ${theyVulnerable ? "Vulnerable" : "Not Vulnerable"}`}
            size="small"
            color={theyVulnerable ? "warning" : "default"}
            variant={theyVulnerable ? "filled" : "outlined"}
          />
        </Box>
      </Box>
      {/* ── Bidding complete banner ────────────────────────────────────── */}
      {isComplete ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          Bidding complete
          {finalContract
            ? ` — Final contract: ${finalContract}${doubling ? ` (${doubling})` : ""}`
            : ""}
        </Alert>
      ) : null}
      {/* ── Completed rounds (prior bids) ─────────────────────────────── */}
      {completedRounds.length > 0 && (
        <Box
          sx={{
            mb: 2,
          }}
        >
          <Typography
            variant="caption"
            gutterBottom
            sx={{
              color: "text.secondary",
              display: "block",
            }}
          >
            Prior Rounds
          </Typography>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            {completedRounds.map((round, idx) => (
              <CompletedRoundRow
                key={idx}
                round={round}
                roundIndex={idx}
                myPosition={myPosition}
                allCompletedRounds={completedRounds}
              />
            ))}
          </Box>
          <Divider sx={{ mt: 1, mb: 2 }} />
        </Box>
      )}
      {/* ── Current round: bids before my turn ────────────────────────── */}
      {!isComplete && (
        <Box
          sx={{
            mb: 2,
          }}
        >
          {myPosition === 1 ? (
            <Typography
              variant="body2"
              sx={{
                color: "text.secondary",
                fontStyle: "italic",
              }}
            >
              You are the dealer — no prior bids this round.
            </Typography>
          ) : (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
              {POSITIONS.filter((pos) => pos < myPosition).map(otherSlot)}
            </Box>
          )}
        </Box>
      )}
      {/* ── Complete this round (hidden once auction is over) ────────── */}
      {!isComplete && (
        <Box
          sx={{
            mb: 2,
          }}
        >
          <Box
            sx={{ display: "flex", flexDirection: "column", gap: 1.5, mb: 1.5 }}
          >
            {/* My bid */}
            {draft[myPosition] !== undefined ? (
              <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
                <BidSlot
                  slotLabel="My bid"
                  relationship="me"
                  value={myBidCurrent}
                  options={options[myPosition - 1]}
                  onChange={(val) =>
                    setNextRoundBids((prev) => ({ ...prev, [myPosition]: val }))
                  }
                />
                {showUseRecommendation ? (
                  <Chip
                    label={`↩ Use recommendation: ${recommendedBid}`}
                    size="small"
                    clickable
                    variant="outlined"
                    color="secondary"
                    aria-label={`Use recommendation: ${recommendedBid}`}
                    onClick={() =>
                      setNextRoundBids((prev) => ({
                        ...prev,
                        [myPosition]: recommendedBid,
                      }))
                    }
                    sx={{ alignSelf: "flex-start" }}
                  />
                ) : null}
              </Box>
            ) : null}
            {/* Positions after me */}
            {POSITIONS.filter(
              (pos) => pos > myPosition && draft[pos] !== undefined,
            ).map(otherSlot)}
          </Box>
          <Button size="small" variant="contained" onClick={confirmNextRound}>
            Confirm Round
          </Button>
        </Box>
      )}
      {/* ── Agreed trump suit (Blackwood / GSF) ──────────────────────── */}
      {needsAgreedSuit ? (
        <Box
          sx={{
            mb: 1.5,
          }}
        >
          <FormControl fullWidth size="small">
            <InputLabel id="agreed-suit-label">Agreed Trump Suit</InputLabel>
            <Select
              labelId="agreed-suit-label"
              label="Agreed Trump Suit"
              value={agreedSuit ?? "♠"}
              onChange={(e) => update({ agreedSuit: e.target.value })}
            >
              {AGREED_SUIT_OPTIONS.map((s) => (
                <MenuItem key={s} value={s}>
                  {colorSuits(s)}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
      ) : null}
    </Box>
  );
}

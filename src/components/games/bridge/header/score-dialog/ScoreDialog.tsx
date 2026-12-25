import { useState } from "react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import {
  Button,
  Box,
  Typography,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  type SelectChangeEvent,
} from "@mui/material";
import ScoringTable from "./ScoringTable";
import ScoreForm, { type eIn } from "./ScoreForm";
import useBridgeScorer from "./score-helper";
import bridgeAtom, {
  type AboveScores,
  bridgeRead,
  newBridgeGame,
  bridgeHandAtom,
  pendingContractAtom,
  dealIdAtom,
  nextDealAtom,
  resetRubberDealsAtom,
  undoScoredDealAtom,
  sum,
} from "@/jotai/bridge-atom";
import ScoreSummary from "./ScoreSummary";

import { Card } from "@/components/games/game-table/board/card/Card";
import {
  honorCount,
  tenIsCertain,
  validateHoldings,
} from "../bid-dialog/advisor/bidding/holdings";
import {
  SUIT_NAMES,
  suitFromBid,
  suitSymbol,
} from "../bid-dialog/advisor/bidding/hand-evaluation";

type Honour = "aces" | "four" | "five" | null;

const ScoreDialog = () => {
  const dealId = useAtomValue(dealIdAtom);
  return <DealScore key={dealId} />;
};

const DealScore = () => {
  const [
    { aboveScores, weBelow, theyBelow, weRubbers, theyRubbers, bids, ...other },
    setBridgeState,
  ] = useAtom(bridgeAtom);
  const nextDeal = useSetAtom(nextDealAtom);
  const undoDeal = useSetAtom(undoScoredDealAtom);
  const resetDeals = useSetAtom(resetRubberDealsAtom);
  const [pendingContract, setPendingContract] = useAtom(pendingContractAtom);
  const {
    gameIdx,
    weWins,
    theyWins,
    weSum,
    theySum,
    weVulnerable,
    theyVulnerable,
  } = useAtomValue(bridgeRead);
  // modal state
  const [isOpen, setIsOpen] = useState(false);
  // form state
  const [contractSuit, setContractSuit] = useState("NT");
  const [contractTricks, setContractTricks] = useState(1);
  const [declarerTricks, setDeclarerTricks] = useState(7);
  const [isWe, setIsWe] = useState(true);
  const [isDouble, setIsDouble] = useState(false);
  const [isRedouble, setIsRedouble] = useState(false);
  const [cards, setCards] = useAtom(bridgeHandAtom);
  const validCards = cards && !validateHoldings(cards).error ? cards : null;
  const trump = suitFromBid(contractSuit);
  const holding = trump && validCards ? validCards[trump] : "";
  const count = honorCount(holding);
  const hasTen = tenIsCertain(holding);
  const otherHonours = count - Number(hasTen);
  const askTen =
    otherHonours >= 3 &&
    otherHonours <= 4 &&
    holding.length - otherHonours < 9 &&
    (holding.includes("x") || hasTen);
  const inferred: Honour =
    contractSuit === "NT" &&
    validCards &&
    SUIT_NAMES.every((s) => validCards[s].includes("A"))
      ? "aces"
      : count === 5
        ? "five"
        : count === 4
          ? "four"
          : null;
  const [manual, setManual] = useState<{
    honour: Honour;
    we: boolean;
    hand: typeof cards;
  } | null>(null);
  const override = manual?.hand === cards ? manual : null;
  const honour = override ? override.honour : inferred;
  const honoursWe = override?.we ?? (inferred ? true : isWe);
  const chooseHonour = (value: Honour) =>
    setManual({ honour: value, we: honoursWe, hand: cards });
  const is4Aces = honour === "aces";
  const is4Honours = honour === "four";
  const is5Honours = honour === "five";

  // modal handlers
  const handleOpen = () => {
    // Pre-fill the form from a contract handed off by the Bid Advisor, then
    // clear it so it only seeds once.  Values stay fully editable here.
    if (pendingContract) {
      setContractSuit(pendingContract.suit);
      setContractTricks(pendingContract.tricks);
      setDeclarerTricks(pendingContract.declarerTricks ?? 7);
      setIsWe(pendingContract.isWe);
      setIsDouble(!!pendingContract.doubling);
      setIsRedouble(pendingContract.doubling === "redoubled");
      setManual(null);
      setPendingContract(null);
    }
    setIsOpen(true);
  };
  const handleClose = () => setIsOpen(false);
  // form handlers
  const handleContractSuitChange = (e: SelectChangeEvent<string>) => {
    setManual(null);
    setContractSuit(e.target.value);
  };
  const handleContractTricksChange = (e: SelectChangeEvent<number>) =>
    setContractTricks(e.target.value);
  const handleDeclarerTricksChange = (e: SelectChangeEvent<number>) =>
    setDeclarerTricks(e.target.value);
  const handleBidWinnerToggle = (_e: eIn, checked: boolean) => setIsWe(checked);
  // double handlers
  const handleRedoubleToggle = (_e: eIn, checked: boolean) => {
    if (checked) {
      setIsDouble(true);
    }
    setIsRedouble(checked);
  };
  const handleDoubleToggle = (_e: eIn, checked: boolean) => {
    setIsDouble(checked);
    if (!checked) setIsRedouble(false);
  };

  const { winner, madeBid, aboveTheLine, belowTheLine, otherSideHonours } =
    useBridgeScorer(
      declarerTricks,
      contractTricks,
      isWe,
      contractSuit,
      isDouble,
      isRedouble,
      is4Aces,
      is4Honours,
      is5Honours,
      weVulnerable,
      theyVulnerable,
      honoursWe,
    );

  const handleSave = () => {
    const [we, they] = aboveScores[gameIdx];
    const newWe: number[] = [...we];
    const newThey: number[] = [...they];
    const newWeBelow: number[] = [...weBelow];
    const newTheyBelow: number[] = [...theyBelow];

    if (winner === "we") {
      newWe.push(aboveTheLine);
      newWeBelow.push(belowTheLine);
      newThey.push(0);
      newTheyBelow.push(otherSideHonours);
    } else {
      newThey.push(aboveTheLine);
      newTheyBelow.push(belowTheLine);
      newWe.push(0);
      newWeBelow.push(otherSideHonours);
    }

    const newAboveScores: AboveScores = [...aboveScores];
    newAboveScores[gameIdx] = [newWe, newThey];

    setBridgeState({
      aboveScores: newAboveScores,
      weBelow: newWeBelow,
      theyBelow: newTheyBelow,
      weRubbers,
      theyRubbers,
      bids: [
        ...bids,
        `${contractTricks}${contractSuit}${madeBid ? "" : "❌"}${isDouble ? "❗️" : ""}${isRedouble ? "❗️" : ""}`,
      ],
      ...other,
    });

    nextDeal({
      suit: contractSuit,
      tricks: contractTricks,
      declarerTricks,
      isWe,
      doubling: isRedouble ? "redoubled" : isDouble ? "doubled" : undefined,
    });
  };

  const handleUndo = () => {
    // A made contract may already have advanced gameIdx to the next row.
    const lastGame = aboveScores.findLastIndex(([we]) => we.length > 0);
    if (lastGame < 0) return;
    const [we, they] = aboveScores[lastGame];
    const newAboveScores: AboveScores = [...aboveScores];
    newAboveScores[lastGame] = [we.slice(0, -1), they.slice(0, -1)];
    setBridgeState({
      aboveScores: newAboveScores,
      weBelow: weBelow.slice(0, -1),
      theyBelow: theyBelow.slice(0, -1),
      weRubbers,
      theyRubbers,
      bids: bids.slice(0, -1),
      ...other,
    });
    undoDeal();
    handleClose();
  };

  const handleEnd = () => {
    let newWeRubbers = weRubbers;
    let newTheyRubbers = theyRubbers;
    let weTotal = weSum;
    let theyTotal = theySum;
    if (weWins > theyWins) {
      weTotal += 300;
    } else if (theyWins > weWins) {
      theyTotal += 300;
    } else {
      const [we, they] = aboveScores[gameIdx];
      const sumWe = sum(we);
      const sumThey = sum(they);
      if (sumWe > 0 && sumThey === 0) {
        weTotal += 100;
      } else if (sumThey > 0 && sumWe === 0) {
        theyTotal += 100;
      }
    }

    if (weTotal > theyTotal) {
      newWeRubbers += 1;
    } else if (theyTotal > weTotal) {
      newTheyRubbers += 1;
    }

    setBridgeState({
      weRubbers: newWeRubbers,
      theyRubbers: newTheyRubbers,
      ...newBridgeGame(),
    });
    resetDeals();
  };

  return (
    <>
      <Button onClick={handleOpen} variant="contained">
        Score
      </Button>

      <Dialog onClose={handleClose} open={isOpen} maxWidth="md" fullWidth>
        <DialogTitle>Score</DialogTitle>

        <DialogContent>
          <ScoreForm
            contractSuit={contractSuit}
            contractTricks={contractTricks}
            declarerTricks={declarerTricks}
            isWe={isWe}
            isDouble={isDouble}
            isRedouble={isRedouble}
            is4Honours={is4Honours}
            is5Honours={is5Honours}
            is4Aces={is4Aces}
            honoursWe={honoursWe}
            onHonoursSideChange={(_, we) =>
              setManual({ honour, we, hand: cards })
            }
            tenPrompt={
              askTen && trump && validCards ? (
                <Box
                  sx={{ display: "flex", alignItems: "center", gap: 2, p: 1 }}
                >
                  <Card
                    name="10"
                    suit={suitSymbol(trump)}
                    color="primary"
                    checkboxLabel={"Ten of " + trump}
                    selected={hasTen}
                    onToggle={() =>
                      setCards({
                        ...validCards,
                        [trump]: hasTen
                          ? holding.replace("T", "x")
                          : holding.replace("x", "T"),
                      })
                    }
                  />
                  <Typography variant="body2">
                    Select the ten of {trump} if you hold it. It counts toward
                    your honours bonus.
                  </Typography>
                </Box>
              ) : null
            }
            onContractSuitChange={handleContractSuitChange}
            onContractTricksChange={handleContractTricksChange}
            onDeclarerTricksChange={handleDeclarerTricksChange}
            onBidWinnerToggle={handleBidWinnerToggle}
            onRedoubleToggle={handleRedoubleToggle}
            onDoubleToggle={handleDoubleToggle}
            on4AcesToggle={(_, checked) =>
              chooseHonour(checked ? "aces" : null)
            }
            on5HonoursToggle={(_, checked) =>
              chooseHonour(checked ? "five" : null)
            }
            on4HonoursToggle={(_, checked) =>
              chooseHonour(checked ? "four" : null)
            }
          />

          <Divider sx={{ marginTop: 2 }} />
          <ScoreSummary
            winner={winner}
            madeBid={madeBid}
            aboveTheLine={aboveTheLine}
            belowTheLine={belowTheLine}
          />
          {otherSideHonours > 0 && (
            <Typography>
              Honours ({honoursWe ? "we" : "they"}): {otherSideHonours}
            </Typography>
          )}
          <ScoringTable />
        </DialogContent>

        <DialogActions>
          <Button color="error" onClick={handleEnd}>
            End
          </Button>
          <Button color="warning" onClick={handleUndo} disabled={!bids.length}>
            Undo
          </Button>
          <Button color="primary" onClick={handleClose}>
            Close
          </Button>
          <Button
            color="secondary"
            onClick={handleSave}
            disabled={weWins >= 2 || theyWins >= 2}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default ScoreDialog;

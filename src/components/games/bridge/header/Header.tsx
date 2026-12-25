import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { Button, Typography } from "@mui/material";
import BidDialog from "./bid-dialog/BidDialog";
import ScoreDialog from "./score-dialog/ScoreDialog";
import bridgeAtom, {
  bridgeRead,
  newBridgeGame,
  bridgeHandAtom,
  pendingContractAtom,
} from "@/jotai/bridge-atom";

const Header = () => {
  const { gameIdx, weWins, theyWins, weSum, theySum } =
    useAtomValue(bridgeRead);
  const [{ weRubbers, theyRubbers }, setState] = useAtom(bridgeAtom);

  const setHand = useSetAtom(bridgeHandAtom);
  const setContract = useSetAtom(pendingContractAtom);
  const handleNewGame = () => {
    setHand(null);
    setContract(null);
    let newWeRubbers = weRubbers;
    let newTheyRubbers = theyRubbers;

    if (weSum > theySum) {
      newWeRubbers += 1;
    } else if (theySum > weSum) {
      newTheyRubbers += 1;
    } else {
      if (weWins >= theyWins) {
        newWeRubbers += 1;
      } else {
        newTheyRubbers += 1;
      }
    }
    setState({
      weRubbers: newWeRubbers,
      theyRubbers: newTheyRubbers,
      ...newBridgeGame(),
    });
  };

  return (
    <div className="flex-container">
      <Typography variant="h2" component="h1">
        🌉
      </Typography>
      <BidDialog />
      {(gameIdx > 2 || weWins >= 2 || theyWins >= 2) && (
        <Button variant="contained" color="warning" onClick={handleNewGame}>
          New Game
        </Button>
      )}
      <ScoreDialog />
    </div>
  );
};

export default Header;

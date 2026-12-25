export const undertrickTable = [
  [50, 100, 100, 200],
  [100, 200, 300, 500],
  [150, 300, 500, 800],
  [200, 400, 800, 1100],
  [250, 500, 1100, 1400],
  [350, 600, 1200, 1700],
  [400, 700, 1400, 2000],
  [450, 800, 1600, 2300],
  [500, 900, 1800, 2700],
  [550, 1000, 2000, 3000],
  [600, 1100, 2200, 3300],
  [650, 1200, 2400, 3600],
  [700, 1300, 2600, 3900],
];

const useBridgeScorer = (
  declarerTricks: number,
  contractTricks: number,
  isWe: boolean,
  contractSuit: string,
  isDouble: boolean,
  isRedouble: boolean,
  is4Aces: boolean,
  is4Honours: boolean,
  is5Honours: boolean,
  weVulnerable: boolean,
  theyVulnerable: boolean,
  honoursWe = isWe,
) => {
  // --------------------     Winning Team     -------------------- //
  const madeBid = declarerTricks >= contractTricks + 6;
  let winner: "we" | "they";
  let isVulnerable: boolean;
  if (madeBid) {
    winner = isWe ? "we" : "they";
    isVulnerable = isWe ? weVulnerable : theyVulnerable;
  } else {
    winner = !isWe ? "we" : "they";
    isVulnerable = isWe ? theyVulnerable : weVulnerable;
  }

  // --------------------     Above the Line     -------------------- //
  let aboveTheLine: number = 0;
  if (madeBid) {
    if (contractSuit === "♣️" || contractSuit === "♦️") {
      aboveTheLine = contractTricks * 20;
    } else if (contractSuit === "♥️" || contractSuit === "♠️") {
      aboveTheLine = contractTricks * 30;
    } else if (contractSuit === "NT") {
      aboveTheLine = 40 + (contractTricks - 1) * 30;
    }
    aboveTheLine *= isRedouble ? 4 : isDouble ? 2 : 1;
  }

  // --------------------     Below the Line     -------------------- //
  let belowTheLine: number = 0;
  if (madeBid) {
    // check for slams
    const slamMultiplier = 1 * (isDouble ? 2 : 1) * (isRedouble ? 2 : 1);
    if (contractTricks === 6) {
      belowTheLine += slamMultiplier * (isVulnerable ? 500 : 750);
    } else if (contractTricks === 7) {
      belowTheLine += slamMultiplier * (isVulnerable ? 1000 : 1500);
    }

    // check for overtricks
    if (declarerTricks > contractTricks + 6) {
      const overtricks = declarerTricks - contractTricks - 6;
      if (!isDouble) {
        belowTheLine +=
          overtricks *
          (contractSuit === "♣️" || contractSuit === "♦️" ? 20 : 30);
      } else {
        const multiplier = 1 * (isVulnerable ? 2 : 1) * (isRedouble ? 2 : 1);
        belowTheLine += overtricks * 100 * multiplier;
      }
    }

    if (isRedouble) {
      belowTheLine += 100;
    } else if (isDouble) {
      belowTheLine += 50;
    }
  } else {
    // check for undertricks
    const undertricks = contractTricks + 6 - declarerTricks - 1; // -1 for 0 indexing
    const lookupIdx = 0 + (isVulnerable ? 1 : 0) + (isDouble ? 2 : 0);
    const multiplier = isRedouble ? 2 : 1;
    belowTheLine += undertrickTable[undertricks][lookupIdx] * multiplier;
  }

  // Honours belong to the side holding them, independently of who made
  // the contract. Either side can score on the same deal as the other.
  const honours =
    contractSuit === "NT"
      ? is4Aces
        ? 150
        : 0
      : is5Honours
        ? 150
        : is4Honours
          ? 100
          : 0;
  const winnerHasHonours = honoursWe === (winner === "we");
  if (winnerHasHonours) belowTheLine += honours;

  // --------------------     Returns     -------------------- //
  return {
    winner,
    madeBid,
    aboveTheLine,
    belowTheLine,
    otherSideHonours: winnerHasHonours ? 0 : honours,
  };
};

export default useBridgeScorer;

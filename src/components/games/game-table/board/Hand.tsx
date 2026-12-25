import type { CSSProperties } from "react";
import { purple } from "@mui/material/colors";
import { Card } from "./card/Card";
import type { DBHand } from "@/jotai/player-atom";
import { Typography } from "@mui/material";

const boldStyle: CSSProperties = {
  fontWeight: "bold",
  marginTop: "0.5em",
};
const normalStyle: CSSProperties = {
  fontWeight: "normal",
  marginTop: "0.5em",
};
const activeStyle: CSSProperties = {
  ...boldStyle,
  color: purple[700],
};

interface HandProps {
  cardHandler?: (playerNo: number, handNo: number, cardNo: number) => void;
  cardsToDiscard: number[];
  hand: DBHand;
  handNo: number;
  isBlackJack: boolean;
  isHandTurn: boolean;
  isMultiHand: boolean;
  isPlayerTurn: boolean;
  playerNo: number;
}

const Hand = ({
  cardHandler,
  cardsToDiscard,
  hand,
  handNo,
  isBlackJack,
  isHandTurn,
  isMultiHand,
  isPlayerTurn,
  playerNo,
}: HandProps) => {
  const styles =
    isPlayerTurn && (!isMultiHand || (isMultiHand && isHandTurn))
      ? activeStyle
      : normalStyle;
  // cardsToDiscard is expected to be a stable reference (see GameTable defaults).
  const cardsToDiscardSet = new Set(cardsToDiscard);
  const handWeight = hand.weight || 0;

  return (
    <>
      <Typography variant="h4" style={styles}>
        {isBlackJack
          ? `${handWeight > 21 ? "Bust" : "Hand"}: ${handWeight}`
          : null}
      </Typography>
      {hand.cards.map((card, i) => {
        const dropped: boolean = cardsToDiscardSet.has(i);
        return card ? (
          <span
            key={card.name + card.suit}
            style={{
              display: "inline-block",
              width: 62,
              textAlign: "center",
              paddingBlock: 5,
            }}
          >
            <Card
              onToggle={
                cardHandler ? () => cardHandler(playerNo, handNo, i) : undefined
              }
              selected={cardHandler || dropped ? dropped : undefined}
              name={card.name}
              suit={card.suit}
            />
          </span>
        ) : null;
      })}
    </>
  );
};

export default Hand;

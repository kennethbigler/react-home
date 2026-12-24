import { memo, useState, type CSSProperties } from "react";
import { red } from "@mui/material/colors";
import styles from "./Card.styles";
import { Typography, useTheme } from "@mui/material";

interface CardProps {
  cardHandler?: (playerNo: number, handNo: number, cardNo: number) => void;
  cardNo: number;
  dropped: boolean;
  handNo: number;
  name: string;
  playerNo: number;
  suit: string;
}

const Card = memo(
  ({
    dropped,
    suit,
    name,
    cardHandler,
    playerNo,
    handNo,
    cardNo,
  }: CardProps) => {
    const theme = useTheme();
    // Poker controls discards. Blackjack marks cards locally for this hand.
    const [marked, setMarked] = useState(false);
    const selected = dropped || (!cardHandler && marked);
    // Poker's 3px border sits 2px outside the card. Blackjack stays flush.
    const borderOffset = dropped ? 5 : 0;
    const handleClick = () => {
      if (cardHandler) cardHandler(playerNo, handNo, cardNo);
      else setMarked((previous) => !previous);
    };
    // checking color based off suits: ♣♦♥♠
    const cardColor: CSSProperties = {
      color: suit === "♣" || suit === "♠" ? "black" : red[500],
      backgroundColor: selected ? red[100] : "white",
    };

    return (
      <button
        aria-label={`Select ${name}${suit}`}
        aria-pressed={selected}
        style={{ ...styles.cardFace, ...cardColor }}
        onClick={handleClick}
      >
        {/* Keep the button's native focus outline independent of selection. */}
        {selected ? (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              pointerEvents: "none",
              inset: -borderOffset,
              border: `3px solid ${theme.palette.error.main}`,
              borderRadius: styles.cardFace.borderRadius + borderOffset,
            }}
          />
        ) : null}
        <div style={styles.cardTitle}>{name + suit}</div>
        <Typography variant="h4" style={{ ...styles.suit, ...cardColor }}>
          {suit}
        </Typography>
      </button>
    );
  },
);

Card.displayName = "Card";

export default Card;

import { Box, Typography } from "@mui/material";
import {
  describeKnowledge,
  inferAuctionKnowledge,
} from "./bidding/auction-knowledge";
import type { AuctionState } from "./bidding/types";
import { colorSuits } from "@/components/games/bridge/suitColor";

interface AuctionKnowledgeProps {
  state: AuctionState;
  myHcp: number;
}

const LABEL = { partner: "Partner", lho: "Left opp", rho: "Right opp" };

/** "What we know so far": each other player's promised range, from the auction only. */
export default function AuctionKnowledge({
  state,
  myHcp,
}: AuctionKnowledgeProps) {
  const all = inferAuctionKnowledge(state);
  const seats = all.filter((k) => k.calls.some((c) => c.call !== "Pass"));
  const partner = all.find((k) => k.relationship === "partner");
  if (seats.length === 0) return null;
  const partnerKnown = partner && (partner.hcpMin > 0 || partner.hcpMax < 37);
  return (
    <Box sx={{ mb: 2 }} aria-label="What we know so far">
      <Typography variant="subtitle2" gutterBottom>
        What We Know So Far
      </Typography>
      <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
        {seats.map((k) => (
          <Typography component="li" variant="body2" key={k.seat}>
            <strong>{LABEL[k.relationship]}:</strong>{" "}
            {colorSuits(describeKnowledge(k))}
          </Typography>
        ))}
        {partnerKnown ? (
          <Typography component="li" variant="body2">
            <strong>Our side:</strong> {myHcp + partner.hcpMin}
            {partner.hcpMax >= 37 ? "+" : `–${myHcp + partner.hcpMax}`} HCP
            combined (game ≈ 25, slam ≈ 33)
          </Typography>
        ) : null}
      </Box>
    </Box>
  );
}

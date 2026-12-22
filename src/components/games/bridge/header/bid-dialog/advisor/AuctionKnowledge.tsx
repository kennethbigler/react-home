import { Box, Typography } from "@mui/material";
import { useId } from "react";
import {
  describeKnowledge,
  hcpNarrowed,
  inferAuctionKnowledge,
  MAX_HCP,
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
  const headingId = useId();
  const all = inferAuctionKnowledge(state);
  const partner = all.find((k) => k.relationship === "partner");
  const partnerKnown = partner && hcpNarrowed(partner);
  // Players who have bid, plus a partner whose pass already limited them.
  const seats = all.filter(
    (k) =>
      k.calls.some((c) => c.call !== "Pass") ||
      (k.relationship === "partner" && partnerKnown),
  );
  if (seats.length === 0) return null;
  return (
    <Box component="section" sx={{ mb: 2 }} aria-labelledby={headingId}>
      <Typography variant="subtitle2" gutterBottom id={headingId}>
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
            {partner.hcpMax >= MAX_HCP ? "+" : `–${myHcp + partner.hcpMax}`} HCP
            combined (game ≈ 25, slam ≈ 33)
          </Typography>
        ) : null}
      </Box>
    </Box>
  );
}

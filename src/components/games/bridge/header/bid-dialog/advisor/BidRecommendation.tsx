import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Chip,
  Divider,
  List,
  ListItem,
  ListItemText,
  Paper,
  Typography,
} from "@mui/material";
import type { AlternativeBid } from "./bidding/alternatives";
import type { BidRecommendation as BidRecommendationType } from "./bidding/types";
import { colorSuits } from "@/components/games/bridge/suitColor";

interface BidRecommendationProps {
  recommendation: BidRecommendationType;
  /** Other calls the advisor considered, with what would make each right. */
  alternatives?: AlternativeBid[];
  /** Optional "what we know so far" panel, shown above Why This Bid. */
  knowledge?: React.ReactNode;
}

const CONFIDENCE_COLOR: Record<string, "success" | "warning" | "error"> = {
  high: "success",
  medium: "warning",
  low: "error",
};

export default function BidRecommendation({
  recommendation: rec,
  alternatives = [],
  knowledge,
}: BidRecommendationProps) {
  const closeCall = alternatives.find((a) => a.closeCall);
  const {
    bid,
    category,
    reasoning,
    handAnalysis,
    whatYourBidTellsPartner,
    expectedResponses,

    note,
    alternativeBid,
  } = rec;
  const confidence =
    closeCall && rec.confidence === "high" ? "medium" : rec.confidence;

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Recommended Bid
      </Typography>
      {/* Main bid display */}
      <Paper
        elevation={2}
        sx={{
          p: 2,
          mb: 2,
          display: "flex",
          alignItems: "center",
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Typography
          variant="h4"
          component="span"
          aria-label="Recommended bid"
          sx={{
            fontWeight: "bold",
          }}
        >
          {colorSuits(bid)}
        </Typography>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
          <Typography
            variant="subtitle1"
            sx={{
              color: "text.secondary",
            }}
          >
            {colorSuits(category)}
          </Typography>
          <Chip
            label={`Confidence: ${confidence.charAt(0).toUpperCase() + confidence.slice(1)}`}
            color={CONFIDENCE_COLOR[confidence]}
            size="small"
            aria-label={`Confidence level: ${confidence}`}
          />
        </Box>
      </Paper>
      {closeCall ? (
        <Typography variant="body2" role="note" sx={{ mb: 2 }}>
          <span aria-hidden="true">⚖️</span> <strong>Close call:</strong>{" "}
          {colorSuits(bid)} or {colorSuits(closeCall.bid)} — one HCP decides it.
          Your judgment counts here.
        </Typography>
      ) : null}
      {/* Hand analysis */}
      <Box
        sx={{
          mb: 2,
        }}
      >
        <Typography variant="subtitle2" gutterBottom>
          Your Hand Analysis
        </Typography>
        <Typography
          variant="body2"
          sx={{
            color: "text.secondary",
          }}
        >
          {handAnalysis.description}
        </Typography>
      </Box>
      <Divider sx={{ mb: 2 }} />
      {knowledge}
      {/* Why this bid */}
      <Box
        sx={{
          mb: 2,
        }}
      >
        <Typography variant="subtitle2" gutterBottom>
          Why This Bid
        </Typography>
        <Typography variant="body2">{colorSuits(reasoning)}</Typography>
      </Box>
      {/* What it tells partner */}
      <Box
        sx={{
          mb: 2,
        }}
      >
        <Typography variant="subtitle2" gutterBottom>
          What It Tells Partner
        </Typography>
        <Typography
          variant="body2"
          sx={{
            color: "primary.main",
          }}
        >
          {colorSuits(whatYourBidTellsPartner)}
        </Typography>
      </Box>
      {/* Alternative bid */}
      {alternativeBid ? (
        <Box
          sx={{
            mb: 2,
          }}
        >
          <Typography variant="subtitle2" gutterBottom>
            Alternative Bid
          </Typography>
          <Chip
            label={colorSuits(alternativeBid)}
            variant="outlined"
            size="small"
          />
        </Box>
      ) : null}
      {/* Other bids considered, with why not */}
      {alternatives.length > 0 ? (
        <Box sx={{ mb: 2 }}>
          <Typography variant="subtitle2" gutterBottom>
            Other Bids Considered
          </Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {alternatives.map((alt) => (
              <Typography component="li" variant="body2" key={alt.bid}>
                <strong>{colorSuits(alt.bid)}</strong> — {alt.whyNot}.{" "}
                <Box
                  component="span"
                  sx={{ display: "block", color: "text.secondary" }}
                >
                  {colorSuits(alt.label)}
                </Box>
              </Typography>
            ))}
          </Box>
        </Box>
      ) : null}
      {/* Note / caveat */}
      {note ? (
        <Paper
          variant="outlined"
          sx={{
            p: 1.5,
            mb: 2,
            bgcolor: "warning.light",
            borderColor: "warning.main",
            color: "black",
          }}
        >
          <Typography variant="body2" role="note" sx={{ color: "black" }}>
            <span aria-hidden="true">⚠️</span> {note}
          </Typography>
        </Paper>
      ) : null}
      {/* Expected partner responses accordion */}
      {expectedResponses.length > 0 && (
        <Accordion>
          <AccordionSummary
            expandIcon={<ExpandMoreIcon />}
            aria-controls="partner-responses-content"
            id="partner-responses-header"
          >
            <Typography variant="subtitle2">
              Expected Partner Responses ({expectedResponses.length})
            </Typography>
          </AccordionSummary>
          <AccordionDetails>
            <List dense disablePadding>
              {expectedResponses.map((resp, i) => (
                <ListItem key={i} sx={{ px: 0 }}>
                  <ListItemText
                    primary={
                      <Typography
                        variant="body2"
                        component="span"
                        sx={{
                          fontWeight: "bold",
                        }}
                      >
                        {colorSuits(resp.partnerBid)}
                      </Typography>
                    }
                    secondary={
                      <>
                        <Typography variant="body2" component="span">
                          {" "}
                          {colorSuits(resp.meaning)}
                        </Typography>
                        {resp.yourRebid ? (
                          <Typography
                            variant="caption"
                            sx={{
                              display: "block",
                              color: "primary.main",
                            }}
                          >
                            Your rebid: {colorSuits(resp.yourRebid)}
                          </Typography>
                        ) : null}
                      </>
                    }
                  />
                </ListItem>
              ))}
            </List>
          </AccordionDetails>
        </Accordion>
      )}
    </Box>
  );
}

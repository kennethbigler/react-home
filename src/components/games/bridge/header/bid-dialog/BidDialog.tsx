import { Button } from "@mui/material";
import { useState } from "react";
import InfoPopup from "@/components/common/info-popover/InfoPopup";
import { getRelatives } from "./advisor/bidding/positions";
import type { BiddingPosition } from "./advisor/bidding/types";
import BidAdvisor from "./BidAdvisor";
import BiddingTable from "./BiddingTable";
import TabGroup from "@/components/common/tab-group/TabGroup";

const BidDialog = () => {
  const [position, setPosition] = useState<BiddingPosition>(1);
  const [resetKey, setResetKey] = useState(0);

  const newGame = () => {
    setPosition((current) => getRelatives(current).lho);
    setResetKey((key) => key + 1);
  };

  return (
    <InfoPopup title="Bid" maxWidth={false} disableBackdropClose>
      <TabGroup
        label="Bid dialog tabs"
        tabBarSx={{
          position: "sticky",
          top: 0,
          bgcolor: "background.paper",
          zIndex: 1,
        }}
        endAdornment={
          <Button
            onClick={newGame}
            variant="outlined"
            size="small"
            color="secondary"
            sx={{ flexShrink: 0 }}
          >
            New Game
          </Button>
        }
        tabs={[
          {
            label: "Bid Advisor",
            content: (
              <BidAdvisor
                key={resetKey}
                initialPosition={position}
                onPositionChange={setPosition}
              />
            ),
          },
          { label: "Cheat Sheet", content: <BiddingTable /> },
        ]}
      />
    </InfoPopup>
  );
};

export default BidDialog;

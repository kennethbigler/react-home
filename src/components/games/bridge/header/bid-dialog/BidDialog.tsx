import { Button } from "@mui/material";
import { useState } from "react";
import InfoPopup from "@/components/common/info-popover/InfoPopup";
import { useAtom, useSetAtom } from "jotai";
import { biddingPositionAtom, nextDealAtom } from "@/jotai/bridge-atom";
import BidAdvisor from "./BidAdvisor";
import BiddingTable from "./BiddingTable";
import TabGroup from "@/components/common/tab-group/TabGroup";

const BidDialog = () => {
  const [position, setPosition] = useAtom(biddingPositionAtom);
  const nextDeal = useSetAtom(nextDealAtom);
  const [resetKey, setResetKey] = useState(0);

  const newGame = () => {
    nextDeal();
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

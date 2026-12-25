import { Button } from "@mui/material";
import InfoPopup from "@/components/common/info-popover/InfoPopup";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import {
  biddingPositionAtom,
  dealIdAtom,
  nextDealAtom,
} from "@/jotai/bridge-atom";
import BidAdvisor from "./BidAdvisor";
import BiddingTable from "./BiddingTable";
import TabGroup from "@/components/common/tab-group/TabGroup";

const BidDialog = () => {
  const [position, setPosition] = useAtom(biddingPositionAtom);
  const nextDeal = useSetAtom(nextDealAtom);
  const dealId = useAtomValue(dealIdAtom);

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
            onClick={() => nextDeal()}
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
                key={dealId}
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

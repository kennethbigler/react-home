import {
  Card,
  CardActionArea,
  CardContent,
  CardHeader,
  Divider,
  Grid,
  Typography,
} from "@mui/material";
import type { ExpenseEntryColor } from "@/apis/budget";
import readableTextColor from "../shared/readableTextColor";
import type { CompCalcEntry, CompEntry } from "@/jotai/comp-calc-atom";
import dateObj from "@/apis/DateHelper";
import usDollar from "@/apis/usDollar";

interface CompEntryCardProps {
  compEntry: CompEntry;
  compCalcEntry: CompCalcEntry;
  compEntryCount: number;
  stockColor?: ExpenseEntryColor;
  adjustedValueDescriptionId?: string;
  onClick: () => void;
}

const CompEntryCard = ({
  compEntry: {
    entryDate,
    salary,
    bonus,
    stockTick,
    priceThen,
    grantDuration,
    grantQty,
  },
  compCalcEntry: {
    stock,
    stockAdj,
    total,
    totalAdj,
    netDiff,
    grantThen,
    grantNow,
  },
  compEntryCount,
  stockColor,
  adjustedValueDescriptionId,
  onClick,
}: CompEntryCardProps) => (
  <Grid
    size={{
      xs: 12,
      md: 6,
      lg: 4,
      xl: 3,
      xxl: compEntryCount > 4 ? 2 : undefined,
      xxxl: compEntryCount > 6 ? 1 : undefined,
    }}
  >
    <Card>
      <CardActionArea
        onClick={onClick}
        aria-label={`Edit compensation entry for ${dateObj(entryDate).format("MMMM Y")}`}
        aria-describedby={adjustedValueDescriptionId}
      >
        <Grid container>
          <Grid size={stockTick ? 6 : 12}>
            <CardHeader title="Salary" />
            <CardContent>
              <Typography>
                Date: {dateObj(entryDate).format("MMMM Y")}
              </Typography>
              <Typography>Salary: {usDollar.format(salary)}</Typography>
              {bonus > 0 && (
                <Typography>Bonus: {usDollar.format(bonus)}</Typography>
              )}
              {stock > 0 && (
                <>
                  <Divider aria-hidden />
                  <Typography>Stock: {usDollar.format(stock)}</Typography>
                  <Typography>*Stock: {usDollar.format(stockAdj)}</Typography>
                </>
              )}
              <Divider aria-hidden />
              <Typography>Total: {usDollar.format(total)}</Typography>
              <Typography sx={{ display: "inline" }}>*Total:</Typography>
              <Typography
                color="warning"
                sx={{
                  fontWeight: "fontWeightBold",
                  display: "inline",
                  marginLeft: 1,
                }}
              >
                {usDollar.format(totalAdj)}
              </Typography>
              {netDiff !== 0 && (
                <>
                  <Divider aria-hidden />
                  <Typography sx={{ display: "inline" }}>Net:</Typography>
                  <Typography
                    color={netDiff > 0 ? "success" : "error"}
                    sx={{
                      fontWeight: "fontWeightBold",
                      display: "inline",
                      marginLeft: 1,
                    }}
                  >
                    {usDollar.format(netDiff)}
                  </Typography>
                </>
              )}
            </CardContent>
          </Grid>
          {stockTick ? (
            <Grid size={6}>
              <CardHeader title="Stock Grant" />
              <CardContent>
                <Typography sx={{ display: "inline" }}>Ticker:</Typography>
                <Typography
                  sx={(theme) => ({
                    fontWeight: "fontWeightBold",
                    display: "inline",
                    marginLeft: 1,
                    ...(stockColor
                      ? { color: readableTextColor(theme, stockColor) }
                      : {}),
                  })}
                >
                  {stockTick}
                </Typography>
                {priceThen > 0 && (
                  <Typography>Price: {usDollar.format(priceThen)}</Typography>
                )}
                {grantQty > 0 && (
                  <>
                    <Typography>Grant Qty: {grantQty}</Typography>
                    <Typography>Duration: {grantDuration} years</Typography>
                    <Divider aria-hidden />
                    <Typography>Grant: {usDollar.format(grantThen)}</Typography>
                    <Typography>*Grant: {usDollar.format(grantNow)}</Typography>
                  </>
                )}
              </CardContent>
            </Grid>
          ) : null}
        </Grid>
      </CardActionArea>
    </Card>
  </Grid>
);

export default CompEntryCard;

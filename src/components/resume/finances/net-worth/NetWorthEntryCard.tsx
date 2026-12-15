import {
  Card,
  CardActionArea,
  CardContent,
  CardHeader,
  Divider,
  Grid,
  Typography,
} from "@mui/material";
import type {
  NetWorthCalcEntry,
  NetWorthCategoryColors,
  NetWorthEntry,
} from "@/jotai/net-worth-atom";
import FinanceMetricRow from "../shared/FinanceMetricRow";
import { financeEntryCardSx } from "../shared/financeLayout";
import { getOwnColor } from "../shared/chartPalette";
import readableTextColor from "../shared/readableTextColor";
import dateObj from "@/apis/DateHelper";
import usDollar from "@/apis/usDollar";

interface NetWorthEntryCardProps {
  entry: NetWorthEntry;
  calcEntry: NetWorthCalcEntry;
  categories: string[];
  categoryColors?: NetWorthCategoryColors;
  onClick: () => void;
}

const NetWorthEntryCard = ({
  entry: { entryDate, amounts },
  calcEntry: { total, netDiff },
  categories,
  categoryColors = {},
  onClick,
}: NetWorthEntryCardProps) => (
  <Grid
    size={{
      xs: 12,
      sm: 6,
      md: 4,
      lg: 3,
      xl: 2,
      xxl: 1,
    }}
  >
    <Card sx={financeEntryCardSx}>
      <CardActionArea
        onClick={onClick}
        aria-label={`Edit net worth entry for ${dateObj(entryDate).format("MMMM Y")}`}
      >
        <CardHeader title={dateObj(entryDate).format("MMMM Y")} />
        <CardContent>
          {categories.map((category) =>
            amounts[category] > 0 ? (
              <Typography key={category} component="div">
                <Typography
                  component="span"
                  sx={(theme) => {
                    const named = getOwnColor(categoryColors, category);
                    return named
                      ? { color: readableTextColor(theme, named) }
                      : {};
                  }}
                >
                  {category}:
                </Typography>{" "}
                {usDollar.format(amounts[category])}
              </Typography>
            ) : null,
          )}
          <Divider aria-hidden />
          <FinanceMetricRow
            label="Total:"
            value={usDollar.format(total)}
            color="warning"
          />
          {netDiff !== 0 && (
            <>
              <Divider aria-hidden />
              <FinanceMetricRow
                label="Net:"
                value={usDollar.format(netDiff)}
                color={netDiff > 0 ? "success" : "error"}
              />
            </>
          )}
        </CardContent>
      </CardActionArea>
    </Card>
  </Grid>
);

export default NetWorthEntryCard;

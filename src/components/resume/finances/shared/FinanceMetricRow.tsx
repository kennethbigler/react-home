import { Typography, type TypographyProps } from "@mui/material";

const metricValueSx = {
  fontWeight: "fontWeightBold",
  display: "inline",
  marginLeft: 1,
} as const;

interface FinanceMetricRowProps {
  label: string;
  value: string;
  color?: TypographyProps["color"];
}

/** Inline label + emphasized value used on finance entry cards. */
const FinanceMetricRow = ({ label, value, color }: FinanceMetricRowProps) => (
  <>
    <Typography sx={{ display: "inline" }}>{label}</Typography>
    <Typography color={color} sx={metricValueSx}>
      {value}
    </Typography>
  </>
);

export default FinanceMetricRow;

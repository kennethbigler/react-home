import { useId } from "react";
import {
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  type SelectChangeEvent,
  type SxProps,
  type Theme,
  Typography,
} from "@mui/material";
import { type ExpenseEntryColor, expenseEntryColors } from "@/apis/budget";

const categoryColorOptions: ReadonlyArray<{
  value: ExpenseEntryColor | "";
  label: string;
}> = [
  { value: "", label: "Default (None)" },
  ...expenseEntryColors.map((color) => ({
    value: color,
    label: color.charAt(0).toUpperCase() + color.slice(1),
  })),
];

interface ColorSelectProps {
  value?: ExpenseEntryColor;
  onChange: (color?: ExpenseEntryColor) => void;
  label?: string;
  sx?: SxProps<Theme>;
}

const ColorSelect = ({
  value,
  onChange,
  label = "Color (Optional)",
  sx,
}: ColorSelectProps) => {
  const labelId = useId();
  const handleChange = (event: SelectChangeEvent) => {
    const nextColor = event.target.value as ExpenseEntryColor | "";
    onChange(nextColor || undefined);
  };

  return (
    <FormControl size="small" fullWidth sx={{ mt: 2, mb: 1, ...sx }}>
      <InputLabel id={labelId}>{label}</InputLabel>
      <Select
        labelId={labelId}
        value={value ?? ""}
        label={label}
        onChange={handleChange}
      >
        {categoryColorOptions.map(({ value: optionValue, label }) => (
          <MenuItem key={label} value={optionValue}>
            <Typography color={optionValue}>{label}</Typography>
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
};

export default ColorSelect;

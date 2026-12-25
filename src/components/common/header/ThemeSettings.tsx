import { useState } from "react";
import { useAtom } from "jotai";
import SettingsIcon from "@mui/icons-material/Settings";
import {
  Box,
  type Color,
  FormControlLabel,
  IconButton,
  MenuItem,
  Popover,
  Stack,
  Switch,
  TextField,
} from "@mui/material";
import * as colors from "@mui/material/colors";
import themeAtom from "@/jotai/theme-atom";

const palettes = Object.entries({
  Red: colors.red,
  Pink: colors.pink,
  Purple: colors.purple,
  "Deep Purple": colors.deepPurple,
  Indigo: colors.indigo,
  Blue: colors.blue,
  "Light Blue": colors.lightBlue,
  Cyan: colors.cyan,
  Teal: colors.teal,
  Green: colors.green,
  "Light Green": colors.lightGreen,
  Lime: colors.lime,
  Yellow: colors.yellow,
  Amber: colors.amber,
  Orange: colors.orange,
  "Deep Orange": colors.deepOrange,
  Brown: colors.brown,
  Grey: colors.grey,
  "Blue Grey": colors.blueGrey,
});
const paletteByShade = new Map<string, Color>(
  palettes.map(([, color]) => [color[500], color]),
);

export function ThemeSettings() {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const open = Boolean(anchor);

  return (
    <>
      <IconButton
        aria-label="Settings"
        aria-haspopup="dialog"
        aria-expanded={open}
        color="inherit"
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        <SettingsIcon />
      </IconButton>
      <Popover
        open={open}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          paper: { role: "dialog", "aria-label": "Theme settings" },
        }}
      >
        <ThemeControls />
      </Popover>
    </>
  );
}

function ThemeControls() {
  const [theme, setTheme] = useAtom(themeAtom);
  return (
    <Stack spacing={2} sx={{ p: 2, width: 240, maxWidth: "100%" }}>
      <FormControlLabel
        label="Dark"
        control={
          <Switch
            color="secondary"
            checked={theme.mode === "dark"}
            onChange={(_, dark) => {
              setTheme({ ...theme, mode: dark ? "dark" : "light" });
            }}
          />
        }
      />
      {(["primary", "secondary"] as const).map((role) => (
        <TextField
          key={role}
          select
          size="small"
          label={role === "primary" ? "Primary" : "Secondary"}
          value={theme[role][500]}
          onChange={(event) => {
            const palette = paletteByShade.get(event.target.value);
            if (palette) setTheme({ ...theme, [role]: palette });
          }}
        >
          {palettes.map(([name, color]) => (
            <MenuItem key={name} value={color[500]}>
              <Box
                component="span"
                sx={{
                  display: "inline-block",
                  width: 16,
                  height: 16,
                  mr: 1,
                  verticalAlign: "middle",
                  borderRadius: "50%",
                  bgcolor: role === "primary" ? color[500] : color.A400,
                  border: 1,
                  borderColor: "divider",
                }}
              />
              {name}
            </MenuItem>
          ))}
        </TextField>
      ))}
    </Stack>
  );
}

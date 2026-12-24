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
import themeAtom, { darkTheme, lightTheme } from "@/jotai/theme-atom";

const palettes: Record<string, Color> = {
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
};

export function ThemeSettings() {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [theme, setTheme] = useAtom(themeAtom);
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
        <Stack spacing={2} sx={{ p: 2, width: 240, maxWidth: "100%" }}>
          <FormControlLabel
            label="Dark"
            control={
              <Switch
                color="secondary"
                checked={theme.mode === "dark"}
                onChange={(_, dark) => {
                  const defaults = dark ? darkTheme : lightTheme;
                  setTheme({
                    ...theme,
                    mode: defaults.mode,
                    primary: theme.customPrimary
                      ? theme.primary
                      : defaults.primary,
                  });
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
                const palette = Object.values(palettes).find(
                  (color) => color[500] === event.target.value,
                );
                if (palette)
                  setTheme(
                    role === "primary"
                      ? { ...theme, primary: palette, customPrimary: true }
                      : { ...theme, secondary: palette },
                  );
              }}
            >
              {Object.entries(palettes).map(([name, color]) => (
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
      </Popover>
    </>
  );
}

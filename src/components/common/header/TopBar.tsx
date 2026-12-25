import type { CSSProperties, MouseEventHandler } from "react";
import { useAtomValue } from "jotai";
import MenuIcon from "@mui/icons-material/Menu";
import themeAtom from "@/jotai/theme-atom";
import { AppBar, IconButton, Toolbar, Typography } from "@mui/material";

import { ThemeSettings } from "./ThemeSettings";

const spanTopStyles: CSSProperties = { left: 0, right: 0, top: 0 };

interface TopBarProps {
  /** change the color scheme of the icon */
  textColor: "inherit" | "primary" | "secondary" | "default" | undefined;
  /** callback called onClick of Icon or Menu text */
  toggleOpen: MouseEventHandler;
}

const TopBar = ({ toggleOpen, textColor }: TopBarProps) => {
  const theme = useAtomValue(themeAtom);

  return (
    <AppBar
      sx={{
        "@media (display-mode: standalone)": {
          bgcolor: "primary.main",
          color: "primary.contrastText",
          backgroundImage: "none",
        },
      }}
      style={spanTopStyles}
      className={`header-${theme.mode}-theme`}
    >
      <Toolbar disableGutters>
        <div className="flex-container">
          <div style={{ alignItems: "center" }}>
            <IconButton
              aria-label="Menu"
              onClick={toggleOpen}
              color={textColor}
              sx={{ "@media (display-mode: standalone)": { color: "inherit" } }}
              title="Icon Menu Button"
              size="large"
            >
              <MenuIcon />
              <Typography variant="h6" color={textColor}>
                &nbsp;Menu
              </Typography>
            </IconButton>
          </div>
          <div style={{ marginRight: 15 }}>
            <ThemeSettings />
          </div>
        </div>
      </Toolbar>
    </AppBar>
  );
};

export default TopBar;

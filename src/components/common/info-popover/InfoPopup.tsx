import { useId, useState, type ReactElement, type ReactNode } from "react";
import type { MuiColors } from "@/@types/mui";
import { outlinedContrastSx } from "@/apis/outlinedButtonSx";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
} from "@mui/material";

interface InfoPopupProps {
  disableBackdropClose?: boolean;
  /** set button variant */
  buttonVariant?: "text" | "contained" | "outlined";
  /** set the color of the button */
  buttonColor?: MuiColors;
  /** button content */
  buttonText?: string | ReactElement;
  /** button full width */
  fullWidth?: boolean;
  /** title content */
  title: string | ReactElement;
  /** max width of the popup */
  maxWidth?: "xs" | "sm" | "md" | "lg" | "xl" | false;
  /** popup content */
  children: ReactNode | ReactNode[];
  /** set the color of the button */
  onSave?: () => void;
}

const InfoPopup = ({
  disableBackdropClose = false,
  buttonColor = "primary",
  buttonText,
  buttonVariant = "contained",
  fullWidth = false,
  title,
  maxWidth = "md",
  children,
  onSave,
}: InfoPopupProps) => {
  const titleId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const handleOpen = () => setIsOpen(true);
  const handleClose = () => setIsOpen(false);

  const handleSave = () => {
    if (onSave) {
      onSave();
    }
    handleClose();
  };

  const buttonLabel = typeof title === "string" ? title : undefined;
  const outlinedSx =
    buttonVariant === "outlined" ? outlinedContrastSx(buttonColor) : undefined;

  return (
    <>
      <Button
        aria-label={typeof buttonText === "string" ? undefined : buttonLabel}
        color={buttonColor}
        fullWidth={fullWidth}
        sx={outlinedSx}
        variant={buttonVariant}
        onClick={handleOpen}
      >
        {buttonText || title}
      </Button>
      <Dialog
        aria-labelledby={titleId}
        onClose={(_, reason) => {
          if (disableBackdropClose && reason === "backdropClick") return;
          handleClose();
        }}
        open={isOpen}
        maxWidth={maxWidth}
        fullWidth
      >
        <DialogTitle id={titleId}>{title}</DialogTitle>
        <DialogContent>{children}</DialogContent>
        <DialogActions>
          {onSave ? (
            <Button color="secondary" onClick={handleSave}>
              Save
            </Button>
          ) : null}
          <Button color="primary" onClick={handleClose}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default InfoPopup;

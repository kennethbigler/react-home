import type { TextFieldProps } from "@mui/material";

type SlotProps = NonNullable<TextFieldProps["slotProps"]>;

/** Error + aria props for finance dialog TextFields tied to a validation Alert. */
const dialogFieldA11y = (
  invalid: boolean,
  errorId: string,
  extraSlotProps?: SlotProps,
): Pick<TextFieldProps, "error" | "slotProps"> => {
  if (!invalid) {
    return extraSlotProps ? { slotProps: extraSlotProps } : {};
  }

  return {
    error: true,
    slotProps: {
      ...extraSlotProps,
      htmlInput: {
        ...(typeof extraSlotProps?.htmlInput === "object"
          ? extraSlotProps.htmlInput
          : undefined),
        "aria-invalid": true,
        "aria-describedby": errorId,
      },
    },
  };
};

export default dialogFieldA11y;

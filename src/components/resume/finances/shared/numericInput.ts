/** Controlled number-field value: `""` while the field is cleared. */
export type NumericValue = number | "";

/** Parses a number input's raw string; empty or non-finite input becomes `""`. */
export const parseNumericInput = (raw: string): NumericValue => {
  if (raw === "") return "";
  const parsed = parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : "";
};

/** Treats a cleared field as zero. */
export const toNumber = (value: NumericValue): number =>
  value === "" ? 0 : value;

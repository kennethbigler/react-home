import type { ReactNode } from "react";
import { Alert } from "@mui/material";
import ExpandableCard from "@/components/common/expandable-card";

interface FinanceEntriesSectionProps {
  emptyMessage: string;
  hasEntries: boolean;
  graphs: ReactNode;
  actions: ReactNode;
  display?: ReactNode;
}

/** Shared Comp / Net Worth layout: charts or empty alert + Entries card. */
const FinanceEntriesSection = ({
  emptyMessage,
  hasEntries,
  graphs,
  actions,
  display,
}: FinanceEntriesSectionProps) => (
  <>
    {hasEntries ? (
      graphs
    ) : (
      <Alert severity="warning" sx={{ mb: 2 }}>
        {emptyMessage}
      </Alert>
    )}
    <ExpandableCard title="Entries">
      {actions}
      {hasEntries ? display : null}
    </ExpandableCard>
  </>
);

export default FinanceEntriesSection;

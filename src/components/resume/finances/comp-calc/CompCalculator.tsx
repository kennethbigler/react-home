import compCalcAtom, { compCalcRead } from "@/jotai/comp-calc-atom";
import useFinanceEntries from "../shared/useFinanceEntries";
import FinanceEntriesSection from "../shared/FinanceEntriesSection";
import CompActions from "./CompActions";
import Graphs from "./graphs/Graphs";
import CompEntryDisplay from "./CompEntryDisplay";

const CompCalculator = () => {
  const {
    entries: compEntries,
    calcEntries: compCalcEntries,
    entryDialog,
    saveEntry,
    removeEntry,
  } = useFinanceEntries(compCalcAtom, compCalcRead);

  const hasEntries = compEntries.length > 0;

  return (
    <FinanceEntriesSection
      emptyMessage="Add a comp entry to see compensation data."
      hasEntries={hasEntries}
      graphs={
        <Graphs compEntries={compEntries} compCalcEntries={compCalcEntries} />
      }
      actions={
        <CompActions
          compEntries={compEntries}
          entryDialog={entryDialog}
          saveCompEntry={saveEntry}
          removeCompEntry={removeEntry}
        />
      }
      display={
        <CompEntryDisplay
          compEntries={compEntries}
          compCalcEntries={compCalcEntries}
          onClick={entryDialog.openEdit}
        />
      }
    />
  );
};

export default CompCalculator;

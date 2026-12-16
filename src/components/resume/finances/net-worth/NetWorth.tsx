import NetWorthActions from "./NetWorthActions";
import Graphs from "./graphs/Graphs";
import NetWorthEntryDisplay from "./NetWorthEntryDisplay";
import useNetWorthEntries from "./useNetWorthEntries";
import FinanceEntriesSection from "../shared/FinanceEntriesSection";

const NetWorth = () => {
  const {
    entries,
    calcEntries,
    categories,
    categoryColors,
    entryDialog,
    saveEntry,
    removeEntry,
    saveCategories,
    saveCategoryColors,
  } = useNetWorthEntries();

  const hasEntries = entries.length > 0;

  return (
    <FinanceEntriesSection
      emptyMessage="Add a net worth entry to see net worth data."
      hasEntries={hasEntries}
      graphs={
        <Graphs
          entries={entries}
          calcEntries={calcEntries}
          categories={categories}
          categoryColors={categoryColors}
        />
      }
      actions={
        <NetWorthActions
          entries={entries}
          categories={categories}
          categoryColors={categoryColors}
          entryDialog={entryDialog}
          saveEntry={saveEntry}
          removeEntry={removeEntry}
          saveCategories={saveCategories}
          saveCategoryColors={saveCategoryColors}
        />
      }
      display={
        <NetWorthEntryDisplay
          entries={entries}
          calcEntries={calcEntries}
          categories={categories}
          categoryColors={categoryColors}
          onClick={entryDialog.openEdit}
        />
      }
    />
  );
};

export default NetWorth;

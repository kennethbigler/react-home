import { useState } from "react";
import { useAtom } from "jotai";
import type { ExpenseEntryColor } from "@/apis/budget";
import stockAtom, { stockColorsAtom } from "@/jotai/stock-atom";

/** Stock price/color CRUD + dialog open state for Comp Calculator. */
const useStockEntries = () => {
  const [stockEntries, setStockEntries] = useAtom(stockAtom);
  const [stockColors, setStockColors] = useAtom(stockColorsAtom);
  const [openStock, setOpenStock] = useState(false);
  const [editStockTick, setEditStockTick] = useState("");

  const closeStockModal = () => setOpenStock(false);
  const openNewStock = () => {
    setEditStockTick("");
    setOpenStock(true);
  };
  const openEditStock = (stock: string) => () => {
    setEditStockTick(stock);
    setOpenStock(true);
  };

  const addStockEntry = (
    stock: string,
    price: number,
    color?: ExpenseEntryColor,
  ) => {
    const nextEntries = { ...stockEntries };
    const nextColors = { ...stockColors };
    if (editStockTick && editStockTick !== stock) {
      delete nextEntries[editStockTick];
      delete nextColors[editStockTick];
    }
    nextEntries[stock] = price;
    if (color) {
      nextColors[stock] = color;
    } else {
      delete nextColors[stock];
    }
    setStockEntries(nextEntries);
    setStockColors(nextColors);
    closeStockModal();
  };

  const removeStockEntry = (stock: string) => () => {
    const nextEntries = { ...stockEntries };
    delete nextEntries[stock];
    const nextColors = { ...stockColors };
    delete nextColors[stock];
    setStockEntries(nextEntries);
    setStockColors(nextColors);
    closeStockModal();
  };

  return {
    stockEntries,
    stockColors,
    openStock,
    editStockTick,
    openNewStock,
    openEditStock,
    closeStockModal,
    addStockEntry,
    removeStockEntry,
  };
};

export default useStockEntries;

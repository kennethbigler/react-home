import { useCallback, useMemo, useState } from "react";
import { Box, Button } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import type { NetWorthCategoryColors } from "@/jotai/net-worth-atom";
import BreakdownPie from "@/components/resume/finances/shared/BreakdownPie";
import {
  categoryChartColors,
  resolveCategoryChartColor,
} from "@/components/resume/finances/shared/chartPalette";
import { BreakdownCategoriesDialog } from "./BreakdownCategoriesDialog";
import { buildNetWorthBreakdownPieData } from "./buildNetWorthBreakdownPieData";

interface BreakdownChartProps {
  categories: string[];
  amounts: Record<string, number>;
  categoryColors?: NetWorthCategoryColors;
}

const BreakdownChart = ({
  categories,
  amounts,
  categoryColors = {},
}: BreakdownChartProps) => {
  const theme = useTheme();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [hiddenCategories, setHiddenCategories] = useState<Set<string>>(
    () => new Set(),
  );

  const visibleHiddenCategories = useMemo(
    () =>
      new Set(
        [...hiddenCategories].filter((category) =>
          categories.includes(category),
        ),
      ),
    [categories, hiddenCategories],
  );

  const toggleCategoryVisibility = useCallback(
    (category: string, visible: boolean) => {
      setHiddenCategories((prev) => {
        const next = new Set(prev);
        if (visible) {
          next.delete(category);
        } else {
          next.add(category);
        }
        return next;
      });
    },
    [],
  );

  const data = useMemo(
    () =>
      buildNetWorthBreakdownPieData(
        categories,
        amounts,
        visibleHiddenCategories,
        (name, index) =>
          resolveCategoryChartColor(theme, name, index, categoryColors),
      ),
    [categories, amounts, visibleHiddenCategories, theme, categoryColors],
  );

  return (
    <Box>
      <BreakdownPie
        title="Net Worth Breakdown"
        data={data}
        colors={categoryChartColors}
      />
      <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 1 }}>
        <Button size="small" onClick={() => setDialogOpen(true)}>
          Categories
        </Button>
      </Box>
      <BreakdownCategoriesDialog
        open={dialogOpen}
        categories={categories}
        amounts={amounts}
        hiddenCategories={visibleHiddenCategories}
        onClose={() => setDialogOpen(false)}
        onToggle={toggleCategoryVisibility}
      />
    </Box>
  );
};

export default BreakdownChart;

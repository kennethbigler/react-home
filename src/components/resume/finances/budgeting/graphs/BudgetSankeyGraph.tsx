import { useMemo } from "react";
import { useAtomValue } from "jotai";
import { useTheme } from "@mui/material/styles";
import {
  Chart,
  Title,
  XAxis,
  YAxis,
  type ChartOptions,
  type Highcharts,
} from "@highcharts/react";
import { Accessibility } from "@highcharts/react/modules/Accessibility";
import { SankeySeries } from "@highcharts/react/series/Sankey";
import "@/components/common/highcharts/sankeyHighcharts";
import usDollar from "@/apis/usDollar";
import sortByEntryDate from "@/apis/sortByEntryDate";
import { ChartShell } from "@/components/common/highcharts/ChartShell";
import useChartRemountKey from "@/components/common/highcharts/useChartRemountKey";
import { useChartTextColor } from "@/components/common/highcharts/useChartTextColor";
import type { BudgetFlow, CategoryTotal } from "@/apis/budget";
import compCalcAtom from "@/jotai/comp-calc-atom";
import { stockColorsAtom } from "@/jotai/stock-atom";
import {
  buildBudgetSankeyData,
  BUDGET_WITHHOLDING_NODE_LABELS,
  getSankeyNodeClassName,
  getSankeyNodeSum,
  GROSS_INCOME_NODE,
  INCOME_NODE_LABELS,
  isCategorySankeyNode,
  isPayrollSankeyNode,
  PAYROLL_CATEGORY_KEY,
  UNALLOCATED_NODE,
} from "./chartData";
import { getBudgetSankeyNodeColors } from "./chartColors";

interface BudgetSankeyGraphProps {
  flow: BudgetFlow;
  selectedCategoryKey?: string | null;
  onCategorySelect: (categoryKey: string | null) => void;
}

type SankeyClickPoint = Highcharts.Point & {
  isNode?: boolean;
  id?: string;
};

const formatCurrency = (value: number) => usDollar.format(value);

const MIN_CHART_HEIGHT = 640;
/** Vertical room per outflow node so small categories keep a readable label. */
const HEIGHT_PER_OUTFLOW_NODE = 64;

/** Nodes that clear category selection when clicked (income, tax, unallocated). */
const CLEAR_SELECTION_NODE_IDS = new Set<string>([
  ...BUDGET_WITHHOLDING_NODE_LABELS,
  GROSS_INCOME_NODE,
  UNALLOCATED_NODE,
  ...Object.values(INCOME_NODE_LABELS),
]);

/**
 * Static Sankey options — same visual pattern as Car/Cruise sankeys.
 * Values that differ from Highcharts defaults are intentional styling;
 * `borderWidth` is omitted (default is already 0).
 */
const chartOptions: ChartOptions = {
  chart: {
    type: "sankey",
    animation: { duration: 900, easing: "easeInOutSine" },
  },
  plotOptions: {
    sankey: {
      nodeWidth: 80,
      nodePadding: 14,
      linkColorMode: "gradient",
      linkOpacity: 0.45,
      curveFactor: 0.65,
      minLinkWidth: 2,
      dataLabels: {
        nodeFormat:
          '{point.name}<br/><span style="font-size:10px;font-weight:normal;opacity:0.8">{point.sumFormatted}</span>',
        style: {
          fontSize: "12px",
          fontWeight: "600",
          color: "contrast",
          textOutline: "none",
        },
        padding: [4],
        borderRadius: 2,
      },
      tooltip: {
        pointFormat:
          "<b>{point.weightFormatted}</b>: {point.fromNode.name} → {point.toNode.name}",
        nodeFormat:
          "<b>{point.name}</b><br/><span style='font-size:11px'>{point.sumFormatted} total</span>",
      },
    },
  },
  responsive: {
    rules: [
      {
        condition: { maxWidth: 600 },
        chartOptions: {
          plotOptions: {
            sankey: { nodeWidth: 50 },
          },
        },
      },
    ],
  },
};

const handleSankeyNodeClick = (
  point: SankeyClickPoint,
  categories: CategoryTotal[],
  onCategorySelect: (categoryKey: string | null) => void,
) => {
  if (!point.isNode) {
    return;
  }

  const nodeId = point.id ?? "";

  if (!nodeId) {
    return;
  }

  if (CLEAR_SELECTION_NODE_IDS.has(nodeId)) {
    onCategorySelect(null);
    return;
  }

  if (isPayrollSankeyNode(nodeId)) {
    onCategorySelect(PAYROLL_CATEGORY_KEY);
    return;
  }

  if (isCategorySankeyNode(nodeId, categories)) {
    const category = categories.find(({ heading }) => heading === nodeId);
    onCategorySelect(category?.categoryKey ?? null);
  }
};

const BudgetSankeyGraph = ({
  flow,
  selectedCategoryKey,
  onCategorySelect,
}: BudgetSankeyGraphProps) => {
  const muiTheme = useTheme();
  const titleColor = useChartTextColor();
  const stockColors = useAtomValue(stockColorsAtom);
  const latestTick = sortByEntryDate(useAtomValue(compCalcAtom)).at(
    -1,
  )?.stockTick;
  const stockNamed = latestTick ? stockColors[latestTick] : undefined;
  const stockHex = stockNamed ? muiTheme.palette[stockNamed].main : undefined;

  const { nodes, data } = useMemo(
    () =>
      buildBudgetSankeyData(
        flow,
        getBudgetSankeyNodeColors(muiTheme, stockHex),
      ),
    [flow, muiTheme, stockHex],
  );
  const remountKey = useChartRemountKey(data);

  const outflowNodeCount = nodes.filter(({ column }) => column === 2).length;
  const options: ChartOptions = {
    ...chartOptions,
    chart: {
      ...chartOptions.chart,
      height: Math.max(
        MIN_CHART_HEIGHT,
        outflowNodeCount * HEIGHT_PER_OUTFLOW_NODE,
      ),
    },
    plotOptions: {
      ...chartOptions.plotOptions,
      sankey: {
        ...chartOptions.plotOptions?.sankey,
        point: {
          events: {
            click() {
              handleSankeyNodeClick(this, flow.categories, onCategorySelect);
            },
          },
        },
      },
    },
  };

  const seriesData = data.map((link) => ({
    ...link,
    weightFormatted: formatCurrency(link.weight),
  }));

  const seriesNodes = nodes.map((node) => {
    const nodeSum = getSankeyNodeSum(node.id, data);
    const className = getSankeyNodeClassName(
      node.id,
      flow.categories,
      selectedCategoryKey,
    );

    return {
      ...node,
      sumFormatted: formatCurrency(nodeSum),
      className,
      borderColor: className ? muiTheme.palette.text.primary : undefined,
      borderWidth: className ? 3 : undefined,
    };
  });

  return (
    <ChartShell>
      <Chart
        // Highcharts sankey duplicates node labels on in-place updates; remount on data change.
        key={remountKey}
        options={options}
      >
        <Accessibility />
        <Title style={{ color: titleColor }}>Budget Flow (Annual)</Title>
        <XAxis visible={false} />
        <YAxis visible={false} />
        <SankeySeries
          options={{
            name: "Budget Flow (Annual)",
            keys: ["from", "to", "weight"],
            nodes: seriesNodes,
          }}
          data={seriesData}
        />
      </Chart>
    </ChartShell>
  );
};

BudgetSankeyGraph.displayName = "BudgetSankeyGraph";

export default BudgetSankeyGraph;

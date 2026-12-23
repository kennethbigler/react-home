import { appendFileSync } from "node:fs";
import { it } from "vitest";
import { caseToInputs } from "../saycbridge/saycbridge-hand";
import { getRecommendation } from "./router";
const cases: [string, string][] = JSON.parse(process.env.PROBE ?? "[]");
it("probe", () => {
  const out: string[] = [];
  for (const [hand, history] of cases) {
    try {
      const { hand: h, context } = caseToInputs({ id: "", group: "", hand, expected: "P", history, vul: "None" });
      const r = getRecommendation(h, context);
      out.push(`${history.padEnd(28)} ${hand.padEnd(20)} → ${r.bid.padEnd(5)} [${context.situation}] ${r.category} | ${r.reasoning.slice(0, 260)} || tells: ${r.whatYourBidTellsPartner}`);
    } catch (e) {
      out.push(`${history} ${hand} → ERROR ${String(e)}`);
    }
  }
  appendFileSync("/private/tmp/claude-504/s/527953092106/scratchpad/probe.txt", out.join("\n") + "\n");
});

#!/usr/bin/env node
/**
 * Fetches the saycbridge SAYC test expectations (github.com/eseidel/saycbridge,
 * BSD-3-Clause, src/tests/test_sayc.py) and writes them as JSON for the Bridge
 * Bid Advisor's regression suite (saycbridge-corpus.test.ts).
 *
 * Reports how many hands are new since the cached copy. New hands are then
 * checked by `npm run verify`: any that the advisor gets "wrong" must either be
 * fixed in the engine or listed (with a reason) in saycbridge-divergences.json.
 *
 * On network failure the cached corpus is kept (exit 0 when a cache exists).
 *
 * Usage: node scripts/fetch-saycbridge-tests.mjs [path/to/test_sayc.py]
 *   or:  npm run fetch-saycbridge-tests
 */

import { existsSync, readFileSync, writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = join(
  __dirname,
  "../src/components/games/bridge/header/bid-dialog/advisor/saycbridge/saycbridge-corpus.json",
);
const SOURCE_URL =
  "https://api.github.com/repos/eseidel/saycbridge/contents/src/tests/test_sayc.py";
const USER_AGENT = "react-home-bridge-advisor";

/** Remove a trailing `# comment` that is not inside a string; return both. */
function splitComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === "#") {
      return [line.slice(0, i), line.slice(i + 1).trim()];
    }
  }
  return [line, ""];
}

/** Stable id so divergence notes survive upstream reordering. */
function caseId(group, hand, history, vul) {
  const s = `${group}|${hand}|${history}|${vul}`;
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/**
 * Parses test_sayc.py: a dict of `"test_group": [ [hand, call, history?, vul?], … ]`
 * plus later `sayc_expectations["test_group"] = [ … ]` assignments.
 */
export function parseSaycExpectations(src) {
  const cases = [];
  let group = null;
  let pending = ""; // entry text carried across lines
  let pendingNote = "";
  for (const raw of src.split("\n")) {
    const [code, note] = splitComment(raw);
    const header =
      code.match(/^\s*"(test_[a-z0-9_]+)"\s*:\s*\[/) ??
      code.match(/^sayc_expectations\["(test_[a-z0-9_]+)"\]\s*=\s*\[/);
    if (header) {
      group = header[1];
      pending = "";
      continue;
    }
    if (!group) continue;
    pending += code;
    if (note) pendingNote = note;
    const entryRe = /\[\s*((?:["'][^"']*["']\s*,?\s*){2,4})\]/g;
    let m;
    let lastEnd = 0;
    while ((m = entryRe.exec(pending))) {
      const parts = [...m[1].matchAll(/["']([^"']*)["']/g)].map((p) => p[1]);
      const [hand, expected, history = "", vul = "None"] = parts;
      cases.push({
        id: caseId(group, hand, history, vul),
        group,
        hand,
        expected,
        history,
        vul,
        ...(pendingNote && { note: pendingNote }),
      });
      lastEnd = entryRe.lastIndex;
    }
    if (lastEnd > 0) {
      pending = pending.slice(lastEnd);
      pendingNote = "";
    }
    // An unterminated entry stays pending; anything else is noise.
    if (!/\[\s*["']/.test(pending)) pending = "";
  }
  return cases;
}

async function fetchSource() {
  const local = process.argv[2];
  if (local) return readFileSync(local, "utf8");
  const res = await fetch(SOURCE_URL, {
    headers: {
      Accept: "application/vnd.github.raw",
      "User-Agent": USER_AGENT,
    },
  });
  if (!res.ok) throw new Error(`test_sayc.py: HTTP ${res.status}`);
  const text = await res.text();
  if (!text.includes("sayc_expectations")) {
    throw new Error("test_sayc.py: unexpected content (blocked by a proxy?)");
  }
  return text;
}

const main = async () => {
  const cached = existsSync(OUTPUT_PATH)
    ? JSON.parse(readFileSync(OUTPUT_PATH, "utf8"))
    : null;
  let src;
  try {
    src = await fetchSource();
  } catch (err) {
    console.warn(`⚠️  ${err.message}`);
    if (cached) {
      console.warn("Keeping the cached saycbridge corpus.");
      return;
    }
    throw err;
  }
  const cases = parseSaycExpectations(src);
  if (cases.length < 100) {
    throw new Error(`Parsed only ${cases.length} saycbridge cases — aborting`);
  }
  const oldIds = new Set((cached?.cases ?? []).map((c) => c.id));
  const added = cases.filter((c) => !oldIds.has(c.id));
  const newIds = new Set(cases.map((c) => c.id));
  const removed = (cached?.cases ?? []).filter((c) => !newIds.has(c.id));
  const out = {
    source:
      "https://github.com/eseidel/saycbridge/blob/master/src/tests/test_sayc.py",
    license: "BSD-3-Clause — see LICENSE-saycbridge.txt",
    cases,
  };
  writeFileSync(OUTPUT_PATH, `${JSON.stringify(out, null, 2)}\n`);
  console.log(
    `saycbridge: ${cases.length} cases (${added.length} new, ${removed.length} removed)`,
  );
  if (added.length > 0) {
    console.log(
      "New hands — run `npm run test:no-watch -- saycbridge` and fix the engine or add a reason to saycbridge-divergences.json:",
    );
    for (const c of added.slice(0, 20)) {
      console.log(
        `  ${c.id}  ${c.group}  ${c.hand}  "${c.history}" → ${c.expected}`,
      );
    }
  }
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

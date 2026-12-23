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
 * On network failure, or a parse that looks broken (under 90% of the cached
 * case count), the cached corpus is kept (exit 0 when a cache exists).
 *
 * --check (used by the deploy script) only REPORTS new/removed hands: it never
 * writes the corpus and never fails, so a fixture refresh cannot change or
 * block a release. Refresh for real with the npm script, then run the tests.
 *
 * Usage: node scripts/fetch-saycbridge-tests.mjs [--check] [path/to/test_sayc.py]
 *   or:  npm run fetch-saycbridge-tests
 */

import { existsSync, readFileSync, renameSync, writeFileSync } from "fs";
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
/** A slow upstream must never hold up a deploy. */
const FETCH_TIMEOUT_MS = 15_000;
/** Bounds on parsing an upstream file, so a malformed one can't stall. */
const MAX_SOURCE_CHARS = 2_000_000;
const MAX_PENDING_CHARS = 2_000;
const CHECK_ONLY = process.argv.includes("--check");
const LOCAL_PATH = process.argv.slice(2).find((a) => !a.startsWith("--"));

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
function parseSaycExpectations(src) {
  if (src.length > MAX_SOURCE_CHARS) {
    throw new Error(
      `test_sayc.py is unexpectedly large (${src.length} characters)`,
    );
  }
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
    // An entry never spans more than a few lines: drop runaway text rather
    // than rescanning it on every line, but keep the latest entry start.
    if (pending.length > MAX_PENDING_CHARS) {
      pending = pending.slice(pending.lastIndexOf("["));
      if (pending.length > MAX_PENDING_CHARS) pending = "";
    }
    if (note) pendingNote = note;
    // Unambiguous: each quoted field is followed by optional spaces and at
    // most one comma, so a malformed entry can't cause heavy backtracking.
    const entryRe = /\[\s*((?:["'][^"']*["']\s*(?:,\s*)?){2,4})\]/g;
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
  if (LOCAL_PATH) return readFileSync(LOCAL_PATH, "utf8");
  const res = await fetch(SOURCE_URL, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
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
  let cached = null;
  try {
    cached = existsSync(OUTPUT_PATH)
      ? JSON.parse(readFileSync(OUTPUT_PATH, "utf8"))
      : null;
  } catch {
    console.warn(
      "⚠️  The cached saycbridge corpus is unreadable — refetching.",
    );
  }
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
  let cases;
  try {
    cases = parseSaycExpectations(src);
  } catch (err) {
    if (!cached) throw err;
    console.warn(`⚠️  ${err.message}. Keeping the cached saycbridge corpus.`);
    return;
  }
  const cachedCount = cached?.cases?.length ?? 0;
  if (cases.length < Math.max(100, cachedCount * 0.9)) {
    const msg = `Parsed only ${cases.length} saycbridge cases (cached: ${cachedCount}) — the upstream format may have changed`;
    if (cached) {
      console.warn(`⚠️  ${msg}. Keeping the cached saycbridge corpus.`);
      return;
    }
    throw new Error(msg);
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
  if (!CHECK_ONLY) {
    // Write then rename, so an interrupted refresh never truncates the corpus.
    const tmp = `${OUTPUT_PATH}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(out, null, 2)}\n`);
    renameSync(tmp, OUTPUT_PATH);
  }
  console.log(
    `saycbridge: ${cases.length} cases (${added.length} new, ${removed.length} removed)${CHECK_ONLY ? " — check only, corpus not changed" : ""}`,
  );
  if (added.length > 0) {
    console.log(
      CHECK_ONLY
        ? "New hands upstream — run `npm run fetch-saycbridge-tests`, then `npm run test:no-watch -- saycbridge`, and fix the engine or add a reason to saycbridge-divergences.json:"
        : "New hands — run `npm run test:no-watch -- saycbridge` and fix the engine or add a reason to saycbridge-divergences.json:",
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
    // A check never blocks the caller (e.g. a deploy).
    process.exit(CHECK_ONLY ? 0 : 1);
  });
}

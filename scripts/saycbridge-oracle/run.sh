#!/usr/bin/env bash
# saycbridge second opinion for the Bridge Bid Advisor.
#
# Simulates deals with the advisor (sim-audit.test.ts), then asks saycbridge's
# z3 bidder (github.com/eseidel/saycbridge, BSD-3-Clause) what it would call
# at every turn, and lists the disagreements to triage.
#
# First run: fetches a PINNED saycbridge revision and installs PINNED Python
# deps (z3-solver, networkx) into a venv OUTSIDE this repo. Needs Python 3.10+.
# The upstream code runs with your permissions, so the revision and versions
# below are fixed — review upstream changes before bumping them.
#
# Usage: npm run saycbridge-oracle -- [FIRST_SEED] [LAST_SEED]
#        npm run saycbridge-oracle -- --cases CASES.json
#          (CASES: [{"id", "hand": "C.D.H.S", "history", "vul", "expected"}])
set -euo pipefail

SAYCBRIDGE_REV="6d5c1c0b4ae42442aa9c3fb3010746a8a7cd5462"
PY_DEPS=("z3-solver==5.5.0.0" "networkx==3.7")

FIRST="${1:-1}"
LAST="${2:-500}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
CACHE="${SAYCBRIDGE_HOME:-$HOME/.cache/react-home-saycbridge}"
mkdir -p "$CACHE"
CACHE="$(cd "$CACHE" && pwd)"
OUT_DIR="$CACHE/out"

# ── saycbridge at the pinned revision ──────────────────────────────────────
if [ ! -d "$CACHE/.git" ]; then
  echo "Fetching saycbridge $SAYCBRIDGE_REV into $CACHE …"
  git -C "$CACHE" init -q
  git -C "$CACHE" remote add origin https://github.com/eseidel/saycbridge.git
fi
if [ "$(git -C "$CACHE" rev-parse HEAD 2>/dev/null || true)" != "$SAYCBRIDGE_REV" ]; then
  git -C "$CACHE" fetch -q --depth 1 origin "$SAYCBRIDGE_REV"
  git -C "$CACHE" checkout -q --detach "$SAYCBRIDGE_REV"
fi

# ── Python venv (a marker proves the install finished) ─────────────────────
MARKER="$CACHE/.venv/.deps-installed"
WANT="${PY_DEPS[*]}"
if [ ! -f "$MARKER" ] || [ "$(cat "$MARKER")" != "$WANT" ]; then
  PY=""
  for cand in $(compgen -c python3 | grep -E '^python3(\.[0-9]+)?$' | sort -t. -k2 -nr -u); do
    if "$cand" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)' 2>/dev/null; then
      PY="$cand"
      break
    fi
  done
  if [ -z "$PY" ]; then
    echo "❌ saycbridge needs Python 3.10+ (try: brew install python@3.12)" >&2
    exit 1
  fi
  echo "Creating the saycbridge venv with $PY …"
  rm -rf "$CACHE/.venv"
  "$PY" -m venv "$CACHE/.venv"
  "$CACHE/.venv/bin/pip" install --quiet "${PY_DEPS[@]}"
  echo "$WANT" > "$MARKER"
fi

mkdir -p "$OUT_DIR"
cd "$ROOT" # vitest paths below are repo-relative
if [ "$FIRST" = "--cases" ]; then
  if [ "${2:-}" = "" ] || [ ! -f "$LAST" ]; then
    echo "❌ usage: npm run saycbridge-oracle -- --cases CASES.json" >&2
    exit 1
  fi
  exec "$CACHE/.venv/bin/python" "$ROOT/scripts/saycbridge-oracle/oracle.py" \
    "$CACHE/src" --cases "$(cd "$(dirname "$LAST")" && pwd)/$(basename "$LAST")" "$OUT_DIR/cases.json"
fi

# ── Simulate (a fresh file per run; never report on a stale one) ───────────
DEALS="$OUT_DIR/deals.json"
rm -f "$DEALS"
SEEDS="$(node -e "const [a,b]=process.argv.slice(1).map(Number);console.log(Array.from({length:b-a+1},(_,i)=>a+i).join(','))" "$FIRST" "$LAST")"
echo "Simulating seeds $FIRST-$LAST …"
# (the sim writes its deals before its own assertion, so a failing check
# still leaves fresh data to inspect)
SIM_SEEDS="$SEEDS" SIM_JSON="$DEALS" \
  npx vitest run src/components/games/bridge/header/bid-dialog/advisor/sim-audit.test.ts -t "plays full" >"$OUT_DIR/sim.log" 2>&1 || true
node -e "
const fs = require('fs');
const [file, a, b] = process.argv.slice(1);
if (!fs.existsSync(file)) { console.error('❌ the simulation wrote no deals — see ' + file.replace(/deals\.json$/, 'sim.log')); process.exit(1); }
const seeds = JSON.parse(fs.readFileSync(file, 'utf8')).map((d) => d.seed);
const want = Array.from({ length: b - a + 1 }, (_, i) => Number(a) + i);
if (seeds.length !== want.length || seeds.some((s, i) => s !== want[i])) {
  console.error('❌ the deals file does not match seeds ' + a + '-' + b);
  process.exit(1);
}" "$DEALS" "$FIRST" "$LAST"

"$CACHE/.venv/bin/python" "$ROOT/scripts/saycbridge-oracle/oracle.py" \
  "$CACHE/src" "$DEALS" "$OUT_DIR/disagreements.json"

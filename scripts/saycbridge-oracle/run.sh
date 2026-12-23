#!/usr/bin/env bash
# saycbridge second opinion for the Bridge Bid Advisor.
#
# Simulates deals with the advisor (sim-audit.test.ts), then asks saycbridge's
# z3 bidder (github.com/eseidel/saycbridge, BSD-3-Clause) what it would call
# at every turn, and lists the disagreements to triage.
#
# First run: clones saycbridge and installs its Python deps (z3-solver,
# networkx) into a venv OUTSIDE this repo. Needs Python 3.10+.
#
# Usage: npm run saycbridge-oracle -- [FIRST_SEED] [LAST_SEED]
#        npm run saycbridge-oracle -- --cases CASES.json
#          (CASES: [{"id", "hand": "C.D.H.S", "history", "vul", "expected"}])
set -euo pipefail

FIRST="${1:-1}"
LAST="${2:-500}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
CACHE="${SAYCBRIDGE_HOME:-$HOME/.cache/react-home-saycbridge}"
OUT_DIR="$CACHE/out"

if [ ! -d "$CACHE/src" ]; then
  echo "Cloning saycbridge into $CACHE …"
  git clone --depth 1 https://github.com/eseidel/saycbridge.git "$CACHE"
fi
if [ ! -x "$CACHE/.venv/bin/python" ]; then
  PY="$(command -v python3.13 || command -v python3.12 || command -v python3.11 || command -v python3.10 || true)"
  if [ -z "$PY" ]; then
    echo "❌ saycbridge needs Python 3.10+ (try: brew install python@3.12)" >&2
    exit 1
  fi
  echo "Creating the saycbridge venv with $PY …"
  "$PY" -m venv "$CACHE/.venv"
  "$CACHE/.venv/bin/pip" install --quiet "z3-solver>=4.8.17" "networkx>=2.8.3"
fi

mkdir -p "$OUT_DIR"
if [ "$FIRST" = "--cases" ]; then
  exec "$CACHE/.venv/bin/python" "$ROOT/scripts/saycbridge-oracle/oracle.py" \
    "$CACHE/src" --cases "$(cd "$(dirname "$LAST")" && pwd)/$(basename "$LAST")" "$OUT_DIR/cases.json"
fi
DEALS="$OUT_DIR/deals.json"
SEEDS="$(node -e "const [a,b]=process.argv.slice(1).map(Number);console.log(Array.from({length:b-a+1},(_,i)=>a+i).join(','))" "$FIRST" "$LAST")"
echo "Simulating seeds $FIRST-$LAST …"
SIM_SEEDS="$SEEDS" SIM_JSON="$DEALS" \
  npx vitest run src/components/games/bridge/header/bid-dialog/advisor/sim-audit.test.ts -t "plays full" >/dev/null 2>&1 || true
node -e "const n=require(process.argv[1]).length;if(n!==Number(process.argv[2])){console.error('❌ simulated '+n+' deals, expected '+process.argv[2]);process.exit(1)}" "$DEALS" "$((LAST - FIRST + 1))"

"$CACHE/.venv/bin/python" "$ROOT/scripts/saycbridge-oracle/oracle.py" \
  "$CACHE/src" "$DEALS" "$OUT_DIR/disagreements.json"

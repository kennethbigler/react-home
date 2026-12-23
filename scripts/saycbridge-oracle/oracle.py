"""
saycbridge second opinion for the Bridge Bid Advisor.

Reads simulated deals (sim-audit.test.ts with SIM_JSON=...) and asks
saycbridge's z3 bidder (github.com/eseidel/saycbridge, BSD-3-Clause) what it
would call at every turn, given the same 13 cards and the same auction so far.
Writes every disagreement to a JSON file and prints a summary.

saycbridge is a second opinion, not the truth: it misses ~11% of its own SAYC
test hands. Triage each disagreement against the sayc-bridge skill.

Usage: python oracle.py SAYCBRIDGE_SRC DEALS_JSON OUT_JSON
       python oracle.py SAYCBRIDGE_SRC --cases CASES_JSON OUT_JSON
CASES_JSON: [{"id", "hand": "C.D.H.S", "history", "vul", "expected"}].
"""
import json
import os
import sys
from collections import Counter
from multiprocessing import Pool

# absolute: the workers chdir into it before importing
if len(sys.argv) < 4 or (sys.argv[2] == "--cases" and len(sys.argv) < 5):
    sys.exit(__doc__)
SRC = os.path.abspath(sys.argv[1])
sys.path.insert(0, SRC)

_bidder = None


def _init():
    global _bidder
    os.chdir(SRC)  # the bidder loads data relative to src/
    sys.stdout = open(os.devnull, "w")  # silence the engine's own warnings
    from z3b.bidder import Bidder

    _bidder = Bidder()


def _judge(deal):
    out = []
    names = []
    for c in deal["calls"]:
        # DefaultPass ("no rule fits") and engine crashes are "no opinion"
        theirs = rule = None
        try:
            theirs, rule = _call_for(
                deal["hands"][c["seat"] - 1], " ".join(names), deal["vul"]
            )
        except Exception as err:
            print(f"seed {deal['seed']}: saycbridge error {err!r}", file=sys.stderr)
        out.append(
            {
                "seed": deal["seed"],
                "seat": c["seat"],
                "vul": deal["vul"],
                "history": " ".join(names),
                "hand": deal["hands"][c["seat"] - 1],
                "advisor": c["call"],
                "saycbridge": theirs,
                "rule": rule,
                "category": c["category"],
            }
        )
        names.append(c["call"])
    return out


def _call_for(hand_str, history_str, vul):
    from core.callhistory import CallHistory
    from core.hand import Hand

    sel = _bidder.call_selection_for(
        Hand.from_cdhs_string(hand_str),
        CallHistory.from_string(history_str, "N", vul),
    )
    if sel is None or sel.rule.name == "DefaultPass":
        return None, None
    return sel.call.name, sel.rule.name


def _judge_case(case):
    try:
        theirs, rule = _call_for(case["hand"], case["history"], case.get("vul", "None"))
    except Exception as err:
        theirs, rule = None, f"error: {err!r}"
    return {**case, "saycbridge": theirs, "rule": rule}


def check_cases(cases_path, out_path):
    with open(cases_path) as f:
        cases = json.load(f)
    with Pool(initializer=_init) as pool:
        judged = pool.map(_judge_case, cases, chunksize=8)
    opinion = [j for j in judged if j["saycbridge"] is not None]
    differ = [j for j in opinion if j["saycbridge"] != j.get("expected")]
    with open(out_path, "w") as f:
        json.dump(judged, f, indent=1)
    print(
        f"cases: {len(cases)}  saycbridge had an opinion: {len(opinion)}  "
        f"agree: {len(opinion) - len(differ)}  differ: {len(differ)}"
    )
    for d in differ:
        print(
            f"  {d.get('id', '')}  {d['hand']}  [{d['history']}]  "
            f"expected {d.get('expected')}  saycbridge {d['saycbridge']} ({d['rule']})"
        )
    print(f"\nAll results: {out_path}")


def main():
    if sys.argv[2] == "--cases":
        return check_cases(sys.argv[3], sys.argv[4])
    deals_path, out_path = sys.argv[2], sys.argv[3]
    with open(deals_path) as f:
        deals = json.load(f)
    with Pool(initializer=_init) as pool:
        judged = [j for js in pool.map(_judge, deals, chunksize=4) for j in js]
    opinion = [j for j in judged if j["saycbridge"] is not None]
    differ = [j for j in opinion if j["saycbridge"] != j["advisor"]]
    with open(out_path, "w") as f:
        json.dump(differ, f, indent=1)
    print(
        f"deals: {len(deals)}  calls: {len(judged)}  saycbridge had an opinion: "
        f"{len(opinion)}  agree: {len(opinion) - len(differ)} "
        f"({100 * (len(opinion) - len(differ)) / max(1, len(opinion)):.1f}%)  "
        f"disagree: {len(differ)}"
    )
    print("\nMost common disagreements (advisor category → saycbridge call):")
    for (cat, rule, call), n in Counter(
        (d["category"], d["rule"], d["saycbridge"]) for d in differ
    ).most_common(30):
        print(f"  {n:4}  {cat}  →  {call} ({rule})")
    print(f"\nAll disagreements: {out_path}")


if __name__ == "__main__":
    main()

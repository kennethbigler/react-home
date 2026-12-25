# Bridge Bid Advisor — SAYC app audit

Use this when auditing (or fixing) the **react-home** Bridge Bid Advisor so
recommendations, reasoning, and bid-meaning tooltips stay SAYC-accurate.

## Goals

Verify, for each seat at each call:

1. **Recommended bid** matches SAYC (this skill’s `references/`).
2. **Reasoning copy** matches that bid (not a leftover from another path).
3. **Partner / opponent bid meanings** (i-icon tooltips) are plausible from the
   auction alone — not from knowing the other hands.

Fix bugs and copy in code as you go. Prefer small, targeted changes in
the engine modules over rewriting the UI.

## Code map (react-home)

| Piece | Path |
|-------|------|
| Bid Advisor UI | `src/components/games/bridge/header/bid-dialog/BidAdvisor.tsx` |
| Hand + auction inputs | `…/advisor/HandInput.tsx`, `…/advisor/AuctionContext.tsx` |
| Recommendation panels | `…/advisor/BidRecommendation.tsx` — *Your Hand Analysis*, *Why This Bid*, *What It Tells Partner* |
| Bid i-icon (tooltip) | `AuctionContext.tsx` → `getBidMeaning(...)` |
| Engine | `…/advisor/bidding/` — `router.ts` (`getRecommendation`), `derive-situation.ts`, one module per auction phase. Import modules directly (no barrel). |
| Seeded full-deal sim | `…/advisor/sim-audit.test.ts` |

Entry points the UI and the sim both use: `deriveSituation` → `getRecommendation`;
tooltips use `getBidMeaning`.

## Information fog (mandatory)

- When judging **what seat N should bid**, pretend you only see seat N’s hand +
  the public auction + vulnerability. Do **not** use the other three hands to
  “improve” the call.
- You *may* use all four hands after the deal to debug *why* the engine failed
  (e.g. illegal double, wrong Blackwood step) — but the expected bid is still
  the fogged SAYC call.
- Tooltip text (`getBidMeaning`) is auction-based interpretation. It does not
  need to name the exact holding; it must not contradict SAYC meanings for that
  sequence.

## Fast path: `sim-audit.test.ts`

Run the seeded simulator first — it deals, auto-plays all four seats through
`getRecommendation`, checks legality / safety-net fallbacks, and dumps
`getBidMeaning` partner/opp views.

```bash
# Default seeds 43,44,45 — write a transcript
SIM_OUT=/tmp/bridge-sim.txt npm run test:no-watch -- \
  src/components/games/bridge/header/bid-dialog/advisor/sim-audit.test.ts

# Custom seeds
SIM_SEEDS=100,101,102 SIM_OUT=/tmp/bridge-sim.txt npm run test:no-watch -- \
  src/components/games/bridge/header/bid-dialog/advisor/sim-audit.test.ts
```

- Auto-flags (illegal level, illegal Double, “Auction Past Recommended Bid” /
  “Intended Bid No Longer Available” safety nets, non-terminating auction) must
  be empty.
- Auto-clean ≠ SAYC-correct. Still spot-check transcript lines (`why:`,
  `tells:`, `partner-view:` / `opp-view:`) against this skill.
- Prefer fixing engine bugs so `sim-audit` stays green; don’t weaken its
  legality checks to silence failures.

## saycbridge corpus (known-answer regression)

`advisor/saycbridge/saycbridge-corpus.test.ts` runs ~919 hand + auction →
expected-call cases from saycbridge (BSD-3). Every case must match, or be
listed in `saycbridge-divergences.json` with a verdict:

| Verdict | Meaning |
|---------|---------|
| `ENGINE_GAP` | Advisor is wrong — fix the engine, then delete the entry |
| `UPSTREAM_DEBATABLE` / `UPSTREAM_WRONG` | Advisor's call is acceptable per SAYC |
| `NEEDS_CARD_DETAIL` | Needs exact cards the advisor deliberately doesn't ask for |

- Target: **zero `ENGINE_GAP` entries** (reached Dec 2026, 724/919 exact
  matches). Fix the engine; only re-verdict a case when the advisor's call
  matches what SAYC/triage names correct and saycbridge alone differs.
- Small pattern fixes live in `opener-rebid-refinements.ts` and
  `second-turn-refinements.ts` (applied after the base handlers);
  auction-aware wrappers live in `situation-handlers.ts`.
- **Strict simulation.** `SIM_STRICT=1 SIM_SEEDS=… SIM_OUT=…` adds round-trip
  checks (forcing call passed, game force stopped below game, tooltip vs
  maker range/forcing mismatch, a "game" pass below game). The default suite
  runs them on 5,000 deals; run fresh seed ranges (e.g. 40001+) to find new
  cases. Build seed lists with `node -e`, and check the deal count.
- **Round-trip every new call.** When a rule makes a new call, run partner's
  NEXT turn on the extended auction and check `getBidMeaning` for it: the
  common bug is a call partner's handler (or the tooltip) reads differently —
  e.g. passing a forcing bid, or reading a natural escape as a transfer.
  Add the pair to `bidding/auction-regressions.test.ts`.
- The test fails when a listed case starts passing — delete its entry.
- `npm run fetch-saycbridge-tests` refreshes the corpus. Deploy only runs it with `--check`, which reports new hands without changing the corpus.
  New hands that fail must be fixed or triaged into the divergences file.
- Hand strings are `clubs.diamonds.hearts.spades`; dealer is North.

## saycbridge oracle (second opinion on fresh deals) — use it every audit

> ⭐ This is the primary bug finder. Manual review rounds kept finding new
> bugs at a steady rate and never converged; the oracle surfaced ~3× more
> clear errors in one run. Start every audit here.

`npm run saycbridge-oracle -- FIRST LAST` simulates seeds FIRST–LAST with the
advisor, then asks saycbridge's own z3 bidder what it would call at every
turn (same 13 cards, same auction). First run fetches a **pinned** saycbridge
revision and **pinned** Python deps into a Python 3.12+ venv in
`~/.cache/react-home-saycbridge` (outside the repo; override with
`SAYCBRIDGE_HOME`). The upstream code runs with your permissions — review it
before bumping `SAYCBRIDGE_REV` / `PY_DEPS` in
`scripts/saycbridge-oracle/run.sh`. Output: agreement rate, the most common
disagreement patterns, and `out/disagreements.json` in that folder.

- saycbridge is **not** ground truth: it misses ~11% of its own SAYC test
  hands, sees all low cards (the UI only asks about honors and key tens), and reads the
  advisor's earlier calls with its own meanings. Its `DefaultPass` ("no rule
  fits") counts as no opinion.
- Triage each disagreement: `ADVISOR_WRONG` (clear SAYC error from the
  available information) / `SAYCBRIDGE_WRONG` / `JUDGMENT`. Fix only
  `ADVISOR_WRONG`, with a regression in `bidding/auction-regressions.test.ts`.
- Expect ~78% agreement where saycbridge has an opinion; watch for clusters
  (one advisor category → one saycbridge rule), which point at a rule bug.
- **Check specific hands** (a new regression test, a divergence entry, a
  user's question): `npm run saycbridge-oracle -- --cases FILE.json`, where
  FILE is `[{"id": "my-case", "hand": "AK3.Q52.K8.QJ974", "history": "1C P
  1H", "vul": "None", "expected": "1S"}]` (hand = clubs.diamonds.hearts.spades,
  13 cards). It prints saycbridge's call for each case and where it
  differs from `expected`. Run it over `bidding/auction-regressions.test.ts`
  cases when adding new ones: a disagreement is a prompt to re-check against
  this skill, not an automatic change.
- Delegate triage of a large disagreement list to SAYC-expert subagents
  (split ~250 lines each), with the skill files as the source of truth.

## Manual / UI audit loop (when copy or UI state matters)

Use the Bid Advisor as each seat in turn (or drive the same APIs the UI uses).

1. **Deal** a full deck into four 13-card hands (or reuse a `sim-audit` seed).
2. Set vulnerability to match the deal under test.
3. **Seat 1:** enter only seat 1’s suit counts and J/Q/K/A holdings (and the ten if asked). Empty auction → note **Recommended Bid** + the three
   explanation panels.
4. **Seat 2:** clear hand; enter seat 2’s cards; put seat 1’s call into Auction
   Context → note recommendation + copy.
5. Repeat for **seats 3 and 4**, always filling prior calls for this round.
6. When the round is full, advance: move completed round into Auction Context,
   clear the current round, return to seat 1 for the next round with the full
   prior auction.
7. Continue until the auction ends (three passes after a bid, or four passes /
   passed out). Confirm final contract presentation is sensible.
8. Along the way, open the **i** control on others’ bids and check tooltip text
   via `getBidMeaning` / UI.

### Per-call checklist

| Surface | Check |
|---------|--------|
| Recommended Bid | Legal (above auction floor); SAYC-correct for fogged hand |
| Your Hand Analysis | Counts / shape match the entered hand |
| Why This Bid | Explains *this* bid and situation (opening, response, overcall, …) |
| What It Tells Partner | Matches what partner is entitled to assume |
| i-icon on prior bids | Plausible SAYC meaning from auction; partner vs opp voice OK |
| Confidence / notes / alternatives | Not contradictory; alternatives still legal if shown |

## Pass criteria

- Fix every SAYC or copy defect found (engine and/or UI strings).
- Run the saycbridge oracle on fresh seeds and triage it; every clear
  `ADVISOR_WRONG` gets a fix and a regression test.
- Keep running new deals (vary seeds / vulnerability) until you have **3
  consecutive complete auctions** with:
  - no `sim-audit` auto-flags (when using the sim), and
  - no manual SAYC / explanation defects on any call.
- Re-run relevant unit tests (`bidding-logic.test.ts`, `sim-audit.test.ts`,
  Bid Advisor tests) after code changes; use `npm run verify` before calling the
  audit done if you touched production bidding code.

## What “done” looks like

Short report to the user:

- Seeds / deals audited (or “UI-only N deals”).
- Defects found → files fixed (or “none”).
- Confirmation of **3 clean deals in a row**.
- Residual risks (rare conventions, untested competitive branches, etc.).

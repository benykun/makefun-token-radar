# Launchscope — Token Launch Radar (make.fun `token-radar-01`)

[![make.fun bounty](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/benykun/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01)
[![Reward](https://make.fun/badge/token-radar-01/benykun/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

Entry for the make.fun bounty [Build the best token launch radar](https://make.fun/bounty/token-radar-01).

A token launch radar for the make.fun bounty "Build the best token launch radar"
($1,325 pool, ends Dec 14). Entry for @benytono24.

`main.ts` (the kit starter, byte-for-byte) reads the sealed DefiLlama snapshot
at `/input/snapshot.json`, scores the pre-token protocols with the model in
`lib/model.ts`, writes `/output/board.json` (226 rows), writes the dashboard's
`data.js`, copies `dashboard/` + `screenshots/` to `/output`, and writes
`/output/dossier.json` with the vendored `vendor/makefun-board.ts`
(byte-for-byte the kit file).

## The model (`launchscope-2`, in `lib/model.ts`)

`implied = TVL × peer × growth × maturity × breadth`, one function for every row:

- **peer** — median market-cap/TVL of the snapshot's *live-token* protocols in the
same category (≥3 peers), shrunk toward the global live median (×0.214) by
n/(n+4), clamped [0.05, 2.5]. Categories with no live peers use the global median.
- **growth** — 1 + clamp(change_7d, −60, +120)/100 × 0.5.
- **maturity** — 0.6 + min(age_days, 1095)/1095 × 0.4 (unknown age: 365).
- **breadth** — 1 + 0.03 × min(chains − 1, 5).

The board is the watchlist (all 40) plus every rankable pre-token protocol
*below* the $50M floor (186 early rows). Above the floor, a pre-token protocol
the watchlist leaves out was excluded by the house's own rule (wrapped / staked /
bridged product, versioned pool, exchange product), so the board never promotes
one — WBTC and USDT0 do not appear. Each row carries 6 farm steps with costs and
times, derived from its category, chains, TVL, age and 7-day drift.

## The dashboard (`dashboard/`)

"Launchscope": dark radar theme, stats header, the model stated in one line,
a top-10 implied-value bar chart, sortable/filterable board (search, category,
chain, risk flag, watchlist-only), a Live tokens tab (the comparables the peer
multiples are priced from), and a per-protocol detail panel that recomputes the
row's implied value from its own figures and lists its farm plan. Renders fully
offline from `data.js`. Dashboard source is 26,662 bytes — whole in the dossier.

## Run it

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <kit>/input/snapshot.json
```

Verified: exit 0, two runs byte-identical, board passes every gate row
(coverage 40/40, ranks 1..226, farm steps 20..600 chars, screenshots
1240×880 JPEG at 146–185 KB).

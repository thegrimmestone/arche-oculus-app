# Arche Tuning node catalog — `arche-nodes.json`

Data for the Arche Oculus app's **"Total applied effects"** panel.
Built 2026-12-02 from Nexon's public metadata (no API key):

- Node definitions: `https://open.api.nexon.com/static/tfd/meta/en/arche-tuning-node.json` (174 nodes)
- Stat names: `https://open.api.nexon.com/static/tfd/meta/en/stat.json` (280 stats; 52 are used by nodes)

All 174 nodes are present, keyed by `node_id`. **Zero unmatched stat_ids and zero
unmatched nodes** — every `stat_id` in the node metadata resolved to a name in
`stat.json`, and every node with effects is mapped. Nothing was invented.

## File format

```json
{
  "101510051": {
    "name": "Enhanced Skill Power",
    "tier": "Tier1",
    "effects": [
      { "stat": "Skill Power", "value": 41.605, "op": "Add" }
    ]
  },
  "101500105": { "name": "Mutant Cell Slot", "tier": "None", "effects": [] }
}
```

- `tier` is Nexon's `tier_id`: `"Tier1" | "Tier2" | "Tier3" | "None"`.
  It matches the tier encoded in the 5th digit of `node_id`
  (`10151…` = Tier1, `10152…` = Tier2, `10153…` = Tier3) for all 174 nodes.
- `effects[].op` is Nexon's `operator_type`: `"Multiply"` or `"Add"`.
  - **Multiply** = a percentage bonus. The value **is** the percent
    (e.g. `5.8` means +5.8%). Display with a `%` sign.
  - **Add** = a flat bonus added to the stat. Display as a plain number
    (no `%`), **except** for the percentage-point stats listed under
    "Scaling" below, whose values are percentage points (display with `%`).
- `value` is **display-ready**: already scaled (see "Scaling") and rounded to
  3 decimal places to remove float noise (e.g. `59.599999999999994` → `59.6`).
- Nodes with no effects are included with `"effects": []` (7 nodes — see below).
  They contribute nothing to totals.
- No image URLs are embedded (keeps the file small — 40 KB, 174 nodes).
- 95 distinct name+tier combinations: many `node_id`s are different board
  positions of the same node type and share name/tier/effects
  (e.g. the 5× "Enhanced Skill Power" Tier1 nodes `101510051`–`101510055`).

### The 7 no-effect nodes (`"effects": []`)

| node_id | name | type |
|---|---|---|
| 101500002 | Tuning Starting Point | Start |
| 101500003 | Tuning Connection Point | Connect |
| 101500101 – 101500105 | Mutant Cell Slot (×5) | Hole |

Mutant Cell Slots have no effects in Nexon's node metadata: the effect comes
from the Mutant Cell equipped in the slot, and the TFD Hub profile response
does **not** expose which Mutant Cell (if any) is equipped. The app must treat
these as contributing nothing — do not try to read a Mutant Cell from the
profile response.

## How the app computes "Total applied effects"

Input: `archeTuning.activeNodeKeys` from the TFD Hub profile, e.g.
`"101510051:10:11"`. Format is `nodeId:x:y` (board coordinates) — only the
part before the first `:` is the `node_id`; the coordinates are irrelevant
to totals.

Algorithm:

1. For each key in `activeNodeKeys`, take `node_id = key.split(":")[0]` and
   look it up in this catalog.
2. Count **each occurrence separately** — the same `node_id` can appear many
   times (different board positions of the same node type), and each
   occurrence adds its effects once. (In the Bunny sample below,
   `101510051` appears 14 times.)
3. Sum values per `(stat name, op)` pair. **Keep Multiply and Add separate
   for the same stat** — they are different kinds of bonus and must never be
   merged into one number.
4. Display each total with its op: Multiply totals as `+X%`, Add totals as
   `+X` (or `+X%` for the percentage-point Add stats — see "Scaling").
   Negative totals (Skill Cost, Incoming Damage Modifier) display with `−`.
5. Node keys not found in the catalog (should not happen — all 174 are here)
   should be skipped and logged, not crash the totals.
6. Tuning points used is the **sum of each selected node's `required_tuning_point`** (`cost` in this catalog): Tier1/Tier2 cost 1, Tier3 costs 5, Mutant Cell Slots and the Starting Point cost 0, a Tuning Connection Point costs 1. It is **not** the node count — a Tier3 node costs 5, so 37 nodes can be 40 points (Ultimate Bunny: 27×1 + 8×1 + 1×5 + 1×0 = 40). The app's `tuningPointsUsed()` in `arche.js` computes this; the display is "points used / 40".

Note on stacking: these totals are **sums of the nodes' stated bonuses**, which
is what the game/TFD Hub show as applied effects. This file does not model how
the game engine compounds them into final character stats.

## Scaling — the per-stat divisors

Nexon's metadata stores some `Add` values ×100 relative to the in-game display
value. The divisor was decided **per stat**, from evidence, not by guessing:

### ÷100 — proven by official Nexon patch notes

| Stat | Raw (T1 / T2 / T3) | Display (this file) | Evidence |
|---|---|---|---|
| Skill Power | 4160.5 / 80093.1 / 102976.9 | 41.605 / 800.931 / 1029.769 | Patch 1.3.7 (2025-10-16) table: Common 41.605, Rare 800.931, Ultimate 1029.769. Also sanity: a reactor's total Skill Power is ~17,700–19,300, so a single node cannot add 102,976. |
| Additional Attack Chance | 200 / 500 / 1200 | 2 / 5 / 12 | Patch 1.3.6 (2025-10-01) table: Additional Attack Chance 2%[+] / 5%[+] / 12%[+]. It also exactly matches the paired Multi-Hit Chance Multiply values (2 / 5 / 12) in the same Double Strike nodes. |

### ÷100 — decided from scale anchors (strong evidence, no single patch-note table found)

| Stat | Raw (T1 / T2) | Display (this file) | Evidence |
|---|---|---|---|
| HP Recovery Out of Combat | 526.5 / 2457.0 | 5.265 / 24.57 | Same stat family / same per-0.1s recovery system as the two below; raw values are 2 orders of magnitude above every display-scale anchor for recovery stats. |
| MP Recovery Out of Combat | 24.0 / 112.1 | 0.24 / 1.121 | Base MP Recovery Out of Combat is 1.2 per 0.1s for Bunny (Patch 1.3.31 table). Raw 24.0 / 112.1 would be 20–93× base; ÷100 gives 0.24 / 1.121, in range. |
| Shield Recovery Out of Combat | 176.2 / 822.3 | 1.762 / 8.223 | Base Shield Recovery Out of Combat is 3.96 (Ultimate Bunny, Lv 40) and Ultimate external-component rolls for Shield Recovery In Combat are 3.271–5.033. Raw 176.2 / 822.3 would be 44–208× base; ÷100 gives 1.762 / 8.223, in range. |

### ÷1 (as-is) — all Multiply stats, and the remaining Add stats

- **All Multiply values are used as-is**: the value is already the percent
  (cross-checked: "Enhanced Max HP" Tier1 shows +1.8% on thefirstdescendant.th.gl,
  matching raw 1.8; "Enhanced Max Shield" Tier2 shows +59.6% on
  tfd.gameslantern.com, matching raw 59.6).
- **Add, ÷1** — Skill Cooldown (−0.6 / −4.0 / −5.5), Skill Cost (−0.4 / −2.3),
  Skill Power Modifier (0.4 / 3.4), Incoming Damage Modifier (−0.5 / −2.0 / −5.3),
  Advantage Affinity DMG Modifier (4.6 / 22.0), Melee Weapon Piercing Rate
  Modifier (2.0 / 4.0). These are **percentage-point** stats: the raw value is
  already the number of percentage points added (display with `%`).
  Dividing by 100 would give absurd values (−0.006% cooldown, 0.004 Skill Power
  Modifier). GamesLantern also displays Skill Power Modifier unscaled as
  +0.4 / +3.4. This is reasoned from scale, not patch-note-confirmed — if the
  app builder can check one in-game, Skill Power Modifier (0.4 / 3.4) is the
  one to verify first.

### Rule of thumb behind the split

In Nexon storage, `Add` stats whose display unit is a plain number
(Skill Power, Additional Attack Chance, the three Recovery Out of Combat stats)
are stored ×100; `Add` stats whose display unit is percentage points are
stored at face value. `Multiply` stats are always stored at face value (percent).

## Things that look wrong but are faithful to Nexon's data — do not "fix"

- **"Enhanced All Attribute Resistances" Tier1 (`101510391`) genuinely has only
  Fire Resistance +2%.** All four resistances (19.5% each) appear only at Tier2
  (`101520391`). Do not invent the other three at Tier1.
- **Tier1 nodes are far weaker than Tier2 despite both costing 1 point**
  (e.g. Max HP 1.8% vs 42.8%; Skill Power 41.605 vs 800.931). Confirmed real
  by the sources above; Tier1 nodes are 1-point filler, Tier2 are the strong ones.
- **Tier3 is not always stronger than Tier2**: Enhanced DEF Tier3 is 31.4% vs
  Tier2 62.8%; Enhanced Max Shield Tier3 is 50% vs Tier2 59.6% (Tier2 value
  confirmed by GamesLantern). Tier3 nodes cost 5 points each. Reproduced as-is.
- **"Enhanced Attribute Status Effect Trigger Rate" Tier1 is 41.3% while Tier2
  is 4.0%** — the one inversion with no patch-note confirmation found.
  Kept exactly as Nexon records it (it is a relative Multiply on a base stat
  that is itself only ~4%, so +41.3% relative ≈ +1.65 points absolute).
  Flag for an in-game check if the opportunity arises; do not silently change it.

## Validation — Ultimate Bunny sample (`/tmp/profile.json`)

Profile: `Baelzebul#9370`, Ultimate Bunny, `activeNodeCount` 37.
**Node count: 37. Progress: 37 / 40.**

Active nodes (each occurrence counted):

| node_id | Count | Node | Tier |
|---|---|---|---|
| 101510051 | 14 | Enhanced Skill Power | Tier1 |
| 101510021 | 5 | Enhanced Max MP | Tier1 |
| 101520051 | 3 | Enhanced Skill Power | Tier2 |
| 101510281 | 2 | Enhanced Skill Cost | Tier1 |
| 101510271 | 2 | Enhanced Skill Effect Range | Tier1 |
| 101510241 | 2 | Enhanced Skill Critical Hit Rate | Tier1 |
| 101510251 | 2 | Enhanced Skill Critical Hit Damage | Tier1 |
| 101520281 | 1 | Enhanced Skill Cost | Tier2 |
| 101520271 | 1 | Enhanced Skill Effect Range | Tier2 |
| 101530051 | 1 | Enhanced Skill Power | Tier3 |
| 101520021 | 1 | Enhanced Max MP | Tier2 |
| 101500105 | 1 | Mutant Cell Slot | None (no effects) |
| 101520241 | 1 | Enhanced Skill Critical Hit Rate | Tier2 |
| 101520251 | 1 | Enhanced Skill Critical Hit Damage | Tier2 |

### Computed "Total applied effects" (expected app output)

| Stat | op | Total | Working |
|---|---|---|---|
| Skill Power | Add | **+4015.032** | 14×41.605 + 3×800.931 + 1×1029.769 = 582.47 + 2402.793 + 1029.769 |
| Max MP | Multiply | **+6.6%** | 5×0.3% + 1×5.1% |
| Skill Cost | Add | **−3.1%** | 2×(−0.4) + 1×(−2.3) — percentage-point stat, display with % |
| Skill Effect Range | Multiply | **+34.8%** | 2×5.1% + 1×24.6% |
| Skill Critical Hit Rate | Multiply | **+32%** | 2×7% + 1×18% |
| Skill Critical Hit Damage | Multiply | **+32%** | 2×7% + 1×18% |

Sanity: +4015 Skill Power is plausible against the Bunny's reactor
(Skill Power 17,697.541 + 2,654.63 enchant = ~20,352) — about +20%.
If Skill Power had not been divided by 100 the total would have been
+401,503, which is ~20× the entire reactor. The Mutant Cell Slot node
(101500105) correctly contributes nothing.

## Unresolved / not in this file

- **No unresolved nodes or stats.** All 174 nodes and all 52 used stat_ids are
  mapped; nothing is listed as unmatched because nothing was unmatched.
- **Scaling confidence:** Skill Power and Additional Attack Chance ÷100 are
  patch-note-proven. The three Recovery Out of Combat ÷100 decisions rest on
  the scale anchors cited above (base/component values in display units) —
  strong, but worth one in-game glance if a recovery node is ever equipped.
  The six percentage-point Add stats at ÷1 are reasoned from scale
  (÷100 would make them negligible); Skill Power Modifier is the least
  directly confirmed of those.
- **Attribute Status Effect Trigger Rate Tier1 41.3%** (see above) is the one
  value flagged for an in-game check.
- **Mutant Cell effects** are out of scope: not in the node metadata and not
  in the TFD Hub profile response.

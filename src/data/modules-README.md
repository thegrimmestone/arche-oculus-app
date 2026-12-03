# Module repository — `modules.json` + `weapon-modules.json`

Data for the Arche Oculus app's **effective stats** (base stats after
equipped modules are applied), for the **weapon DPS** computation, and
for the **mod effect / function display** (each equipped mod shows what
it does). Built 2026-12-02, extended 2026-12-03 (function text, see
`text` below), from Nexon's public metadata (no API key):

- Module definitions: `https://open.api.nexon.com/static/tfd/meta/en/module.json`
  (1022 modules total)
- Stat names: `https://open.api.nexon.com/static/tfd/meta/en/stat.json`
  (280 stats) — the app's `stat-names.json` is the same data
- Descendant base stats (for verification):
  `https://open.api.nexon.com/static/tfd/meta/en/descendant.json`
- Weapon base stats (for verification):
  `https://open.api.nexon.com/static/tfd/meta/en/weapon.json`

The repository covers **every module in Nexon's module.json except the
Ancestor modules — 998 modules** (1022 − 24 Ancestor):

- `modules.json` — the **384 Descendant-class** modules (non-Ancestor),
  keyed by **module name**. Descendant names are unique (408 unique
  names for 408 entries), so name lookup is exact.
- `weapon-modules.json` — the **614 weapon-class** modules, keyed by
  **module ID** (see "Why weapon modules are keyed by ID" below).
  Breakdown: General Rounds 112, Special Rounds 118, Impact Rounds 174,
  High-Power Rounds 210.

## Ancestor modules are excluded

The 24 Ancestor "Resolution" modules (module_type `Ancestors`) are NOT
in either file. They grant a skill, not flat stats — their `value` is
null in Nexon's metadata — so there is nothing to look up, and their
info comes from the profile read instead (the equipped Ancestor module
arrives with its name and level; the app shows no effect line for it
and does not count it as "uncounted" — see `isAncestorModule()` in
`src/modules.js`). Ancestor modules are detected by moduleType
`Ancestors` or by name (23 end in "Resolution"; the 24th is "Shadow's
Resolve"; no non-Ancestor module ends in "Resolution"). Do not add them
to the repository.

## Why weapon modules are keyed by ID

Weapon module names are NOT unique: 614 entries share only 187 names.
The same name appears once per weapon class, and variants with the same
name — even the same name AND class — can have different effects:

- "Rifling Reinforcement" has 6 variants; five give "Firearm ATK
  +12%[x]" but the High-Power variant 252041003 gives "Explosive ATK
  +12%[x]".
- "Fire Enhancement" has a firearm variant ("Adds Fire ATK equal to
  11.3%[x] of Firearm ATK") and a melee variant ("Adds Melee Weapon
  Fire ATK equal to 9.4%[x] of Melee Weapon ATK") — different
  attribute AND different percentage. The same split exists for Toxic /
  Electric / Chill Enhancement, and both variants are "Impact Rounds",
  so even name + class does not disambiguate.
- "Focus Fire" has a Descendant variant (a Combat Drone skill) and four
  weapon variants with different Crit Damage values (+6.5% / +5% / +4% /
  +3.5%[x]); "Barrier Collector" is likewise a Descendant module and a
  weapon module with completely different effects.

The profile API provides each equipped weapon module's `id`, so the
lookup is exact. The API normalisation (`src/api.js`) preserves the id;
older snapshots and manual entries have no id and fall back to a name
lookup (first variant, best-effort — the live view always has ids).

## File format

```json
{
  "Focus on Toxic": {
    "id": "251002014",
    "tier": "Tier2",
    "type": "Battle",
    "levels": {
      "0": [
        { "stat": "Toxic Skill Power Boost Ratio", "value": 28.9, "op": "Add", "pct": true },
        { "stat": "Skill Cooldown", "value": -6.1, "op": "Add", "pct": true }
      ],
      "10": [
        { "stat": "Toxic Skill Power Boost Ratio", "value": 77.2, "op": "Add", "pct": true },
        { "stat": "Skill Cooldown", "value": -6.1, "op": "Add", "pct": true }
      ]
    },
    "special": null
  },
  "Extreme HP": {
    "id": "253003006",
    "tier": "Tier3",
    "type": "Final Hand",
    "levels": { "0": [], "1": [], "...": [] },
    "special": { "kind": "fix", "fixStat": "Max Shield", "fixValue": 1,
                 "fromStat": "Max Shield", "toStat": "Max HP", "pct": 19.8 },
    "text": { "0": "Fixes Max Shield at 1, and increases Max HP by 19.8%[x] of Max Shield\nThe increased HP can be further increased by other buffs", "...": "..." }
  },
  "MP Collector": {
    "id": "251003015",
    "tier": "Tier3",
    "type": "Support Tech",
    "levels": { "0": [], "1": [], "...": [] },
    "special": null,
    "text": { "0": "When defeating an enemy, instantly recovers 12.2%[x] of Max MP at a 4% chance", "...": "..." }
  }
}
```

- `levels` keys are Nexon's **0-based** `level`. The app converts the
  profile's `enchantLevel` with `metaLevel = enchantLevel`, clamped to
  the module's max level. (CORRECTED 2026-12-02: the previous build used
  `enchantLevel - 1`, which is wrong. Proof: Bunny's in-game Electric
  Skill Power Boost Ratio is 101.2%. Electric Specialist at
  enchantLevel 10 gives 81.2 at metadata level 10 and 72.5 at metadata
  level 9; the Tingling Mixture reactor adds Electric +20 (coefficient
  0.2). 81.2 + 20 = 101.2 exactly, while 72.5 + 20 = 92.5. Arche Tuning
  has no Electric Boost Ratio node and the Sprint Accelerator 4pc bonus
  (+6.4%) is conditional, so the level mapping is the only explanation.
  The earlier Freyna "verification" could not distinguish the two
  mappings — its Lv 11 modules clamp to metadata 10 either way. This
  correction changes the previously reported Freyna numbers: Tech Skill
  Modifier 87.8 -> 95.1, Skill Effect Range 198.8 -> 208.9, HP Heal
  Modifier 0.113 -> 0.139, Skill Power Modifier -17.8 -> -20; and the
  Bunny module-only numbers: Max HP 7760.974 -> 8501.838, Max MP
  238.2 -> 230.7, DEF 2374.848 -> 2447.295, Fusion Skill Modifier
  67.9 -> 76.1, Electric Boost Ratio 72.5 -> 81.2, resistances
  517 -> 641 each.)
- `effects[].op` is `"Add"` for `[+]`, `"Multiply"` for `[x]`, and
  `"AddsAttrAtk"` for the "Adds {Attr} ATK equal to {pct}%[x] of {Base}
  ATK" pattern (see below).
- `effects[].pct` is true when the value had a `%` sign in Nexon's text.
  For `Add` it means the value is in percentage points (e.g. Skill
  Cooldown −6.1%[+]); for `Multiply` it is always true (the value is a
  percent, e.g. Max HP +85%[x]).
- `effects[].value` is the number as written by Nexon (not scaled).
- Weapon entries also carry `"name"` and `"class"` (e.g. "General
  Rounds"), because the file is keyed by module id, not by name.
- `text` (present only when the module has unparsed lines) holds the
  module's **function text** — Nexon's own wording for whatever is not
  a parseable flat effect, per level (`"0"`, `"1"`, ...), lines joined
  with `'\n'`. The app shows it under the mod's flat effects (or alone,
  when the mod has no flat effects). Examples: MP Collector's "When
  defeating an enemy, instantly recovers 12.2%[x] of Max MP at a 4%
  chance"; Shield Charge's Clash/DEF conversion; a Trigger module's
  whole granted-skill block (Basic Info / Void Recharge / Amorphous
  Phenomenon); an immunity line alongside a flat effect (Insulated
  Conductor: "Electrocution Immunity" + Electric Resistance +7%[x]).
  248 Descendant modules have `text` (236 text-only), 187 weapon
  modules (182 text-only). Nothing is invented — `text` is Nexon's
  wording verbatim, and a module whose description is genuinely absent
  from the source data has no `text` (and shows nothing).

### The "Adds {Attr} ATK" pattern (`AddsAttrAtk`)

The four Enhancement modules (Fire / Chill / Electric / Toxic, 24
variants across firearm and melee) read "Adds {Attr} ATK equal to
{pct}%[x] of {Base} ATK". They are recorded as an effect with op
`"AddsAttrAtk"`, `value` = the pct, and `ofStat` = the base ATK stat
("Firearm ATK" or "Melee Weapon ATK"). The pct scales with the
module's level (e.g. Toxic Enhancement 252091008: 9.4% at Lv 0, 25% at
Lv 10), so it must live per-level inside `levels`, not as a single
module-level `special`. The computation resolves it to an Add on the
attribute ATK equal to pct% of the weapon's **base** ATK, applied
**after** that attribute's own multipliers (proven against Shadow's
in-game DPS — see "Weapon DPS" below).

## What is parsed, and what is stored as function text

Each `module_stat` value is split on newlines. A line is a parseable flat
stat effect ONLY if it fully matches
`<Stat Name> <signed number>[%]<[+|x]>` AND the stat name is a known stat
(from `stat-names.json`, plus the three below). Anything else is NOT
parsed — it is stored verbatim per level under `text` (see "File format"
above), so the app can show the module's function. Nothing is invented.

- **Parsed:** Descendant 2,498 effect entries across 148 modules;
  weapon 7,714 effect entries across 432 modules (including the 24
  AddsAttrAtk entries, one per Enhancement variant per level set).
- **Stored as `text`:** Descendant 3,767 lines; weapon 2,210 lines.
  These are skill descriptions ("When an enemy inflicted with Room 0
  Trauma is killed..."), conditional effects ("When defeating an enemy
  inflicted with debuffs, Skill Power Modifier +2%[+] per defeated
  enemy..."), immunities ("Electrocution Immunity"), "This Module is no
  longer available." (182 Descendant lines — deprecated modules), and
  the "Fixes Max X at 1" sub-module mechanics (see below — the "Fixes"
  line is both parsed into `special` and kept in `text`).

### The modules with no flat effects

These grant a skill, a conditional bonus, or nothing numeric, so they
contribute no flat stats. This is correct, not a gap — and they are no
longer blank in the display: each shows its function text (see `text`
above). They include:

- Transcendent skill modules (Contagion, Electric Condense, Electric
  Transition, etc.) — the skill, not a stat. Their text is the skill
  description from Nexon.
- Trigger modules (Power Beyond, etc.) — conditional skill effects.
  Their text is the whole granted-skill block; the Trigger Module box
  shows it under the module name.
- Conditional modules (Decimator, Lethal Infection, Electric Conductor,
  MP Collector, Shield Charge, etc.) — their bonus depends on game state
  (stacks, kills, HP threshold, an inflicted status) and cannot be a
  flat number.
- (Ancestor modules are not in the repository at all — see above.)

### The three "Fixes" mechanics (`special`)

Six sub-modules share three mechanics. They are recorded under `special`
(they have no flat effects in `levels`). The builder derives `special`
from Nexon's own "Fixes {X} at 1, and increases {Y} by {pct}%[x] of
{X}" line (the percentages are identical at every level), so a rebuild
regenerates them — they are not hand-maintained. The "Fixes" line itself
is also kept in `text`, so the mod shows its function in the display.
(Nexon's text says "increases Max DEF"; the stat is named `DEF`, so the
builder normalises that one target name.)

| Modules | Effect |
|---|---|
| Extreme HP, Overwhelming HP | Fix Max Shield at 1; Max HP += 19.8% of Max Shield |
| Extreme Shield, Overwhelming Shield | Fix Max HP at 1; Max Shield += 26.8% of Max HP |
| Extreme Defense, Overwhelming DEF | Fix Max HP at 1; DEF += 24.7% of Max HP |

The "of" stat is the **effective** value before the fix (base + other
module bonuses), not the raw base. The converted amount joins the TARGET
stat's Add pool **before** the target's own % multipliers are applied —
the game multiplies the converted amount along with the rest of the
target stat. It must NOT be added to the already-multiplied effective
value. (Corrected 2026-12-02: the old order under-counted Bunny's Max HP
by 3,130 — 26,419.392 instead of the in-game 29,549.426 — because the
19.8% of Shield was added after the Max HP multipliers instead of before
them. Adding it to the Add pool first gives 29,549.427, matching in-game
to 0.001.) The fixed stat is set to 1 after the conversion. If two
fixing modules are equipped (not possible in game — only one sub-module
slot), each conversion reads the pre-fix value.

## Three stat names not in Nexon's stat.json

These appear as clean effects in modules but have no entry in Nexon's
`stat.json` (280 stats), so they have no stat ID. The app matches effects
by stat **name**, so they still work. They are not added to
`stat-names.json` (that file maps stat IDs to names).

- `Incoming Damage Reduction` (Tactical Disruption: −30%[+])
- `MP Cost per Reload` (Full Arche Jacket: −60[+])
- `Weak Point DMG per Stack` (Kuiper Hollow Points: +8.1%[x])

## How the app computes effective stats

Input: `descendant.baseStats` (raw, from the profile),
`descendant.modules` (name + enchantLevel), `reactor`, and
`externalComponents`.

1. For each module, look it up by name in this file. If not found, skip
   it and record the name as uncounted (do not crash) — except Ancestor
   modules, which are skipped silently (they are not in the repository
   by design; see "Ancestor modules are excluded" above).
2. Convert `enchantLevel` to a metadata level (`enchantLevel`, clamped
   to the module's max level). If the level is null, use level 0.
3. Sum all `Add` values per stat name, and sum all `Multiply` values per
   stat name, across all equipped modules. Add and Multiply are kept
   separate (they are different kinds of bonus).
4. Reactor: `skillPower` (skillAtkPower) is the reactor's own Skill
   Power. The Descendant has no base "Skill Power" stat, so the reactor
   value IS the Skill Power — it is used as the base, not added on top
   of anything, so there is no double-count. (The reactor's
   `enchantEffects` are the breakdown of how skillAtkPower is composed,
   not extra bonuses — they are NOT added separately.) Each reactor
   coefficient (Optimization Condition) adds `value * 100` percentage
   points to the matching "{label} Skill Power Boost Ratio" stat
   (e.g. Electric 0.2 -> Electric Skill Power Boost Ratio +20). Each
   reactor option (additional stat) is applied by its operator:
   'Multiply' and 'Percent' add `value * 100` percent (multiplicative);
   'Ratio' adds `value * 100` points (additive); 'Add' adds the value
   as-is for flat stats, or `value * 100` points for ratio stats (see
   below). NOTE (corrected 2026-12-02): 'Percent' is a relative
   percentage bonus (Multiply), NOT additive points. Proof: Bunny's
   Skill Critical Hit Damage — base 130, reactor 'Percent' 0.33,
   Arche Tuning +32% Multiply -> 130 * (1 + 0.33 + 0.32) = 214.5,
   exactly the in-game value. Treating 'Percent' as additive points
   would give (130 + 33) * 1.32 = 215.16, which does not match.
5. External components: each piece's `baseStats` are flat Adds (e.g.
   DEF 4683, Max HP 646). Each sub-option and core is applied by its
   operator, same as reactor options. Set bonuses are parsed from the
   `setOptions` effect text (see "Set bonus parsing" below); a set
   bonus only applies when the equipped piece count for that set is
   >= its `setCount`, and each (setName, setCount) bonus is applied
   once, not once per piece.
6. Arche Tuning: the active nodes are resolved by `computeTotals`
   (arche.js) from `archeTuning.activeNodeKeys` using the node catalog
   (src/data/arche-nodes.json). Each resolved total is a (stat, value,
   op) sum across the active nodes; the catalog values are already on
   the internal scale (Multiply = percent, Add = points/flat), so they
   fold in exactly like module effects — no conversion. Nodes with no
   effects (Mutant Cell Slot, Tuning Starting/Connection points)
   contribute nothing and are not unmatched. A node key missing from
   the catalog is counted as unmatched (returned as
   `unmatchedArcheNodes`), never guessed.
7. `effective = (base + sumAdd) × (1 + sumMultiply / 100)` for each stat
   that has a base value. Stats affected by a module/reactor/external/
   Arche Tuning node but not in the base list are added as new
   effective stats (base 0).
8. Apply any `special` (fix) modules: compute each conversion from the
   pre-fix effective value of the source stat, fold the converted amount
   into the TARGET stat's Add pool (so the target's % multipliers apply
   to it — see "Fixes" above), recompute the effective values, then set
   each fixed stat to its fix value (1).
9. The hero displays the first four effective stats, in the same order
   as the base stats, labelled as effective (after modules, reactor,
   externals & Arche Tuning). The "Ability stats" dropdown (above the
   Modules card) lists the effective skill stats (see below).

Note on stacking: this sums the stated bonuses, which is how TFD stacks
same-stat bonuses (additive within the same operator). It does not model
the game engine's full compounding. Arche Tuning bonuses ARE included
(since web 1.0.10); conditional set bonuses (e.g. Sprint Accelerator
4pc) and conditional module bonuses (Decimator, Lethal Infection) are
not counted, matching the in-game stat sheet, which also does not
factor them into its displayed numbers. The hero no longer renders a
"Set bonus not counted" disclaimer for them.

### Value scales (do not mix them)

- Module-repo values are as Nexon wrote them: Add values are in
  percentage points for ratio stats (e.g. +77.2) and flat numbers for
  flat stats; Multiply values are percents (e.g. 85 = 85%).
- API values (reactor options, external sub-options/cores) are
  fractions. `applyApiEffect()` converts them onto the module-repo
  scale: 'Multiply' and 'Percent' are relative percentages (0.33 ->
  +33% Multiply); 'Ratio' is additive percentage points (0.085 ->
  +8.5 points); for 'Add', flat numbers for flat stats but fractions
  for ratio stats (0.162 = 16.2 points). A stat is a "ratio stat" (its
  value is inherently a percentage) if its name contains one of: Ratio,
  Modifier, Rate, Cooldown, Cost, Range, Duration, Reduction, Gain,
  Increase, Critical Hit Damage, Amplify, Speed, "DMG per Stack". Flat
  stats (Max HP, Max Shield, Max MP, DEF, resistances, Skill Power) do
  not match these.

### Set bonus parsing

`collectSetBonuses()` parses the `setOptions` effect text. Only simple,
flat bonuses are counted — never invented, never conditional:

- `"<Stat> 7%[x]"` -> Multiply, 7 percent (explicit bracket).
- `"<Stat> 6.4%[+]"` -> Add, 6.4 points (explicit bracket).
- `"<Stat> +25%"` (no bracket) -> ratio stat: Add 25 points; flat
  stat: Multiply 25 percent.
- `"<Stat> +500"` (no % sign) -> Add, 500 flat.

If ANY line of an effect is conditional (contains "when", "while",
"grants", "stacks", "converts", "after", "upon", "chance", "duration",
"cooldown", "maintaining", "dealing", "using", "active"), the WHOLE
effect is skipped (all its lines reported as unparsed) — the bonus only
applies while a buff/proc is active, so it is not a flat stat. A line
containing a colon (e.g. "Accelerator Release: Electric Skill Power
Boost Ratio 6.4%[+]") is also skipped: it names a buff, not a stat.
Parsed in practice: Moving Fortress 2pc "DEF +25%" (Multiply 25%),
Polar Night 2pc "Chill Skill Power Boost Ratio +6.2%" (Add 6.2),
Sprint Accelerator 2pc "Fire Resistance 7%[x]" (Multiply 7%).
Skipped in practice: Sprint Accelerator 4pc (all four lines — the
conditional Accelerator Release effect).

### Ability stats dropdown

`pickAbilityStats()` (in `src/modules.js`) picks the skill stats for the
dropdown above the Modules card, from the effective stats plus the
reactor's coefficient labels (the Descendant's skill types, shown even
at 0 so the panel reads like the in-game one). Order: Skill Power,
then Boost Ratios (attributes Electric/Fire/Chill/Toxic/Non-Attribute,
then types Singular/Fusion/Tech/Dimension), then Amplify Ratios
(attributes only — Nexon's stat list has no Amplify Ratio for the skill
types), then Skill Modifiers, then the core stats (Skill Power
Modifier, Skill Critical Hit Rate, Skill Critical Hit Damage, Skill
Cooldown, Skill Cost, Skill Effect Range, Skill Duration UP). A row is
shown when its effective value is non-zero, when it is a core stat, or
when it is a Boost/Amplify/Modifier row for one of the reactor's
coefficient types. Ratio stats are shown with a % sign. The dropdown
shows the skill types from the reactor coefficients + non-zero stats;
it cannot show a type the profile does not record (e.g. the in-game
panel shows "Singular" rows for Bunny, but Singular is neither a
reactor coefficient nor a non-zero stat in the profile data, so it does
not appear — the profile does not list the Descendant's skill types).

## Verification

- The profile's `baseStats` are raw: Ultimate Bunny Lv 40 from the live
  profile (Max HP 1516, Max Shield 537, Max MP 300, DEF 1767, Shield
  Recovery Out of Combat 3.96, Shield Recovery In Combat 3.3) matches
  Nexon's `descendant.json` Lv 40 values for Ultimate Bunny exactly.
  (Skill Critical Hit Rate 15 and Skill Critical Hit Damage 130 are in
  the profile but not in Nexon's descendant metadata — they are the
  game's base values for those stats, the same for every Descendant.)
- The seed snapshot's Freyna `baseStats` (Max HP 3198, DEF 19623, Skill
  Critical Hit Rate 5.5, Skill Critical Hit Damage −52) do **not** match
  Nexon's raw Lv 40 Ultimate Freyna values (Max HP 1516, Max Shield 671,
  Max MP 187, DEF 2083). They appear to be already-effective values
  (e.g. −52 = 130 × (1 − 1.40) from Toxic Amplification −140%[x], and
  5.5 = 5.0 × 1.10 from Tech Integration +10%[x]). Do not use the seed's
  `baseStats` as raw input — use Nexon's Lv 40 values instead, or the
  numbers will double-count.

- Ground truth (2026-12-02): Bunny's in-game Skill panel shows
  Electric Skill Power Boost Ratio 101.2%. The app computes exactly
  101.2 (Electric Specialist 81.2 + Tingling Mixture coefficient
  Electric +20). This is what proved the level mapping
  (enchantLevel = metadata level) and the coefficient as an Add.
- The same panel shows Skill Critical Hit Rate 19.8% and Skill Critical
  Hit Damage 214.5%. The app now computes exactly 19.8% and 214.5%:
  Crit Rate 15 x (1 + 0.32) = 19.8 (Arche Tuning +32% Multiply:
  2x Tier1 +7% + 1x Tier2 +18%); Crit Damage 130 x (1 + 0.33 + 0.32)
  = 214.5 (reactor 'Percent' 0.33 as a relative Multiply + Arche
  Tuning +32% Multiply). This is also what proved 'Percent' is a
  relative Multiply, not additive points: the old treatment gave
  (130 + 33) x 1.32 = 215.16, which does not match. The Electric
  Boost Ratio is unchanged at 101.2 (Arche Tuning has no Electric
  Boost Ratio node). Freyna is unchanged (Crit Rate 16.5%, Crit
  Damage -52%) because the seed has no Arche Tuning node keys
  (activeNodeKeys is empty; only a count is recorded).
- The seed now holds the raw Nexon Lv 40 Freyna base values, and its
  reactor options were corrected: 'Multiply' -> 'Ratio', matching the
  live API's operator for boost-ratio options.
- Test script: `/tmp/test-arche-tuning.mjs` runs the real
  `computeEffectiveStats` + `renderBuild` against the Freyna seed and
  the live Bunny profile and prints before/after numbers, the Arche
  Tuning node totals, the Ability stats dropdown contents, and the
  hero HTML checks (no "Set bonus not counted" text, no Arche Tuning
  disclaimer). `npx vite build` passes.
- DPS / repository test script: `/tmp/test-dps.mjs` runs the real
  `computeEffectiveWeaponStats`, `computeWeaponDps`, `renderWeaponMods`
  and `renderBuild` against the live profile (2026-12-03) and Nexon's
  `weapon.json` / `module.json`, and checks: the API weapon stats are
  raw base (firearmAtkStats and baseStats match Nexon exactly); the
  repository covers all 998 non-Ancestor modules and no Ancestor module
  is present; every equipped weapon module resolves by id with the
  correct per-level effects; Shadow DPS 14,005,563 vs the in-game
  14,061,567 (0.40% under), Sparky 1,113,315, Magnus AA 557; DPS is
  omitted when a required stat is missing; the Bunny Descendant ground
  truths still pass (Max HP 29,549, DEF 49,882, Skill Power 21,712.573,
  Electric Boost 101.2%, Crit Rate 19.8%, Crit Damage 214.5%); the
  effect lines render in the module lists and the DPS lines render in
  the weapon cards. All checks pass.

## Weapon DPS (`computeEffectiveWeaponStats`, `computeWeaponDps`)

The weapon DPS is computed from **effective** weapon stats — base stats
after the equipped modules (from `weapon-modules.json`, by module id)
and cores are applied — not the raw base stats. The API sends raw base
stats for weapons too (verified 2026-12-03: Shadow's firearmAtkStats
and baseStats match Nexon's `weapon.json` Lv 100 values exactly, as do
Sparky's and Magnus AA's), so the app must apply modules and cores
itself. The base-stat DPS read 1,842,447 for Shadow against an in-game
14,061,567.

`computeEffectiveWeaponStats(w)` (in `src/modules.js`) pools Add /
Multiply per stat from the weapon's `additionalStats`, its modules, and
its cores, using the same stacking rule as the Descendant stats. Four
weapon-specific rules, all verified against Shadow's in-game DPS of
14,061,567 (the model recomputes 14,005,563 — 0.40% under; the
remaining gap is unaccounted for and documented in the code, not
forced):

1. `additionalStats` are separate bonuses, NOT already in baseStats
   (Magnus AA's baseStats has no Fire ATK but its additionalStats has
   "Fire ATK 8"; baseStats Rounds per Magazine is 30 while
   additionalStats has 0.031). Conditional ones ("(vs. Colossus)") are
   skipped.
2. Critical Hit Damage is a MULTIPLIER on weapons (base 1.1, not 110
   points as on Descendants). An additionalStats 'Add' on it (0.128) is
   a RELATIVE bonus — it goes into the Multiply pool (1.1 × 1.128 =
   1.2408), the same treatment as the Descendant reactor 'Percent'
   option. Module Crit Damage effects are Multiply (percent).
3. Additional Attack Chance counts MODULE effects only. The core's
   +34.6 and the additionalStats' +17.1 do NOT contribute to the
   displayed DPS (including them overshoots by 22–45%); the module sum
   alone (41.8 + 2.2 = 44.0%) lands on target. This is an empirical
   finding, not a settled mechanic — it is flagged in the code rather
   than presented as a rule. (Additional Attack Damage DOES count
   everything: modules + cores.)
4. "Adds {Attr} ATK" (rule above) adds pct% of the BASE weapon ATK to
   the attribute ATK AFTER that attribute's own multipliers — not into
   the Add pool before them. ('After' gives 0.40% error, 'pool' gives
   3.45%.)

Attack Speed is driven by the separate "Attack Speed Modifier" stat
(modules give "Attack Speed Modifier +30%[+]", never "Attack Speed"
directly): effective Attack Speed = base × (1 + Modifier/100). Fire
Rate is only ever Multiply, so it is base × (1 + Mul/100), then ÷60
(RPM to per-second; melee Attack Speed is already per second).

DPS = (effective ATK + attribute ATKs) × rate × (1 + crit rate × crit
damage) × proc multiplier, where the proc multiplier is Additional
Attack for melee weapons and Multi-Hit for firearms: 1 + (chance ×
damage). Additional Attack is verified against Shadow's in-game DPS;
Multi-Hit is the firearm parallel, by analogy — no in-game firearm DPS
has been verified against yet. Weak Point Damage is excluded (weak-point
only). DPS is omitted when a required stat is missing.

Verified values (live profile 2026-12-03): Shadow 14,005,563 (target
14,061,567, 0.40% under; effective ATK 1,325,212, rate 3.760/s, crit
17% × 1.2408x, Additional Attack 44% × 3.003x); Sparky 1,113,315
(effective ATK 61,232, rate 12.3375/s, Multi-Hit 50% × 0.845x);
Magnus AA 557 (effective ATK 49.922 — including the additionalStats
"Fire ATK 8" — rate 9.5167/s, crit 11.529% × 1.5x).

## Showing the effects of equipped mods

Each equipped module shows its effect from the repository as a short
line under its name in the module lists (`.mod-effects` in
`src/style.css`): the Descendant Modules card (by module name, at its
enchantLevel) and the weapon card's Modules dropdown (by module id).
`moduleEffectLines(mod, isWeapon)` in `src/modules.js` returns the
lines, formatted by `formatModuleEffect` (e.g. "Firearm ATK +32%[x]",
"Adds Electric ATK equal to 30% of Firearm ATK"). Modules with no
parseable effects (Transcendent skill modules, Trigger modules,
conditional modules) and Ancestor modules show no effect line — nothing
is invented for them.

## Rebuilding

Run `src/data/build-modules.py` (it reads `/tmp/module.json` and
`/tmp/stat.json`; re-fetch them from Nexon's URLs first if they are
stale). It extends the existing `modules.json` (removes Ancestor
entries, adds any missing Descendant modules — it does not rebuild the
Descendant entries from scratch) and rebuilds `weapon-modules.json`
from the weapon-class modules, then prints the coverage counts.
The builder lives in the project (not /tmp) so it survives.

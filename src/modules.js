// Effective Descendant stats: base stats after equipped modules, reactor,
// and external components are applied. Uses the module repository
// (src/data/modules.json), built from Nexon's public module metadata.
// See src/data/modules-README.md for the data source, the parsing rules,
// and the verification that profile baseStats are raw.
//
// Stacking: same-stat bonuses sum within the same operator (Add sums with
// Add, Multiply sums with Multiply), then
//   effective = (base + sumAdd) * (1 + sumMultiply / 100)
// This is how TFD stacks same-stat bonuses. It DOES include Arche Tuning
// node bonuses (passed in as the pre-resolved computeTotals result from
// arche.js) — modules, reactor, externals, and Arche Tuning.
//
// Two value scales are in play, and they must not be mixed:
//  - Module-repo values are as Nexon wrote them: Add values are in
//    percentage points for ratio stats (e.g. +77.2) and flat numbers for
//    flat stats; Multiply values are percents (e.g. 85 = 85%).
//  - API values (reactor options, external sub-options/cores) are
//    fractions for Multiply/Percent/Ratio (0.07 = 7%) and, for Add, flat
//    numbers for flat stats but fractions for ratio stats (0.162 = 16.2
//    points). applyApiEffect() converts API values onto the module-repo
//    scale (percent / percentage points) using isRatioStat().
//
// The three "Fixes" sub-modules (Extreme HP / Overwhelming HP,
// Extreme Shield / Overwhelming Shield, Extreme Defense / Overwhelming DEF)
// are special: they set one stat to 1 and add a % of another stat to a
// third stat. The conversion reads the PRE-FIX effective value of the
// source stat (all flat bonuses applied), and the converted amount joins
// the TARGET stat's Add pool BEFORE the target's own % multipliers are
// applied — the game multiplies the converted amount along with the rest
// of the target stat. Adding it after the multipliers under-counts by
// exactly the target's Multiply total (proven 2026-12-02: Bunny's Max HP
// came out 26,419.392 the old way, 29,549.427 the correct way, matching
// the in-game 29,549.426).
//
// LEVEL MAPPING (corrected 2026-12-02): the profile's enchantLevel IS the
// metadata level — metaLevel = enchantLevel, clamped to the module's max
// level. The previous build used enchantLevel - 1, which is wrong.
// Proof: Bunny's in-game Electric Skill Power Boost Ratio is 101.2%.
// Electric Specialist at enchantLevel 10 gives 81.2 at metadata level 10
// and 72.5 at metadata level 9; the Tingling Mixture reactor adds
// Electric +20 (coefficient 0.2). 81.2 + 20 = 101.2 (exact), while
// 72.5 + 20 = 92.5. Arche Tuning has no Electric Boost Ratio node, and
// the Sprint Accelerator 4pc bonus (+6.4%) is conditional, so the level
// mapping is the only explanation. The earlier Freyna "verification"
// could not distinguish the two mappings (its Lv 11 modules clamp to
// metadata 10 either way).
import modulesRepo from './data/modules.json' with { type: 'json' };
import weaponModulesRepo from './data/weapon-modules.json' with { type: 'json' };

// --- Ancestor modules ------------------------------------------------------
// Ancestor modules (the "Resolution" modules) are deliberately NOT in
// either repository — they grant a skill, not flat stats, so there is
// nothing to look up, and their info comes from the profile read instead.
// Detect them by the API's moduleType ('Ancestors') or by name: 23 of
// the 24 end in "Resolution" and the 24th is "Shadow's Resolve". No
// non-Ancestor module ends in "Resolution", so the name check is safe
// (verified against Nexon's module.json). Used to skip them silently in
// computeEffectiveStats (they are not "uncounted") and to show no effect
// line for them in the module lists.
export function isAncestorModule(mod) {
  if (!mod) return false;
  if (mod.type === 'Ancestors' || mod.moduleType === 'Ancestors') return true;
  const name = String(mod.name || '');
  return name.endsWith('Resolution') || name === "Shadow's Resolve";
}

// Look up one module's flat effects at a profile enchantLevel, for
// display and for the weapon DPS computation. Returns an array of
// {stat, value, op, pct, ofStat?} (possibly empty — a module with no
// parseable flat effects, e.g. a Transcendent skill module or a
// conditional module, has none), or null when the module is not in the
// repository at all (an Ancestor module, or a name/id the repo does not
// know). The caller decides what "not found" means; the display layer
// shows no effect line in both cases, never an invented one.
export function descendantModuleEffects(name, level) {
  if (!name) return null;
  const entry = modulesRepo[name];
  if (!entry) return null;
  const lvl = String(metaLevel(entry, level));
  return (entry.levels && entry.levels[lvl]) || [];
}

// Weapon modules are keyed by module ID in the repository (weapon names
// are NOT unique — the same name appears once per weapon class and
// variants with the same name can have different effects, e.g. Poison
// Priority 252092011 gives Melee Weapon Toxic ATK +75.5%[x] while the
// General Rounds variant gives Toxic ATK +50%[x]). The profile provides
// the id, so lookups are exact. When no id is recorded (an older
// snapshot, a manual entry), fall back to a name lookup: if every variant
// with that name has identical effects at the requested level, use them;
// otherwise use the first variant (best-effort — the live view always
// has ids, so this only affects stored/manual data).
const weaponModulesByName = new Map();
for (const entry of Object.values(weaponModulesRepo)) {
  if (!entry || !entry.name) continue;
  if (!weaponModulesByName.has(entry.name)) weaponModulesByName.set(entry.name, []);
  weaponModulesByName.get(entry.name).push(entry);
}
// The repository entry for one weapon module, by id when known (exact),
// else by name (first variant, best-effort — see weaponModuleEffects).
// Returns null when the module is not in the repository at all.
function weaponModuleEntry(id, name) {
  if (id && weaponModulesRepo[id]) return weaponModulesRepo[id];
  if (name && weaponModulesByName.has(name)) return weaponModulesByName.get(name)[0];
  return null;
}
export function weaponModuleEffects(id, name, level) {
  const entry = weaponModuleEntry(id, name);
  if (!entry) return null;
  const lvl = String(metaLevel(entry, level));
  return (entry.levels && entry.levels[lvl]) || [];
}

// Format one parsed effect as a short display line, e.g.
// "Firearm ATK +32%[x]", "Multi-Hit Chance +40%[+]", or for the
// "Adds {Attr} ATK" pattern: "Adds Electric ATK equal to 30% of
// Firearm ATK". Used under the module name in the module lists.
export function formatModuleEffect(eff) {
  if (!eff || !eff.stat) return null;
  if (eff.op === 'AddsAttrAtk') {
    return `Adds ${eff.stat} equal to ${eff.value}% of ${eff.ofStat}`;
  }
  const sign = Number(eff.value) >= 0 ? '+' : '';
  const pct = eff.pct ? '%' : '';
  const bracket = eff.op === 'Multiply' ? '[x]' : '[+]';
  return `${eff.stat} ${sign}${eff.value}${pct}${bracket}`;
}

// The display lines for one equipped module (Descendant or weapon),
// at its enchantLevel: the parseable flat effects first (one formatted
// line each — "Max HP +218.5%[x]"), then the module's function text
// (Nexon's own wording, one line each — a conditional sentence like MP
// Collector's on-kill MP recovery, a Trigger module's granted skill,
// or an immunity line alongside a flat effect, as with Insulated
// Conductor). A module with neither shows nothing — nothing is invented.
// Returns [] when the module is not in the repository (Ancestor modules)
// — the caller shows no effect line in those cases.
export function moduleEffectLines(mod, isWeapon) {
  if (!mod || !mod.name) return [];
  if (isAncestorModule(mod)) return [];
  const entry = isWeapon
    ? weaponModuleEntry(mod.id, mod.name)
    : modulesRepo[mod.name];
  if (!entry) return [];
  const lvl = String(metaLevel(entry, mod.level));
  const lines = ((entry.levels && entry.levels[lvl]) || []).map(formatModuleEffect).filter(Boolean);
  const text = entry.text && entry.text[lvl];
  if (text) {
    for (const line of String(text).split('\n')) {
      const t = line.trim();
      if (t) lines.push(t);
    }
  }
  return lines;
}

// --- Ratio stats -----------------------------------------------------------
// A stat whose value is inherently a percentage (its base and effective
// values are in percentage points). For these, an API Add value is a
// fraction (0.162 = 16.2 points) and a "+X%" set bonus is +X points.
// For flat stats (Max HP, DEF, resistances, Skill Power), an API Add
// value is a flat number and a "+X%" set bonus is a Multiply of X%.
const RATIO_MARKERS = [
  'Ratio', 'Modifier', 'Rate', 'Cooldown', 'Cost', 'Range', 'Duration',
  'Reduction', 'Gain', 'Increase', 'Critical Hit Damage', 'Amplify',
  'Speed', 'DMG per Stack',
];
export function isRatioStat(name) {
  if (!name) return false;
  return RATIO_MARKERS.some((m) => String(name).includes(m));
}

// --- Module level ----------------------------------------------------------
// Convert a profile enchantLevel to Nexon's 0-based metadata level.
// enchantLevel IS the metadata level; clamp to the module's max level.
function metaLevel(moduleEntry, enchantLevel) {
  const maxLevel = Math.max(...Object.keys(moduleEntry.levels).map((k) => parseInt(k, 10)));
  if (enchantLevel == null) return 0;
  const lvl = Math.floor(Number(enchantLevel));
  if (Number.isNaN(lvl)) return 0;
  return Math.max(0, Math.min(maxLevel, lvl));
}

// --- API effect conversion -------------------------------------------------
// Fold one API-sourced effect (reactor option, external sub-option/core)
// into the add/mul accumulators, converting its value onto the internal
// scale (Add in points/flat, Multiply in percent).
// Operator meanings (live API):
//   'Multiply' — value is a fraction; multiply by (1 + value).
//   'Percent'  — value is a fraction; ALSO a relative percentage bonus
//                (multiply by (1 + value)), same as 'Multiply'.
//                Proven by Bunny's Skill Critical Hit Damage: base 130,
//                reactor 'Percent' 0.33, Arche Tuning +32% Multiply ->
//                130 * (1 + 0.33 + 0.32) = 130 * 1.65 = 214.5, exactly
//                the in-game value. Treating 'Percent' as additive
//                points would give (130 + 33) * 1.32 = 215.16, which
//                does not match. 'Percent' and 'Multiply' are the same
//                kind of bonus, just labelled differently by Nexon.
//   'Ratio'    — value is a fraction; add value*100 percentage points.
//                (Boost-ratio options use 'Ratio' and are additive
//                points, e.g. Fusion Boost Ratio 0.085 -> +8.5 points.)
//   'Add'      — flat stat: add value as-is; ratio stat: value is a
//                fraction, add value*100 percentage points.
// Unknown operators are treated as 'Add'.
function applyApiEffect(add, mul, name, value, op) {
  if (!name) return;
  const v = Number(value);
  if (Number.isNaN(v)) return;
  if (op === 'Multiply' || op === 'Percent') {
    mul.set(name, (mul.get(name) || 0) + v * 100);
  } else if (op === 'Ratio') {
    add.set(name, (add.get(name) || 0) + v * 100);
  } else {
    // 'Add' (or anything unknown): ratio stats carry fractions.
    add.set(name, (add.get(name) || 0) + (isRatioStat(name) ? v * 100 : v));
  }
}

// --- Set bonus parsing -----------------------------------------------------
// Parse one line of a set bonus effect into {stat, value, op} or null.
// Patterns handled (only simple, flat bonuses — never invented):
//   "<Stat> 7%[x]"            -> Multiply, 7 percent (explicit bracket)
//   "<Stat> 6.4%[+]"          -> Add, 6.4 points (explicit bracket)
//   "<Stat> +25%"             -> ratio stat: Add 25 points; flat stat:
//                               Multiply 25 percent (no bracket)
//   "<Stat> +500"             -> Add, 500 flat (no % sign)
// Anything else (conditional text: "When...", "grants", "stacks",
// "converts", "While...", "chance", "duration", multi-line prose) is
// skipped and reported as unparsed, never counted.
const CONDITIONAL_WORDS = ['when', 'grants', 'stack', 'converts', 'while', 'after', 'upon', 'chance', 'duration', 'cooldown', 'maintaining', 'dealing', 'using', 'active'];
export function parseSetBonusLine(line) {
  if (!line) return null;
  const text = String(line).trim();
  if (!text) return null;
  const lower = text.toLowerCase();
  if (CONDITIONAL_WORDS.some((w) => lower.includes(w))) return null;
  // A colon means the line names a buff/effect ("Accelerator Release:
  // Electric Skill Power Boost Ratio 6.4%[+]") rather than stating a
  // flat stat bonus — it is part of a conditional/proc description.
  if (text.includes(':')) return null;
  // "<Stat> <num>%[x]" or "<Stat> <num>%[+]" (explicit operator bracket).
  let m = /^(.+?)\s+([+-]?\d+(?:\.\d+)?)%\s*\[(x|\+)\]\s*$/.exec(text);
  if (m) {
    return { stat: m[1].trim(), value: Number(m[2]), op: m[3] === 'x' ? 'Multiply' : 'Add' };
  }
  // "<Stat> +<num>%" (no bracket): ratio stat -> Add points, flat -> Multiply.
  m = /^(.+?)\s+\+([+-]?\d+(?:\.\d+)?)%\s*$/.exec(text);
  if (m) {
    const stat = m[1].trim();
    const value = Number(m[2]);
    return { stat, value, op: isRatioStat(stat) ? 'Add' : 'Multiply' };
  }
  // "<Stat> +<num>" (flat, no % sign).
  m = /^(.+?)\s+\+([+-]?\d+(?:\.\d+)?)\s*$/.exec(text);
  if (m) {
    return { stat: m[1].trim(), value: Number(m[2]), op: 'Add' };
  }
  return null;
}

// Collect the set bonuses that apply, given the equipped pieces.
// components: the externalComponents array (with setName + setOptions).
// Returns { effects: [{stat, value, op, setName, setCount}], unparsed: [{setName, setCount, effect}] }.
// A set bonus only applies when the equipped piece count for that set is
// >= its setCount, and each (setName, setCount) bonus is applied once
// (not once per piece — every piece lists the same set text).
export function collectSetBonuses(components) {
  const pieces = Array.isArray(components) ? components : [];
  const countBySet = new Map();
  for (const c of pieces) {
    if (c && c.setName) countBySet.set(c.setName, (countBySet.get(c.setName) || 0) + 1);
  }
  const effects = [];
  const unparsed = [];
  const seen = new Set();
  for (const c of pieces) {
    const setName = c && c.setName;
    if (!setName) continue;
    const owned = countBySet.get(setName) || 0;
    for (const s of c.setOptions || []) {
      if (!s || !s.effect) continue;
      const setCount = Number(s.setCount) || 0;
      const key = `${setName}|${setCount}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (owned < setCount) continue; // not enough pieces for this tier
      const effectText = String(s.effect);
      const lines = effectText.split('\n').map((l) => String(l).trim()).filter(Boolean);
      // If ANY line of the effect is conditional ("When...", "While...",
      // "grants", "stacks"...), the whole effect is a conditional/proc
      // bonus, not a flat stat — skip it entirely rather than counting
      // one of its lines (e.g. the Sprint Accelerator 4pc "Accelerator
      // Release: Electric Skill Power Boost Ratio 6.4%[+]" line, which
      // only applies while the Accelerator Release buff is active).
      const isConditional = lines.some((l) =>
        CONDITIONAL_WORDS.some((w) => l.toLowerCase().includes(w)),
      );
      if (isConditional) {
        for (const line of lines) unparsed.push({ setName, setCount, effect: line });
        continue;
      }
      for (const line of lines) {
        const parsed = parseSetBonusLine(line);
        if (parsed) {
          effects.push({ ...parsed, setName, setCount });
        } else {
          unparsed.push({ setName, setCount, effect: line });
        }
      }
    }
  }
  return { effects, unparsed };
}

// Compute effective stats from base stats + equipped modules + reactor +
// external components + Arche Tuning nodes.
// baseStats: [{name, value}] (raw, from the profile)
// modules:   [{name, level}] (equipped modules, level = enchantLevel)
// reactor:   {skillPower, coefficients: [{label, value}], options: [{name, value, op}]} or null
// externalComponents: [{baseStats, subOptions, cores, setName, setOptions}] or null
// archeTotals: the pre-resolved computeTotals result from arche.js
//   ({totals: [{stat, value, op}], unmatchedNodeCount, resolvedCount})
//   or null. The catalog values are already on the internal scale
//   (Multiply = percent, Add = points/flat), so they fold in exactly
//   like module effects — no conversion. Nodes with no effects (Mutant
//   Cell Slot, Tuning Starting/Connection points) contribute nothing and
//   are not unmatched.
// Returns { stats: [{name, value}] (base order first, then any new stats),
//           uncounted: [module names not found in the repository],
//           unparsedSets: [{setName, setCount, effect}] (set bonus lines
//             that could not be parsed — conditional or unrecognised —
//             and were NOT counted),
//           unmatchedArcheNodes: count of active node keys not found in
//             the node catalog (0 when every key resolved) }
export function computeEffectiveStats(baseStats, modules, reactor, externalComponents, archeTotals) {
  const base = Array.isArray(baseStats) ? baseStats : [];
  const equipped = Array.isArray(modules) ? modules : [];

  // Accumulators per stat name.
  const add = new Map(); // stat -> sum of Add values (points / flat)
  const mul = new Map(); // stat -> sum of Multiply values (percent)
  const fixModules = [];
  const uncounted = [];

  // --- Modules ------------------------------------------------------------
  for (const mod of equipped) {
    const name = mod && mod.name;
    if (!name) continue;
    // Ancestor modules are not in the repository (they grant a skill,
    // not flat stats) — skip them silently, they are not "uncounted".
    if (isAncestorModule(mod)) continue;
    const entry = modulesRepo[name];
    if (!entry) {
      uncounted.push(name);
      continue;
    }
    if (entry.special) fixModules.push(entry.special);
    const lvl = String(metaLevel(entry, mod.level));
    const effects = (entry.levels && entry.levels[lvl]) || [];
    for (const eff of effects) {
      if (!eff || !eff.stat) continue;
      if (eff.op === 'Multiply') {
        mul.set(eff.stat, (mul.get(eff.stat) || 0) + Number(eff.value || 0));
      } else {
        add.set(eff.stat, (add.get(eff.stat) || 0) + Number(eff.value || 0));
      }
    }
  }

  // --- Reactor ------------------------------------------------------------
  // skillPower is the reactor's own Skill Power. The Descendant has no
  // base "Skill Power" stat, so the reactor value IS the Skill Power —
  // it is used as the base, not added on top of anything, so there is no
  // double-count. (The reactor's enchantEffects are the breakdown of how
  // skillAtkPower is composed, not extra bonuses — they are NOT added
  // separately.) Any Add/Multiply to "Skill Power" from modules or
  // externals applies on top of this base.
  let reactorSkillPower = null;
  if (reactor && reactor.skillPower != null && !Number.isNaN(Number(reactor.skillPower))) {
    reactorSkillPower = Number(reactor.skillPower);
  }
  if (reactor) {
    // Coefficients (Optimization Condition): each is a flat boost ratio
    // for a skill type, e.g. label "Electric" value 0.2 -> Electric Skill
    // Power Boost Ratio +20 points. Verified against Bunny's in-game
    // panel: 81.2 (Electric Specialist) + 20 = 101.2%.
    for (const c of reactor.coefficients || []) {
      if (!c || !c.label) continue;
      const stat = `${c.label} Skill Power Boost Ratio`;
      add.set(stat, (add.get(stat) || 0) + Number(c.value || 0) * 100);
    }
    // Additional stats (options): apply by operator (see applyApiEffect).
    for (const o of reactor.options || []) {
      applyApiEffect(add, mul, o && o.name, o && o.value, o && o.op);
    }
  }

  // --- External components -------------------------------------------------
  const externals = Array.isArray(externalComponents) ? externalComponents : [];
  for (const c of externals) {
    if (!c) continue;
    // Piece base stats are flat Adds (e.g. DEF 4683, Max HP 646).
    for (const s of c.baseStats || []) {
      if (!s || !s.name) continue;
      add.set(s.name, (add.get(s.name) || 0) + (Number(s.value) || 0));
    }
    // Sub-options and cores carry an operator (Add / Multiply / etc.).
    for (const s of c.subOptions || []) {
      applyApiEffect(add, mul, s && s.name, s && s.value, s && s.op);
    }
    for (const s of c.cores || []) {
      applyApiEffect(add, mul, s && s.name, s && s.value, s && s.op);
    }
  }
  // Set bonuses: only the tiers the equipped piece count unlocks, each
  // applied once per set (not once per piece).
  const { effects: setEffects, unparsed: unparsedSets } = collectSetBonuses(externals);
  for (const e of setEffects) {
    if (e.op === 'Multiply') {
      mul.set(e.stat, (mul.get(e.stat) || 0) + Number(e.value || 0));
    } else {
      add.set(e.stat, (add.get(e.stat) || 0) + Number(e.value || 0));
    }
  }

  // --- Arche Tuning -------------------------------------------------------
  // Node effects arrive pre-resolved by computeTotals (arche.js): each
  // total is a (stat, value, op) sum across the active nodes. The catalog
  // values are already on the internal scale (Multiply = percent, Add =
  // points/flat), so they fold in exactly like module effects — no
  // conversion. Nodes with no effects (Mutant Cell Slot, Tuning
  // Starting/Connection points) contribute nothing and are not unmatched;
  // a key missing from the catalog is counted as unmatched, never guessed.
  let unmatchedArcheNodes = 0;
  if (archeTotals && Array.isArray(archeTotals.totals)) {
    for (const t of archeTotals.totals) {
      if (!t || !t.stat) continue;
      if (t.op === 'Multiply') {
        mul.set(t.stat, (mul.get(t.stat) || 0) + Number(t.value || 0));
      } else {
        add.set(t.stat, (add.get(t.stat) || 0) + Number(t.value || 0));
      }
    }
    unmatchedArcheNodes = Number(archeTotals.unmatchedNodeCount) || 0;
  }

  // Build the effective stat list: base order first, then new stats.
  // "Skill Power" (from the reactor) is inserted after the base stats.
  const order = [];
  const baseMap = new Map();
  for (const s of base) {
    if (!s || !s.name) continue;
    if (!baseMap.has(s.name)) {
      baseMap.set(s.name, Number(s.value) || 0);
      order.push(s.name);
    }
  }
  if (reactorSkillPower != null && !baseMap.has('Skill Power')) {
    baseMap.set('Skill Power', reactorSkillPower);
    order.push('Skill Power');
  }
  for (const name of add.keys()) {
    if (!baseMap.has(name)) order.push(name);
  }
  for (const name of mul.keys()) {
    if (!baseMap.has(name) && !order.includes(name)) order.push(name);
  }

  const effective = new Map();
  // Pre-fix effective values: a "Fixes" conversion reads the source stat
  // BEFORE it is fixed (e.g. Extreme HP reads Max Shield before Shield
  // is set to 1), so compute these before folding any fix in.
  const preFix = new Map();
  for (const name of order) {
    const baseVal = baseMap.get(name) || 0;
    const addVal = add.get(name) || 0;
    const mulVal = mul.get(name) || 0;
    preFix.set(name, (baseVal + addVal) * (1 + mulVal / 100));
  }

  // Fold each "Fixes" conversion into the TARGET stat's Add pool. The
  // conversion is a flat bonus (a % of the pre-fix source stat) and the
  // game applies the target stat's own % multipliers to it — so it must
  // join the Add pool BEFORE the effective value is computed, not be
  // added to the already-multiplied value. (Proof: Bunny — adding the
  // 19.8% of Shield after the Max HP multipliers gives 26,419.392, but
  // adding it to the Add pool first gives 29,549.427, matching the
  // in-game 29,549.426.)
  for (const fix of fixModules) {
    if (!fix || fix.kind !== 'fix') continue;
    const fromVal = preFix.has(fix.fromStat) ? preFix.get(fix.fromStat) : 0;
    const bonus = fromVal * (Number(fix.pct) || 0) / 100;
    add.set(fix.toStat, (add.get(fix.toStat) || 0) + bonus);
    if (!order.includes(fix.toStat)) order.push(fix.toStat);
  }

  // Final effective values (now including the fix conversions in the Add
  // pool, so the target stat's multipliers apply to them).
  for (const name of order) {
    const baseVal = baseMap.get(name) || 0;
    const addVal = add.get(name) || 0;
    const mulVal = mul.get(name) || 0;
    effective.set(name, (baseVal + addVal) * (1 + mulVal / 100));
  }

  // Set each fixed stat to its fix value (e.g. Max Shield -> 1).
  for (const fix of fixModules) {
    if (!fix || fix.kind !== 'fix') continue;
    effective.set(fix.fixStat, Number(fix.fixValue));
    if (!order.includes(fix.fixStat)) order.push(fix.fixStat);
  }

  const stats = order.map((name) => ({
    name,
    // Round to 3 decimals to remove float noise (e.g. 3197.9999999).
    value: Math.round((effective.get(name) || 0) * 1000) / 1000,
  }));

  return { stats, uncounted, unparsedSets, unmatchedArcheNodes };
}

// --- Effective weapon stats --------------------------------------------
// The weapon analogue of computeEffectiveStats: base stats after the
// equipped modules and cores are applied. The API sends RAW base stats
// for weapons too (proven 2026-12-03: Shadow's firearmAtkStats and
// baseStats match Nexon's weapon.json Lv 100 values exactly), so the
// app must apply modules and cores itself — the base-stat DPS was
// 1,842,447 against an in-game 14,061,567.
//
// Stacking is the same rule as for Descendant stats (same-stat Adds sum,
// same-stat Multiplies sum, effective = (base + sumAdd) x (1 +
// sumMul/100)), with four weapon-specific rules. Verified against TWO
// in-game ground truths for Shadow (Matt, 2026-12-03): before mods
// (cores + intrinsic only) 6,205,990 and after mods (full build)
// 14,303,850. The corrected model recomputes 6,360,397 (+2.49%) and
// 14,081,955 (-1.55%). The remaining gap is unaccounted for — the
// model's before-to-after growth is ~4% too small; the most likely
// unmodelled piece is a small part of the modules' Additional Attack
// Chance (see rule 3). Do not force the numbers; if a later in-game
// figure shows the gap is systematic, the model — not the target —
// should move.
//   1. additionalStats are separate bonuses, NOT already in baseStats
//      (proven: Magnus AA's baseStats has no Fire ATK but its
//      additionalStats has "Fire ATK 8", and baseStats Rounds per
//      Magazine is 30 while additionalStats has 0.031). They fold in
//      like API effects, with two exceptions below.
//   2. Critical Hit Damage is a MULTIPLIER on weapons (base 1.1, not
//      110 points as on Descendants). An API 'Add' on it (0.128) adds
//      the raw value to the multiplier (1.1 + 0.128 = 1.228),
//      following the operator literally. The old reading (a relative
//      Multiply, 1.1 x 1.128 = 1.2408) was fitted under the old,
//      wrong crit/AA model; with the corrected model the flat reading
//      fits better. Module Crit Damage effects are Multiply (percent).
//      No weapon module puts Crit Damage in the Add pool, so the Add
//      pool for it only ever holds API 'Add' values.
//   3. Additional Attack Chance counts the CORE (+34.6) and the
//      additionalStats (+17.1) — 51.7% total — and does NOT count
//      module effects. This is the REVERSE of the 1.0.23 rule (which
//      counted module effects only); that rule was fitted to the old
//      in-game figure (14,061,567) under the old crit term, which
//      overcounted crit and masked the error. The before-mods ground
//      truth exposes it: with module-only chance the before-mods DPS
//      is ~3.11M, half the in-game 6,205,990. This is an empirical
//      finding, not a settled mechanic — flag it to the user rather
//      than presenting it as a rule. (Additional Attack Damage DOES
//      count everything: modules + cores.)
//   4. "Adds {Attr} ATK equal to {pct}%[x] of {Base} ATK" (the
//      Enhancement modules) adds pct% of the BASE weapon ATK to the
//      attribute ATK AFTER that attribute's own multipliers — not
//      into the Add pool before them.
// Attack Speed is driven by the separate "Attack Speed Modifier" stat
// (modules give "Attack Speed Modifier +30%[+]", never "Attack Speed"
// directly): effective Attack Speed = base x (1 + Modifier/100).
// Fire Rate is only ever Multiply, so it is base x (1 + Mul/100).
//
// Returns null when the weapon is missing or a required base stat is
// missing. Otherwise returns { isMelee, atk, ratePerSec, critRate,
// critDamage, addChance, addDamage, multiChance, multiDamage, effective
// } where atk is the total effective ATK (base + all attribute ATKs),
// ratePerSec is shots/attacks per second, critRate is in percentage
// points, critDamage is a multiplier, and the Chance/Damage pairs are
// the Additional Attack (melee) and Multi-Hit (firearm) proc values.
export function computeEffectiveWeaponStats(w) {
  if (!w) return null;
  const isMelee = /melee/i.test(String(w.type || ''));
  const atkStats = Array.isArray(w.atkStats) ? w.atkStats : [];
  const baseStats = Array.isArray(w.baseStats) ? w.baseStats : [];
  const findStat = (list, name) => {
    const s = list.find((x) => x && x.name === name);
    return s ? Number(s.value) : null;
  };
  const baseAtkName = isMelee ? 'Melee Weapon ATK' : 'Firearm ATK';
  const baseAtk = findStat(atkStats, baseAtkName);
  if (baseAtk == null || !Number.isFinite(baseAtk)) return null;
  const rateName = isMelee ? 'Attack Speed' : 'Fire Rate';
  const baseRate = findStat(baseStats, rateName);
  const critRateName = isMelee ? 'Melee Weapon Critical Hit Rate' : 'Firearm Critical Hit Rate';
  const critDmgName = isMelee ? 'Melee Weapon Critical Hit Damage' : 'Firearm Critical Hit Damage';
  const baseCritRate = findStat(baseStats, critRateName);
  const baseCritDmg = findStat(baseStats, critDmgName);
  if (baseRate == null || !Number.isFinite(baseRate) || baseRate <= 0) return null;
  if (baseCritRate == null || !Number.isFinite(baseCritRate)) return null;
  if (baseCritDmg == null || !Number.isFinite(baseCritDmg)) return null;

  const add = new Map(); // stat -> sum of Add values
  const mul = new Map(); // stat -> sum of Multiply values (percent)
  const addsAttrAtk = []; // {attr, pct, ofStat} — resolved after multipliers
  const addTo = (m, k, v) => m.set(k, (m.get(k) || 0) + v);

  // additionalStats: separate bonuses (rule 1). Conditional ones
  // ("(vs. Colossus)") are skipped — they only apply against one enemy
  // type. 'Add' on a ratio stat is points; on Crit Damage it is a flat
  // addition to the multiplier (rule 2). Additional Attack Chance
  // counts here (rule 3 — core + additionalStats, not modules).
  for (const s of Array.isArray(w.additionalStats) ? w.additionalStats : []) {
    if (!s || !s.name) continue;
    if (String(s.name).includes('(vs.')) continue;
    const v = Number(s.value);
    if (Number.isNaN(v)) continue;
    if (s.name.includes('Critical Hit Damage')) {
      // Rule 2: 'Add' adds the raw value to the multiplier (1.1 + 0.128
      // = 1.228), following the operator literally. No weapon module
      // puts Crit Damage in the Add pool (all are Multiply), so this
      // pool only ever holds API 'Add' values.
      addTo(add, s.name, v);
    } else if (s.op === 'Multiply' || s.op === 'Percent') {
      addTo(mul, s.name, v * 100);
    } else if (s.op === 'Ratio') {
      addTo(add, s.name, v * 100);
    } else {
      addTo(add, s.name, isRatioStat(s.name) ? v * 100 : v);
    }
  }

  // Modules (repository, by id; name fallback for stored/manual data).
  // Additional Attack Chance from modules does NOT feed the DPS proc
  // (rule 3 — the proc chance is the core + additionalStats only).
  // The module's AA Chance is still shown in the mod display; it just
  // does not count toward the DPS number.
  for (const mod of Array.isArray(w.modules) ? w.modules : []) {
    if (!mod || !mod.name) continue;
    const effects = weaponModuleEffects(mod.id, mod.name, mod.level);
    if (!effects) continue;
    for (const eff of effects) {
      if (!eff || !eff.stat) continue;
      if (eff.stat === 'Additional Attack Chance') continue;
      if (eff.op === 'AddsAttrAtk') {
        addsAttrAtk.push({ attr: eff.stat, pct: Number(eff.value) || 0, ofStat: eff.ofStat });
      } else if (eff.op === 'Multiply') {
        addTo(mul, eff.stat, Number(eff.value) || 0);
      } else {
        addTo(add, eff.stat, Number(eff.value) || 0);
      }
    }
  }

  // Cores: same conversion as additionalStats. Additional Attack Chance
  // counts here (rule 3 — core + additionalStats, not modules) and
  // Crit Damage 'Add' is a flat addition to the multiplier (rule 2).
  for (const c of Array.isArray(w.cores) ? w.cores : []) {
    if (!c || !c.name) continue;
    const v = Number(c.value);
    if (Number.isNaN(v)) continue;
    if (c.name.includes('Critical Hit Damage')) {
      addTo(add, c.name, v);
    } else if (c.op === 'Multiply' || c.op === 'Percent') {
      addTo(mul, c.name, v * 100);
    } else if (c.op === 'Ratio') {
      addTo(add, c.name, v * 100);
    } else {
      addTo(add, c.name, isRatioStat(c.name) ? v * 100 : v);
    }
  }

  const effOf = (name, base) => (base + (add.get(name) || 0)) * (1 + (mul.get(name) || 0) / 100);

  // Total ATK: the base ATK plus every attribute ATK in atkStats (Fire /
  // Chill / Electric / Toxic / Non-Attribute, plus Explosive ATK on
  // launchers — summing atkStats covers them all). An attribute ATK can
  // also appear only through a bonus (e.g. Magnus AA has no base Fire
  // ATK but its additionalStats add "Fire ATK 8"), so the union of the
  // atkStats names and any ATK stat with an Add/Multiply bonus is used —
  // a stat with no base and no bonus is 0 and contributes nothing. The
  // AddsAttrAtk amount (rule 4) joins each attribute ATK AFTER its
  // multipliers.
  const baseAtkByName = new Map(atkStats.map((s) => [s.name, Number(s.value) || 0]));
  const atkNames = new Set(baseAtkByName.keys());
  for (const name of [...add.keys(), ...mul.keys()]) {
    if (name.endsWith(' ATK')) atkNames.add(name);
  }
  let atk = 0;
  const effective = new Map();
  for (const name of atkNames) {
    const base = baseAtkByName.get(name) || 0;
    const v = effOf(name, base);
    effective.set(name, v);
    atk += v;
  }
  for (const a of addsAttrAtk) {
    const ofBase = baseAtkByName.get(a.ofStat);
    if (ofBase == null) continue;
    const amount = (ofBase * a.pct) / 100;
    const cur = effective.get(a.attr) || 0;
    effective.set(a.attr, cur + amount);
    atk += amount;
  }

  // Rate: melee Attack Speed is per second already; Fire Rate is RPM.
  const rateBase = isMelee
    ? (baseRate + (add.get('Attack Speed') || 0)) * (1 + (mul.get('Attack Speed') || 0) / 100) * (1 + (add.get('Attack Speed Modifier') || 0) / 100)
    : (baseRate + (add.get('Fire Rate') || 0)) * (1 + (mul.get('Fire Rate') || 0) / 100);
  const ratePerSec = isMelee ? rateBase : rateBase / 60;

  // Crit: rate in points (base + additionalStats points, then module
  // Multiplies); damage as a multiplier — the base plus any flat 'Add'
  // (additionalStats/cores, rule 2), times (1 + module Multiplies/100).
  const critRate = (baseCritRate + (add.get(critRateName) || 0)) * (1 + (mul.get(critRateName) || 0) / 100);
  const critDamage = (baseCritDmg + (add.get(critDmgName) || 0)) * (1 + (mul.get(critDmgName) || 0) / 100);

  // Proc stats: Additional Attack (melee) and Multi-Hit (firearm).
  // Chance is an Add (points) — Additional Attack Chance is the core +
  // additionalStats (rule 3), NOT modules; Multi-Hit Chance counts
  // modules (and any base value) — Multi-Hit is unverified, by analogy
  // only. Damage is a Multiply on its base (1.0 for Additional Attack,
  // the weapon's base Multi-Hit Damage for firearms).
  const addChance = (findStat(baseStats, 'Additional Attack Chance') || 0) + (add.get('Additional Attack Chance') || 0);
  const addDamage = effOf('Additional Attack Damage', findStat(baseStats, 'Additional Attack Damage') ?? 1.0);
  const multiChance = (findStat(baseStats, 'Multi-Hit Chance') || 0) + (add.get('Multi-Hit Chance') || 0);
  const multiDamage = effOf('Multi-Hit Damage', findStat(baseStats, 'Multi-Hit Damage') ?? 0);

  return {
    isMelee,
    atk,
    ratePerSec,
    critRate,
    critDamage,
    addChance,
    addDamage,
    multiChance,
    multiDamage,
    effective,
  };
}

// --- Ability stats ---------------------------------------------------------
// Skill-related stat names, in in-game panel order. Boost ratios and
// modifiers are grouped by attribute (Electric, Fire, Chill, Toxic,
// Non-Attribute) then by skill type (Singular, Fusion, Tech, Dimension).
// Amplify ratios exist only for the five attributes (Nexon's stat list
// has no Amplify Ratio for the skill types).
export const SKILL_ATTRIBUTES = ['Electric', 'Fire', 'Chill', 'Toxic', 'Non-Attribute'];
export const SKILL_TYPES = ['Singular', 'Fusion', 'Tech', 'Dimension'];
export const SKILL_CORE_STATS = [
  'Skill Power',
  'Skill Power Modifier',
  'Skill Critical Hit Rate',
  'Skill Critical Hit Damage',
  'Skill Cooldown',
  'Skill Cost',
  'Skill Effect Range',
  'Skill Duration UP',
];

// Pick the ability stats to show in the dropdown, from the effective
// stats plus the reactor's coefficient labels (the Descendant's skill
// types, shown even at 0 so the panel reads like the in-game one).
// Returns [{name, value, isRatio}] in display order.
// A row is shown when its effective value is non-zero, when it is a core
// stat, or when it is a Boost Ratio / Amplify Ratio / Modifier for one of
// the reactor's coefficient types.
export function pickAbilityStats(effectiveStats, reactor) {
  const byName = new Map((effectiveStats || []).map((s) => [s.name, Number(s.value) || 0]));
  const coeffLabels = new Set(
    ((reactor && reactor.coefficients) || []).map((c) => c && c.label).filter(Boolean),
  );
  const rows = [];
  const seen = new Set();
  const push = (name) => {
    if (!name || seen.has(name)) return;
    seen.add(name);
    const value = byName.get(name) || 0;
    const isCore = SKILL_CORE_STATS.includes(name);
    const isCoeffType = [...coeffLabels].some((l) => name.startsWith(l + ' '));
    if (value !== 0 || isCore || isCoeffType) {
      rows.push({ name, value, isRatio: name === 'Skill Power' ? false : isRatioStat(name) });
    }
  };

  // Skill Power first (flat number, from the reactor).
  push('Skill Power');
  // Boost ratios, then amplify ratios, then modifiers — attributes first,
  // then skill types (same grouping as the in-game panel).
  for (const group of [...SKILL_ATTRIBUTES, ...SKILL_TYPES]) {
    push(`${group} Skill Power Boost Ratio`);
  }
  for (const group of SKILL_ATTRIBUTES) {
    push(`${group} Skill Power Amplify Ratio`);
  }
  for (const group of [...SKILL_ATTRIBUTES, ...SKILL_TYPES]) {
    push(`${group} Skill Modifier`);
  }
  // Core stats.
  for (const name of SKILL_CORE_STATS) {
    if (name !== 'Skill Power') push(name);
  }
  return rows;
}

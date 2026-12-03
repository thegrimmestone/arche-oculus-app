// Arche Tuning totals for Arche Oculus.
// Totals are computed from a snapshot's activeNodeKeys ("nodeId:x:y") using
// the bundled node catalog (Nexon arche-tuning-node.json + stat.json).
// Each occurrence of a node id counts separately; effects are summed per
// (stat, operator) and Multiply (%) and Add (flat) are never merged.
// Nodes missing from the catalog are counted as unmatched, never guessed.
import catalog from './data/arche-nodes.json' with { type: 'json' };
import { isRatioStat } from './modules.js';
import { fmtNum } from './api.js';

export function getCatalog() {
  return catalog;
}

// Tuning points used by an array of activeNodeKeys.
// Sums each node's required_tuning_point (its `cost` in the catalog):
// Tier1/Tier2 cost 1, Tier3 costs 5, Mutant Cell Slots and the Starting
// Point cost 0, a Tuning Connection Point costs 1. Each occurrence counts
// separately. This is the number the game shows as "tuning points used"
// (max 40) — it is NOT the node count, because a Tier3 node costs 5.
// Nodes missing from the catalog contribute 0 and are counted as unmatched.
export function tuningPointsUsed(activeNodeKeys) {
  const keys = Array.isArray(activeNodeKeys) ? activeNodeKeys : [];
  let points = 0;
  let unmatched = 0;
  for (const key of keys) {
    const nodeId = String(key).split(':')[0];
    const node = catalog[nodeId];
    if (!node) {
      unmatched += 1;
      continue;
    }
    points += node.cost ?? 0;
  }
  return { points, unmatchedNodeCount: unmatched };
}

// Compute totals for an array of activeNodeKeys.
// Returns { totals: [{stat, value, op}], unmatchedNodeCount, resolvedCount }
export function computeTotals(activeNodeKeys) {
  const keys = Array.isArray(activeNodeKeys) ? activeNodeKeys : [];
  const sums = new Map(); // "stat|op" -> {stat, value, op}
  let unmatched = 0;
  let resolved = 0;
  for (const key of keys) {
    const nodeId = String(key).split(':')[0];
    const node = catalog[nodeId];
    if (!node) {
      unmatched += 1;
      continue;
    }
    resolved += 1;
    for (const eff of node.effects || []) {
      const k = `${eff.stat}|${eff.op}`;
      const cur = sums.get(k) || { stat: eff.stat, value: 0, op: eff.op };
      cur.value += eff.value;
      sums.set(k, cur);
    }
  }
  // Sort: Multiply (%) first, then Add; within each, by stat name.
  const totals = [...sums.values()].sort((a, b) => {
    if (a.op !== b.op) return a.op === 'Multiply' ? -1 : 1;
    return a.stat.localeCompare(b.stat);
  });
  // Round to 3 decimals to avoid float noise (e.g. 4015.0319999).
  for (const t of totals) t.value = Math.round(t.value * 1000) / 1000;
  return { totals, unmatchedNodeCount: unmatched, resolvedCount: resolved };
}

// Format one total for display, with the operator shown explicitly and a
// "%" for percentage stats: "Skill Power +4,015.032 [+]", "Max MP +6.6% [x]",
// "Skill Cooldown −3.1% [+]". Multiply values are always percents; Add values
// show "%" only for ratio/percentage-point stats (Skill Cooldown, Skill Cost,
// Skill Power Modifier, ...), decided by isRatioStat().
export function fmtTotal(t) {
  const sign = t.value > 0 ? '+' : t.value < 0 ? '−' : '';
  const abs = Math.abs(t.value);
  // fmtNum handles the decimals and the thousand separators, so a total
  // like Skill Power 4015.032 displays as 4,015.032.
  const num = fmtNum(abs);
  const isMul = t.op === 'Multiply';
  const showPct = isMul || isRatioStat(t.stat);
  return `${t.stat} ${sign}${num}${showPct ? '%' : ''} ${isMul ? '[x]' : '[+]'}`;
}

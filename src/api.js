// Live lookup + normalisation for Arche Oculus.
// The live build comes from TFD Hub's public player-profile API, which serves
// the Nexon Open API data as JSON. TFD Hub does NOT send CORS headers, so a
// plain WebView fetch is blocked; the app uses Capacitor's native HTTP
// (CapacitorHttp) which bypasses CORS. A plain fetch is tried as a fallback.
import { CapacitorHttp } from '@capacitor/core';
import statNames from './data/stat-names.json' with { type: 'json' };

export const PROFILE_URL = (tag) =>
  `https://www.tfdhub.gg/api/tfd/players/profile?name=${encodeURIComponent(tag)}&locale=en`;

// --- Fetch -----------------------------------------------------------------
export async function fetchLiveProfile(tag) {
  const url = PROFILE_URL(tag);
  // 1) Native HTTP (bypasses CORS) — the primary path on the phone.
  try {
    const res = await CapacitorHttp.get({
      url,
      headers: { Accept: 'application/json' },
      connectTimeout: 20000,
      readTimeout: 30000,
    });
    if (res && res.status >= 200 && res.status < 300 && res.data) {
      return { ok: true, data: res.data, via: 'native' };
    }
    return { ok: false, error: `TFD Hub returned HTTP ${res ? res.status : '?'}` };
  } catch (e) {
    // fall through to plain fetch
  }
  // 2) Plain fetch fallback (works if CORS is ever allowed, or in a browser).
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return { ok: false, error: `TFD Hub returned HTTP ${res.status}` };
    const data = await res.json();
    return { ok: true, data, via: 'fetch' };
  } catch (e) {
    return { ok: false, error: 'Could not reach TFD Hub. Check your connection and try again.' };
  }
}

// --- Formatting helpers ----------------------------------------------------
export function statName(id) {
  return statNames[String(id)] || `Stat ${id}`;
}

// Reactor coefficient stat ids are "... Skill Power Boost Ratio" stats; the
// coefficient is the skill type, so strip the suffix for display.
export function coefLabel(statId) {
  const name = statName(statId);
  return name.replace(/ Skill Power Boost Ratio$/, '');
}

export function fmtNum(v) {
  // A string that already carries separators is un-comma'd first, so a
  // value is never double-formatted.
  const raw = typeof v === 'string' ? v.replace(/,/g, '') : v;
  if (raw === null || raw === undefined || Number.isNaN(raw)) return '—';
  const n = Number(raw);
  if (!Number.isFinite(n)) return String(v);
  // Trim trailing zeros; keep up to 3 decimals.
  const s = String(Math.round(n * 1000) / 1000).replace(/\.0+$/, '');
  // Thousand separators in the integer part only — the fractional part
  // (if any) is left exactly as it is, so 1000000 becomes 1,000,000 and
  // 21712.573 becomes 21,712.573; small numbers are unchanged. This is
  // display-only: no stored value or computation is affected.
  const dot = s.indexOf('.');
  const intPart = dot === -1 ? s : s.slice(0, dot);
  const fracPart = dot === -1 ? '' : s.slice(dot); // includes the '.'
  const sign = intPart.startsWith('-') ? '-' : '';
  const digits = sign ? intPart.slice(1) : intPart;
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + fracPart;
}

// A stat value + operator -> display string, e.g. 37.5% [x] or 7500 [+]
export function fmtStatValue(value, op) {
  const v = Number(value);
  if (op === 'Multiply') return `${fmtNum(v * 100)}% [x]`;
  return `${fmtNum(v)} [+]`;
}

// --- Normalisation ---------------------------------------------------------
// Convert the TFD Hub profile JSON into the app's build object. Anything the
// API does not provide (Transcendent weapon Quality / Points / Split, Mutant
// Cell) is left as null so the UI says "not recorded" instead of inventing it.
export function normalizeProfile(json, opts = {}) {
  const d = json || {};
  const desc = d.descendant || {};
  const modules = Array.isArray(desc.modules) ? desc.modules : [];

  const trigger = modules.find((m) => m.moduleType === 'Trigger') || null;
  const transcendent = modules.find((m) => m.rarity === 'Transcendent' && m.moduleType !== 'Trigger') || null;
  const ancestor = modules.find((m) => m.ancestorStatSelection) || null;

  const parseTrigger = (m) => {
    if (!m) return null;
    const match = /^\[([^\]]+)\]\s*(.+)$/.exec(m.name || '');
    if (match) return { name: match[2], category: match[1] };
    return { name: m.name, category: null };
  };

  const weapons = (Array.isArray(d.weapons) ? d.weapons : []).map((w) => ({
    slotId: w.slotId,
    name: w.name,
    type: w.type,
    level: w.level,
    rarity: w.rarity,
    isTranscendent: w.rarity === 'Transcendent',
    abilityName: w.perkAbilityName || null,
    abilityDescription: w.perkAbilityDescription || null,
    moduleCapacity: w.moduleCapacity,
    moduleMaxCapacity: w.moduleMaxCapacity,
    atkStats: (w.firearmAtkStats || []).map((s) => ({ name: s.name, value: s.value })),
    baseStats: (w.baseStats || []).map((s) => ({ name: s.name, value: s.value })),
    // additionalStats: extra bonuses the API reports separately from the
    // base stats (e.g. Critical Hit Rate/Damage and Additional Attack
    // Chance). They are NOT already in baseStats — they are separate
    // bonuses that the effective-stats computation must fold in (see
    // computeEffectiveWeaponStats). Kept as-is so the DPS uses them.
    additionalStats: (w.additionalStats || []).map((s) => ({ name: s.name, value: s.value, op: s.operatorType || null })),
    modules: (w.modules || []).map((m) => ({
      // The module id is kept: weapon module names are NOT unique (the
      // same name appears once per weapon class, and variants with the
      // same name can have different effects), so the id is the only
      // exact key into the weapon module repository. Older snapshots
      // and manual entries have no id and fall back to a name lookup.
      id: m.id || null,
      name: m.name,
      level: m.enchantLevel,
      socket: m.socketType || null,
    })),
    // Equipped weapon cores. Only Ultimate weapons have them (5 core
    // slots); Transcendent weapons have none and neither do Rare weapons,
    // so those come through as an empty array — never invented.
    cores: (w.cores || []).map((c) => ({
      slotId: c.slotId,
      coreType: c.coreType || null,
      name: c.name,
      value: c.value,
      op: c.operatorType || null,
    })),
    // The Nexon API does not expose these; only manual entry records them.
    quality: null,
    points: null,
    split: null,
  }));

  const reactor = d.reactor || null;
  const reactorNorm = reactor
    ? {
        name: reactor.name,
        level: reactor.level,
        skillPower: reactor.skillAtkPower,
        coefficients: (reactor.skillPowerCoefficients || []).map((c) => ({
          label: coefLabel(c.statId),
          value: c.value,
        })),
        options: (reactor.additionalStats || []).map((s) => ({
          name: s.name,
          value: s.value,
          op: s.operatorType,
        })),
      }
    : null;

  const externals = (Array.isArray(d.externalComponents) ? d.externalComponents : []).map((c) => ({
    slot: c.slot,
    name: c.name,
    level: c.level,
    baseStats: (c.baseStats || []).map((s) => ({ name: s.name, value: s.value })),
    // Sub options (additionalStats)
    subOptions: (c.additionalStats || []).map((s) => ({
      name: s.name,
      value: s.value,
      op: s.operatorType,
    })),
    // Core options (cores)
    cores: (c.cores || []).map((s) => ({
      coreType: s.coreType,
      name: s.name,
      value: s.value,
      op: s.operatorType,
    })),
    setName: c.setOptions && c.setOptions.length ? c.setOptions[0].setOption : null,
    setOptions: (c.setOptions || []).map((s) => ({
      setCount: s.setCount,
      effect: s.effect,
    })),
  }));

  const at = d.archeTuning || {};
  const activeNodeKeys = Array.isArray(at.activeNodeKeys) ? at.activeNodeKeys : [];

  return {
    kind: 'snapshot',
    source: opts.source || 'live',
    fetchedAt: d.fetchedAt || new Date().toISOString(),
    userName: d.userName || null,
    platformType: d.platformType || null,
    masteryRankLevel: d.masteryRankLevel ?? null,
    masteryRankExp: d.masteryRankExp ?? null,
    descendant: {
      name: desc.name || null,
      level: desc.level ?? null,
      moduleCapacity: desc.moduleCapacity ?? null,
      moduleMaxCapacity: desc.moduleMaxCapacity ?? null,
      baseStats: (desc.baseStats || []).map((s) => ({ name: s.name, value: s.value })),
      modules: modules.map((m) => ({
        slotId: m.slotId,
        name: m.name,
        level: m.enchantLevel,
        socket: m.socketType || null,
        type: m.moduleType || null,
        tier: m.tierId || null,
        rarity: m.rarity || null,
      })),
      triggerModule: parseTrigger(trigger),
      transcendentModule: transcendent
        ? { name: transcendent.name, level: transcendent.enchantLevel }
        : null,
      ancestorModule: ancestor
        ? { name: ancestor.name, level: ancestor.enchantLevel }
        : null,
    },
    weapons,
    reactor: reactorNorm,
    externalComponents: externals,
    archeTuning: {
      boardId: at.boardId || null,
      activeNodeKeys,
      activeNodeCount: at.activeNodeCount ?? activeNodeKeys.length,
      // Not exposed by the API; only manual entry records it.
      mutantCell: null,
      totals: null, // computed by the app from the node catalog
      unmatchedNodeCount: 0,
    },
    notes: '',
  };
}

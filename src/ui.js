// Rendering for Arche Oculus. All views are plain HTML strings; main.js
// wires events via delegation on data-action attributes.
import { fmtNum, fmtStatValue } from './api.js';
import { computeTotals, fmtTotal, tuningPointsUsed } from './arche.js';
import { computeEffectiveStats, computeEffectiveWeaponStats, moduleEffectLines, pickAbilityStats } from './modules.js';
import transcendentTraits from './data/transcendent-traits.json' with { type: 'json' };

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function fmtTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

export function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

const TRAIT_COLORS = ['#f8c938', '#dd61ff', '#6ae196', '#7ec8ff', '#ff9e6a', '#c9d1d9', '#f0a35e', '#8affc1'];

// Weapon rarity chip — every weapon rarity gets a pill in its color:
// Transcendent rust (#BE5335), Ultimate gold (#f8c938), Rare purple
// (#dd61ff, the same purple as Transcendent trait 2), Common sky blue
// (#38BDF8). This is the WEAPON rarity display only — the TRAIT_COLORS
// above (trait 1 gold, trait 2 purple, trait 3 green) are separate and
// unchanged, as is the gold "Transcendent" chip for the Transcendent
// MODULE in the Modules section. A weapon with no rarity recorded gets
// no pill rather than a guessed one.
export function rarityChip(w) {
  if (!w) return '';
  const r = String(w.rarity || '').toLowerCase();
  if (w.isTranscendent || r === 'transcendent') return '<span class="chip transcendent">Transcendent</span>';
  if (r === 'ultimate') return '<span class="chip gold">Ultimate</span>';
  if (r === 'rare') return '<span class="chip rare">Rare</span>';
  if (r === 'common') return '<span class="chip common">Common</span>';
  return '';
}

// Weapon rarity class for the weapon CARD border — the same rarity→color
// mapping as rarityChip, so the card outline matches the pill: Transcendent
// rust, Ultimate gold, Rare purple, Common sky blue. Returns '' for a
// weapon with no rarity recorded (default border) rather than a guessed one.
export function rarityClass(w) {
  if (!w) return '';
  const r = String(w.rarity || '').toLowerCase();
  if (w.isTranscendent || r === 'transcendent') return 'rarity-transcendent';
  if (r === 'ultimate') return 'rarity-ultimate';
  if (r === 'rare') return 'rarity-rare';
  if (r === 'common') return 'rarity-common';
  return '';
}

// --- Build display (shared by Live view and Loadout detail) ---------------
export function renderBuild(b, opts = {}) {
  const desc = b.descendant || {};
  const at = b.archeTuning || {};
  const totals = at.totals ?? computeTotals(at.activeNodeKeys || []);
  // Tuning points used (max 40) — the sum of each selected node's cost
  // (Tier3 = 5, Tier1/Tier2 = 1, Mutant Cell Slot = 0, Connection Point = 1),
  // NOT the node count. Falls back to the API's node count only when no node
  // keys are recorded (e.g. the seed snapshot), since points cannot be
  // derived without keys.
  const pointsUsed = (at.activeNodeKeys || []).length > 0
    ? tuningPointsUsed(at.activeNodeKeys).points
    : (at.activeNodeCount ?? 0);
  const pct = pointsUsed ? Math.min(100, Math.round((pointsUsed / 40) * 100)) : 0;

  // Hero — effective stats (base stats after equipped modules, reactor,
  // external components, and Arche Tuning nodes).
  const eff = computeEffectiveStats(desc.baseStats, desc.modules, b.reactor, b.externalComponents, totals);
  const heroStats = eff.stats.slice(0, 4);
  let html = '';

  html += `<section class="card hero">
    <h2>${opts.heroLabel || 'Currently equipped'}</h2>
    <p class="desc-name">${esc(desc.name || 'Unknown Descendant')}</p>
    <p class="desc-sub">Level ${desc.level ?? '—'} · Mastery Rank ${b.masteryRankLevel ?? '—'}${b.platformType ? ' · ' + esc(b.platformType) : ''}</p>
    <div class="stats">
      <div class="stat"><b>${desc.moduleCapacity ?? '—'} / ${desc.moduleMaxCapacity ?? '—'}</b><span>Module capacity</span></div>
      ${heroStats.map((s) => `<div class="stat"><b>${fmtNum(s.value)}</b><span>${esc(s.name)}</span></div>`).join('')}
    </div>
    <p class="small muted" style="margin:10px 0 0">Stats after modules, reactor, externals &amp; Arche Tuning · ${b.source === 'live' ? 'Live fetch' : b.source === 'manual' ? 'Manual entry' : 'Seeded snapshot'} · ${fmtTime(b.fetchedAt)}</p>
    ${eff.uncounted.length ? `<p class="small faint" style="margin:6px 0 0">Module bonus not counted for: ${eff.uncounted.map((n) => esc(n)).join(', ')} (not in the module data).</p>` : ''}
  </section>`;

  // Ability stats — effective skill stats, like the in-game Skill panel.
  html += renderAbilityStats(eff.stats, b.reactor);

  // Trigger Module box — the trigger module's function is its Nexon
  // description text (the granted skill / trigger condition), which has
  // no flat effects, so the repository stores it as `text`. Look the
  // module up in the equipped list (full name, e.g. "[Training] Power
  // Beyond") and show the text under the box; nothing is invented.
  if (desc.triggerModule) {
    const triggerMod = (desc.modules || []).find((m) => m.type === 'Trigger');
    const triggerLines = triggerMod ? moduleEffectLines(triggerMod, false) : [];
    const triggerText = triggerLines.length
      ? `<div class="mod-effects" style="margin-top:8px">${triggerLines.map((l) => `<div>${esc(l)}</div>`).join('')}</div>` : '';
    html += `<section class="card"><div class="trigger-box">
      <div><div class="label">Trigger Module</div><div class="name">${esc(desc.triggerModule.name)}</div></div>
      ${desc.triggerModule.category ? `<span class="chip" style="margin-left:auto">${esc(desc.triggerModule.category)}</span>` : ''}
    </div>${triggerText}</section>`;
  }

  // Modules — one collapsible dropdown (closed by default) so the page is
  // not a long wall of mods; the header and count stay visible. The
  // Transcendent / Ancestor rows live inside it with the rest of the list,
  // and the content is unchanged. When no modules are recorded at all
  // there is nothing to collapse, so the plain message stays.
  const mods = desc.modules || [];
  const listMods = mods.filter((m) => m.rarity !== 'Transcendent' && m.rarity !== 'Ancestor' && m.type !== 'Trigger');
  html += `<section class="card">`;
  if (mods.length) {
    html += `<details class="mod-list"><summary><h2 style="display:inline">Modules (${mods.length})</h2></summary>`;
    if (desc.transcendentModule) {
      // A Transcendent skill module has no flat effects, but it does
      // have a function — its skill description from the repository —
      // so show it under the chip row (same one-line-per-line layout).
      const tLines = moduleEffectLines(desc.transcendentModule, false);
      const tText = tLines.length ? `<div class="mod-effects" style="margin:2px 0 6px">${tLines.map((l) => `<div>${esc(l)}</div>`).join('')}</div>` : '';
      html += `<p class="row"><span class="chip gold">Transcendent</span><b>${esc(desc.transcendentModule.name)}</b><span class="muted small">Lv ${desc.transcendentModule.level ?? '—'}</span></p>${tText}`;
    }
    if (desc.ancestorModule) {
      html += `<p class="row"><span class="chip purple">Ancestor</span><b>${esc(desc.ancestorModule.name)}</b><span class="muted small">${desc.ancestorModule.level != null ? 'Lv ' + desc.ancestorModule.level : ''}</span></p>`;
    }
    if (listMods.length) {
      html += `<ul class="list">${listMods.map((m) => renderModRow(m, false)).join('')}</ul>`;
    }
    html += `</details>`;
  } else {
    html += `<h2>Modules (${mods.length})</h2><p class="muted">No modules recorded.</p>`;
  }
  html += `</section>`;

  // Weapons
  html += `<section class="card"><h2>Weapons (${(b.weapons || []).length})</h2>`;
  if (!b.weapons || !b.weapons.length) {
    html += `<p class="muted">No weapons recorded.</p>`;
  }
  for (const w of b.weapons || []) {
    html += renderWeapon(w, opts);
  }
  html += `</section>`;

  // Reactor
  if (b.reactor) {
    const r = b.reactor;
    html += `<section class="card"><h2>Reactor</h2>
      <h3>${esc(r.name)}</h3>
      <p class="muted small">Level ${r.level ?? '—'}${r.skillPower != null ? ' · Skill Power ' + fmtNum(r.skillPower) : ''}</p>
      ${r.coefficients && r.coefficients.length ? `<p class="small">Skill Power: ${r.coefficients.map((c) => `${esc(c.label)} ${fmtNum(c.value * 100)}%`).join(' / ')}</p>` : ''}
      ${r.options && r.options.length ? `<details class="reactor-options"><summary>Options (${r.options.length})</summary><ul class="bullets">${r.options.map((o) => `<li>${esc(o.name)} ${fmtStatValue(o.value, o.op)}</li>`).join('')}</ul></details>` : ''}
    </section>`;
  }

  // External components — grouped by set, compact.
  html += `<section class="card"><h2>External Components</h2>`;
  html += renderExternalComponents(b.externalComponents);
  html += `</section>`;

  // Arche Tuning
  html += `<section class="card"><h2>Arche Tuning</h2>
    <div class="row"><b>${pointsUsed} / 40</b><span class="muted small">tuning points used</span></div>
    <div class="progress" style="margin:8px 0 10px"><span style="width:${pct}%"></span></div>
    <p class="small">Mutant Cell: ${at.mutantCell ? `<b>${esc(at.mutantCell)}</b>` : '<span class="not-recorded">not recorded</span>'}</p>`;

  if (totals && totals.totals && totals.totals.length) {
    html += `<details class="totals"><summary>Total applied effects</summary><div class="totals-body"><ul class="bullets">
      ${totals.totals.map((t) => `<li>${esc(fmtTotal(t))}</li>`).join('')}
    </ul>`;
    if (totals.unmatchedNodeCount > 0) {
      html += `<p class="small faint" style="margin:8px 0 0">${totals.unmatchedNodeCount} node${totals.unmatchedNodeCount === 1 ? '' : 's'} could not be matched to the node data and ${totals.unmatchedNodeCount === 1 ? 'is' : 'are'} not included above.</p>`;
    }
    html += `</div></details>`;
  } else if ((at.activeNodeKeys || []).length > 0) {
    html += `<p class="not-recorded">Node effects not recorded for this snapshot.</p>`;
    if (totals && totals.unmatchedNodeCount > 0) {
      html += `<p class="small faint">${totals.unmatchedNodeCount} node(s) could not be matched to the node data.</p>`;
    }
  } else {
    html += `<p class="not-recorded">No Arche Tuning nodes recorded for this snapshot.</p>`;
  }
  html += `</section>`;

  return html;
}

function renderAbilityStats(effectiveStats, reactor) {
  const rows = pickAbilityStats(effectiveStats, reactor);
  if (!rows.length) return '';
  const fmtRow = (r) => {
    const v = r.isRatio ? `${fmtNum(r.value)}%` : fmtNum(r.value);
    return `<li><span class="name">${esc(r.name)}</span><span class="meta"><b>${v}</b></span></li>`;
  };
  return `<section class="card"><details class="ability-stats"><summary><h2 style="display:inline">Ability stats</h2></summary>
    <ul class="list">${rows.map(fmtRow).join('')}</ul>
  </details></section>`;
}

// The trait names of a Transcendent weapon, in trait order, from
// transcendent-traits.json — used to label the three split-entry boxes.
// Returns null when the weapon has no trait entry (an unknown weapon),
// in which case the boxes fall back to plain "Trait 1/2/3" labels.
export function transcendentTraitNames(weaponName) {
  const entry = transcendentTraits[weaponName];
  if (!entry || !Array.isArray(entry.traits)) return null;
  return entry.traits.map((t) => t.name).filter(Boolean);
}

// Color-code a Transcendent weapon's ability description by trait, using
// the weapon's trait key phrases from transcendent-traits.json (trait 1
// gold, trait 2 purple, trait 3 green — TRAIT_COLORS, the same colors as
// the point-distribution bar and legend). Sentences run in trait order, so
// the matcher advances to the highest-index trait whose key phrase appears
// in a sentence and never goes back (a sentence naming an earlier trait is
// naming it as a condition, e.g. "When defeating an enemy with Arche
// Energy Bullets, trigger Arche Explosion" is trait 3). A sentence matching
// no trait inherits the most recently colored trait (it continues that
// trait's effect). The "does not affect other skill effects" disclaimer is
// never colored. A weapon with no trait entry falls back to the plain
// description.
const DISCLAIMER_RE = /does not affect other skill effects/i;

export function colorAbilityDescription(weaponName, description) {
  const text = String(description ?? '');
  const entry = transcendentTraits[weaponName];
  if (!entry || !Array.isArray(entry.traits) || !entry.traits.length || !text) {
    return esc(text);
  }
  const sentences = text
    .replace(/\s*\n\s*/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const lower = (s) => s.toLowerCase();
  let current = -1; // index of the most recently colored trait
  const out = sentences.map((s) => {
    if (DISCLAIMER_RE.test(s)) return esc(s);
    const ls = lower(s);
    // Highest-index trait whose key phrase appears in this sentence.
    let highest = -1;
    entry.traits.forEach((t, ti) => {
      for (const key of t.keys || []) {
        if (ls.indexOf(lower(key)) !== -1 && ti > highest) highest = ti;
      }
    });
    if (highest > current) current = highest;
    if (current !== -1) {
      return `<span style="color:${TRAIT_COLORS[current % TRAIT_COLORS.length]}">${esc(s)}</span>`;
    }
    return esc(s);
  });
  return out.join(' ');
}

// Weapon DPS — from EFFECTIVE weapon stats (base stats after the
// equipped modules and cores are applied), not the raw base stats.
// The base-stat version read 1,842,447 for Shadow, because the API
// sends raw base stats and the modules and cores were never applied.
// DPS = (effective ATK + attribute ATKs) x rate x (1 + crit rate x
// (crit damage - 1)) x proc multiplier. The crit term is the expected
// value: a crit deals critDamage x the hit, so (1 - rate) x 1 + rate x
// critDamage = 1 + rate x (critDamage - 1); the old form
// (1 + rate x critDamage) double-counted the base hit on crits.
// Weak Point Damage is excluded — it only applies on weak-point hits,
// so it is not part of sustained DPS. The proc multiplier is
// Additional Attack for melee weapons and Multi-Hit for firearms:
// 1 + (chance x damage), the expected extra damage from the proc.
// Additional Attack chance counts the core + additionalStats only,
// NOT modules (see rule 3 in computeEffectiveWeaponStats — an
// empirical finding, reversed from the 1.0.23 module-only rule once
// the before-mods ground truth exposed it). Multi-Hit is the firearm
// parallel, by analogy — no in-game firearm DPS has been verified
// against yet.
// Scale notes, read off the live API data: "Fire Rate" is in rounds per
// minute (a Handgun reads 705, an Assault Rifle 571), so it is divided
// by 60 to get shots per second; "Attack Speed" on melee weapons is
// already per second. "Critical Hit Rate" is a percentage (3 = 3%), so
// it is divided by 100. "Critical Hit Damage" is already a multiplier
// (1.2 = 1.2x), so it is used as-is and NOT divided by 100. Returns
// null when any required stat is missing, so the UI omits the DPS line
// instead of showing 0 or a guessed number.
// Verified against TWO in-game ground truths for Shadow (Matt,
// 2026-12-03): before mods (cores + intrinsic only) 6,205,990 and
// after mods (full build) 14,303,850. The corrected model recomputes
// 6,360,397 (+2.49%) and 14,081,955 (-1.55%). The remaining gap is
// unaccounted for (the model's before-to-after growth is ~4% too
// small, most likely a small unmodelled part of the modules'
// Additional Attack Chance). If a later in-game figure shows the gap
// is systematic, the model — not the target — should move.
export function computeWeaponDps(w) {
  const eff = computeEffectiveWeaponStats(w);
  if (!eff) return null;
  // Crit is an expected-value multiplier: a crit deals critDamage x the
  // hit, so expected damage = (1 - rate) x 1 + rate x critDamage =
  // 1 + rate x (critDamage - 1). The old form (1 + rate x critDamage)
  // double-counts the base hit on crits and overstates DPS.
  const critMult = 1 + (eff.critRate / 100) * (eff.critDamage - 1);
  // Proc multiplier: Additional Attack (melee) or Multi-Hit (firearm).
  // Only one applies — a melee weapon has no Multi-Hit stats and a
  // firearm has no Additional Attack stats, so the other's chance is 0
  // and its multiplier is 1.
  const addMult = 1 + (eff.addChance / 100) * eff.addDamage;
  const multiMult = 1 + (eff.multiChance / 100) * eff.multiDamage;
  const dps = eff.atk * eff.ratePerSec * critMult * addMult * multiMult;
  if (!Number.isFinite(dps) || dps < 0) return null;
  return Math.round(dps);
}

// A weapon's DPS line, as shown in the weapon card: a prominent "DPS"
// row with the computed value (thousand-separated via fmtNum). Shared by
// the weapon card and the Weapon Registry card so the two always match;
// returns '' when the DPS cannot be computed (a required stat is
// missing) — the card simply omits the line.
export function renderWeaponDps(w) {
  const dps = computeWeaponDps(w);
  if (dps == null) return '';
  return `<p class="dps"><span>DPS</span><b>${fmtNum(dps)}</b></p>`;
}

function renderWeapon(w, opts = {}) {
  const isT = !!w.isTranscendent;
  const rClass = rarityClass(w);
  let h = `<div class="weapon${isT ? ' transcendent' : ''}${rClass ? ' ' + rClass : ''}">
    <div class="w-head"><span class="w-name">${esc(w.name)}</span>
    <span class="chip">${esc(w.type || '')}</span>
    ${rarityChip(w)}
    <span class="muted small">Lv ${w.level ?? '—'}</span>
    <span class="muted small" style="margin-left:auto">${w.moduleCapacity ?? '—'} / ${w.moduleMaxCapacity ?? '—'} capacity</span></div>`;
  h += renderWeaponAbility(w);
  if (w.atkStats && w.atkStats.length) {
    h += `<p class="small" style="margin:8px 0 0">${w.atkStats.map((s) => `${esc(s.name)} ${fmtNum(s.value)}`).join(' · ')}</p>`;
  }
  h += renderWeaponDps(w);
  if (isT) {
    h += renderTranscendentStats(w);
  }
  h += renderWeaponMods(w.modules) || `<p class="muted small" style="margin:8px 0 0">No modules slotted.</p>`;
  h += renderWeaponCores(w.cores);
  h += `</div>`;
  return h;
}

// One equipped module as a row in a module list (Descendant Modules
// card or weapon Modules dropdown — shared so the two always match).
// A mod with something to show (flat effects and/or function text from
// the repository) is its own collapsible item, collapsed by default:
// the summary shows the name and level/socket, expanding reveals that
// mod's effects — one modifier per line, then its function text. A mod
// with nothing displayable (a Transcendent skill module, a conditional
// module with no repository text, or one not in the repository) is a
// plain row with no expandable content; nothing is invented for it.
// Ancestor modules never reach this (they have their own row above the
// list), and Trigger modules never reach it either (they have their own
// box). Returns the <li> HTML.
function renderModRow(m, isWeapon) {
  const meta = `${m.level != null ? 'Lv ' + m.level : ''}${m.socket ? ' · ' + esc(m.socket) : ''}`;
  const lines = moduleEffectLines(m, isWeapon);
  if (lines.length) {
    return `<li><details class="mod-item"><summary><span class="name">${esc(m.name)}</span><span class="meta">${meta}</span></summary><div class="mod-effects">${lines.map((l) => `<div>${esc(l)}</div>`).join('')}</div></details></li>`;
  }
  return `<li><span class="name">${esc(m.name)}</span><span class="meta">${meta}</span></li>`;
}

// A weapon's equipped modules as a collapsible dropdown (closed by
// default). Each module is its own collapsible item (see renderModRow);
// modules with no displayable effects show as a plain row. Shared by
// the weapon card and the Weapon Registry card so the two always match.
// Returns '' when the weapon has no modules recorded — the weapon card
// shows its "No modules slotted." line instead, and the registry card
// omits the section entirely.
export function renderWeaponMods(modules) {
  const list = Array.isArray(modules) ? modules : [];
  if (!list.length) return '';
  return `<details class="weapon-mods"><summary>Modules (${list.length})</summary><ul class="list">${list.map((m) => renderModRow(m, true)).join('')}</ul></details>`;
}

// A weapon's ability line, as shown in the weapon card: the ability name
// plus its description, colour-coded by trait for Transcendent weapons
// and plain for the rest. Shared by the weapon card and the Weapon
// Registry card so the two always match; returns '' when no ability is
// recorded.
export function renderWeaponAbility(w) {
  if (!w || !w.abilityName) return '';
  const desc = w.abilityDescription
    ? ' — ' + (w.isTranscendent ? colorAbilityDescription(w.name, w.abilityDescription) : esc(w.abilityDescription))
    : '';
  return `<p class="ability"><b>${esc(w.abilityName)}</b>${desc}</p>`;
}

// A weapon's equipped cores as a collapsible dropdown (closed by
// default). Returns '' when the weapon has no cores — Transcendent
// weapons have none, and neither do Rare weapons — so no empty section
// is ever shown. Each row shows the core's stat name, its formatted
// value (Multiply as a %, Add as a flat number, via fmtStatValue), and
// its core type and slot. Cores are shown in slot order.
export function renderWeaponCores(cores) {
  const list = (Array.isArray(cores) ? cores : []).filter(Boolean);
  if (!list.length) return '';
  const sorted = [...list].sort((a, b) => (Number(a.slotId) || 0) - (Number(b.slotId) || 0));
  return `<details class="weapon-cores"><summary>Cores (${sorted.length})</summary><ul class="list">${sorted.map((c) => {
    const tag = [c.coreType ? esc(c.coreType) : '', c.slotId != null ? `Slot ${esc(c.slotId)}` : ''].filter(Boolean).join(' · ');
    return `<li><span class="name">${esc(c.name)}</span>${tag ? ` <span class="faint">· ${tag}</span>` : ''}<span class="meta">${fmtStatValue(c.value, c.op)}</span></li>`;
  }).join('')}</ul></details>`;
}

// Transcendent Quality / Points / Split display. Returns '' when nothing
// is recorded — the section serves no purpose then (the API never provides
// these values, so in the live viewer they would always be blank), and a
// loadout whose Transcendent weapon has none entered shows nothing either.
export function renderTranscendentStats(w) {
  const hasQ = w.quality != null;
  const hasP = w.points != null;
  const split = Array.isArray(w.split) ? w.split.filter((v) => v != null) : [];
  if (!hasQ && !hasP && !split.length) return '';
  let h = `<div class="tp-grid">
    <div class="tp-cell"><b>${hasQ ? fmtNum(w.quality) : '—'}</b><span>Quality / 400</span></div>
    <div class="tp-cell"><b>${hasP ? fmtNum(w.points) : '—'}</b><span>Points / 150</span></div>
    <div class="tp-cell"><b>${split.length ? split.length : '—'}</b><span>Traits</span></div>
  </div>`;
  if (split.length) {
    const total = split.reduce((a, b) => a + Number(b || 0), 0);
    if (total > 0) {
      let acc = 0;
      h += `<div class="tp-bar">${split.map((v, i) => {
        const pct = (Number(v || 0) / total) * 100;
        acc += pct;
        return `<span style="width:${pct}%;background:${TRAIT_COLORS[i % TRAIT_COLORS.length]}"></span>`;
      }).join('')}</div>`;
      h += `<div class="tp-legend">${split.map((v, i) => `<span><span class="dot" style="background:${TRAIT_COLORS[i % TRAIT_COLORS.length]}"></span>Trait ${i + 1}: ${fmtNum(v)}</span>`).join('')}</div>`;
    }
  }
  return h;
}

// External components — dropdowns with nested bullets. Each piece is a
// collapsible dropdown (slot · set · level); expanding it shows its stats
// as nested sub-bullets. A "Set bonuses" section at the top lists each
// set's bonus once (also a dropdown), instead of the full bonus text
// repeated under every piece.
function renderExternalComponents(components) {
  if (!components || !components.length) {
    return `<p class="muted">No external components recorded.</p>`;
  }
  let h = '';
  // Set bonuses section — one dropdown per set, collapsed by default.
  const seenSets = new Map();
  for (const c of components) {
    const key = c.setName || '';
    if (key && !seenSets.has(key)) {
      const setOpts = (c.setOptions || []).filter((s) => s.effect);
      if (setOpts.length) seenSets.set(key, setOpts);
    }
  }
  if (seenSets.size) {
    h += `<h3 class="ext-subhead">Set bonuses</h3>`;
    for (const [setName, setOpts] of seenSets) {
      h += `<details class="ext-set-bonus"><summary>${esc(setName)}</summary><div class="ext-set-bonus-body">`;
      for (const s of setOpts) {
        h += `<p><b>${s.setCount}pc</b> — ${esc(s.effect)}</p>`;
      }
      h += `</div></details>`;
    }
  }
  // Pieces as dropdowns, stats as nested bullets inside.
  h += `<ul class="ext-list">`;
  for (const c of components) {
    const slotLabel = (c.slot || '').replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
    const head = c.setName
      ? `<b>${esc(slotLabel)}</b> <span class="muted">· ${esc(c.setName)} · Lv ${c.level ?? '—'}</span>`
      : `<b>${esc(c.name)}</b> <span class="muted">· Lv ${c.level ?? '—'}</span>`;
    const stats = [];
    for (const s of c.baseStats || []) {
      stats.push(`${esc(s.name)} ${fmtNum(s.value)} <span class="faint">(base)</span>`);
    }
    for (const s of c.cores || []) {
      stats.push(`${esc(s.name)} ${fmtStatValue(s.value, s.op)} <span class="faint">(core)</span>`);
    }
    for (const s of c.subOptions || []) {
      stats.push(`${esc(s.name)} ${fmtStatValue(s.value, s.op)} <span class="faint">(sub)</span>`);
    }
    h += `<li><details class="ext-piece"><summary>${head}</summary>`;
    if (stats.length) {
      h += `<ul class="ext-sub">${stats.map((s) => `<li>${s}</li>`).join('')}</ul>`;
    }
    h += `</details></li>`;
  }
  h += `</ul>`;
  return h;
}

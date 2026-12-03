// Views for Arche Oculus: Live, Loadouts, Loadout detail, Save Loadout form,
// Add Snapshot form. renderBuild() (ui.js) renders a build in both the Live
// view and the Loadout detail view.
import { esc, fmtTime, fmtDate, renderBuild, renderTranscendentStats, renderWeaponAbility, renderWeaponCores, renderWeaponMods, renderWeaponDps, transcendentTraitNames, rarityChip, rarityClass } from './ui.js';
import { THEMES } from './theme.js';
import { REGISTRY_SORTS, DEFAULT_REGISTRY_SORT } from './store.js';

// --- Tag setup (first launch) ----------------------------------------------
// The watched Nexon tag is blank by default. On first launch the app shows
// this prompt; once a tag is entered it is saved on-device and the live
// viewer watches that tag. No tag is pre-filled for anyone.
export function renderTagSetupView(state) {
  const err = state.error;
  let h = `<div class="card" style="max-width:480px;margin:24px auto">
    <div class="big" style="font-size:20px">Welcome to Arche Oculus</div>
    <p class="muted">Enter your Nexon tag and the live viewer will watch <b>your</b> current build. Nothing is shared — the tag, your snapshots and your loadouts stay on this phone.</p>
    ${err ? `<div class="error">${esc(err)}</div>` : ''}
    <form id="tag-setup-form">
      <div class="field"><label for="tag-setup-input">Nexon tag</label>
        <input type="text" id="tag-setup-input" name="playerTag" required maxlength="40" placeholder="Name#0000" autocomplete="off" autocapitalize="off" spellcheck="false" />
        <div class="hint">Your in-game name, a #, and your four-digit code — e.g. Name#0000.</div>
      </div>
      <button class="btn primary block" type="submit">Save tag &amp; load my build</button>
    </form>
  </div>`;
  return h;
}

// --- Settings (change the tag, pick a theme) --------------------------------
export function renderSettingsView(state) {
  const tag = state.tag || '';
  const err = state.error;
  const currentTheme = state.theme || 'yellow';
  const themeOptions = THEMES.map((t) => {
    const selected = t.id === currentTheme;
    return `<button type="button" class="theme-option${selected ? ' selected' : ''}" data-action="set-theme" data-theme="${esc(t.id)}" aria-pressed="${selected}">
      <span class="swatch" style="background:${esc(t.icon || t.accent)}"></span>${esc(t.name)}${selected ? '<span class="check">✓</span>' : ''}
    </button>`;
  }).join('');
  let h = `<div class="row" style="margin-bottom:12px">
    <h2 style="margin:0;font-size:18px">Settings</h2>
  </div>
  ${err ? `<div class="error">${esc(err)}</div>` : ''}
  <div class="card">
    <div class="big" style="font-size:16px">Theme</div>
    <p class="muted small">Pick a preset theme — all dark mode, only the highlights change. Applies immediately.</p>
    <div class="theme-grid">${themeOptions}</div>
  </div>
  <div class="card">
    <div class="big" style="font-size:16px">Watched Nexon tag</div>
    <p class="muted small">Currently watching: <b>${tag ? esc(tag) : '— none set —'}</b></p>
    <form id="settings-form">
      <div class="field"><label for="settings-tag">Nexon tag</label>
        <input type="text" id="settings-tag" name="playerTag" required maxlength="40" placeholder="Name#0000" value="${esc(tag)}" autocomplete="off" autocapitalize="off" spellcheck="false" />
        <div class="hint">Change this to watch a different player's build. Saving re-fetches the live build for the new tag.</div>
      </div>
      <button class="btn primary block" type="submit">Save tag</button>
    </form>
  </div>
  <p class="small faint">Your tag, snapshots and loadouts are stored on this phone only. A friend with the same APK enters their own tag here and sees their own build — nothing is shared between phones. Web updates arrive over the air automatically; a new APK is only needed for native changes.</p>`;
  return h;
}

// --- Live view -------------------------------------------------------------
export function renderLiveView(state) {
  const b = state.snapshot;
  const err = state.error;
  let h = `<div class="row" style="margin-bottom:12px">
    <h2 style="margin:0;font-size:18px">Live build</h2><span class="spacer"></span>
    <button class="btn primary" data-action="check-now" ${state.refreshing ? 'disabled' : ''}>${state.refreshing ? 'Checking…' : 'Check now'}</button>
  </div>`;
  if (err) h += `<div class="error">${esc(err)}</div>`;
  if (state.justRefreshed) h += `<div class="ok-note">Refreshed just now — showing the latest build.</div>`;
  if (!b) {
    h += `<div class="card empty"><div class="big">No snapshot yet</div><p>Tap Check now to pull your current build from TFD Hub.</p></div>`;
    return h;
  }
  h += renderBuild(b, { heroLabel: 'Currently equipped' });
  h += `<div class="row" style="margin:4px 0 12px">
    <button class="btn" data-action="open-save-loadout">Save as loadout</button>
    <button class="btn ghost" data-action="open-add-snapshot">Add a snapshot</button>
  </div>`;
  h += `<p class="small faint">Live data comes from TFD Hub (Nexon Open API). Saving a loadout only stores a copy on this phone — it never writes or equips anything in game.</p>`;
  return h;
}

// --- Loadouts list (grouped by Descendant) ---------------------------------
export function renderLoadoutsView(loadouts) {
  let h = `<div class="row" style="margin-bottom:12px">
    <h2 style="margin:0;font-size:18px">Loadouts</h2><span class="spacer"></span>
    <span class="muted small">${loadouts.length} saved</span>
  </div>`;
  if (!loadouts.length) {
    h += `<div class="card empty"><div class="big">No loadouts yet</div><p>Open the Live build and tap “Save as loadout” to keep a copy of a build you like.</p></div>`;
    return h;
  }
  const groups = {};
  for (const l of loadouts) {
    const key = l.build?.descendant?.name || 'Unknown Descendant';
    (groups[key] = groups[key] || []).push(l);
  }
  for (const [desc, list] of Object.entries(groups)) {
    h += `<div class="loadout-group"><h2>${esc(desc)}</h2>`;
    for (const l of list) {
      const wcount = (l.includedWeapons || []).length;
      h += `<button class="loadout-item" data-action="open-loadout" data-id="${esc(l.id)}">
        <span><span class="name">${esc(l.name)}</span><br><span class="meta">${fmtDate(l.savedAt)} · ${wcount} weapon${wcount === 1 ? '' : 's'} included</span></span>
        <span class="spacer"></span><span class="muted">›</span>
      </button>`;
    }
    h += `</div>`;
  }
  return h;
}

// --- Loadout detail (read-only) --------------------------------------------
export function renderLoadoutDetail(loadout) {
  let h = `<div class="row" style="margin-bottom:12px">
    <button class="btn ghost small" data-action="nav-loadouts">‹ Loadouts</button><span class="spacer"></span>
    <button class="btn danger small" data-action="delete-loadout" data-id="${esc(loadout.id)}">Delete</button>
  </div>
  <h2 style="margin:0 0 4px;font-size:20px">${esc(loadout.name)}</h2>
  <p class="muted small" style="margin:0 0 12px">Saved ${fmtTime(loadout.savedAt)} · Read-only — this is a saved copy, not your live build.</p>`;
  h += renderBuild(loadout.build, { heroLabel: 'Saved loadout' });
  return h;
}

// --- Weapon Registry (keeper list) ----------------------------------------
// Weapons the user registers as ones to keep no matter what, so they are
// never accidentally dismantled or sold. Per-device local data, like
// loadouts. Transcendent entries show their Quality / Points / Split with
// the same trait bar and legend as the weapon card.
//
// Sorting is a display-only preference: sortRegistry returns a NEW array
// and never mutates the stored registry. Every sort falls back to name
// (A–Z) on ties. Rarity order is Transcendent > Ultimate > Rare > Common.
// Quality and core count are descending with missing values (null / no
// cores — Transcendent and Rare weapons have none) counting as the
// lowest, so they land at the bottom. Default is 'registered' (newest
// first), which matches the order entries are added in.
const RARITY_RANK = { Transcendent: 0, Ultimate: 1, Rare: 2, Common: 3 };
function cmpStr(a, b) {
  return String(a ?? '').localeCompare(String(b ?? ''), undefined, { sensitivity: 'base' });
}
function byName(a, b) { return cmpStr(a.name, b.name); }

export function sortRegistry(list, sortId) {
  const arr = Array.isArray(list) ? [...list] : [];
  const by = (fn) => arr.sort((a, b) => fn(a, b) || byName(a, b));
  switch (sortId) {
    case 'type': return by((a, b) => cmpStr(a.type, b.type));
    case 'rarity': return by((a, b) => (RARITY_RANK[a.rarity] ?? 4) - (RARITY_RANK[b.rarity] ?? 4));
    case 'name': return arr.sort(byName);
    case 'level': return by((a, b) => (b.level ?? -1) - (a.level ?? -1));
    case 'quality': return by((a, b) => (b.quality ?? -1) - (a.quality ?? -1));
    case 'cores': return by((a, b) => ((b.cores || []).length) - ((a.cores || []).length));
    case 'registered':
    default: return by((a, b) => String(b.registeredAt || '').localeCompare(String(a.registeredAt || '')));
  }
}

export function renderWeaponRegistryView(registry, sortId) {
  const list = Array.isArray(registry) ? registry : [];
  const sort = REGISTRY_SORTS.some((s) => s.id === sortId) ? sortId : DEFAULT_REGISTRY_SORT;
  const sorted = sortRegistry(list, sort);
  const options = REGISTRY_SORTS.map((s) => `<option value="${esc(s.id)}"${s.id === sort ? ' selected' : ''}>${esc(s.label)}</option>`).join('');
  let h = `<div class="row" style="margin-bottom:12px">
    <h2 style="margin:0;font-size:18px">Weapon Registry</h2><span class="spacer"></span>
    <label class="sort-label" for="registry-sort">Sort</label>
    <select id="registry-sort" class="sort-select" data-sort-select>${options}</select>
    <button class="btn primary" data-action="open-register-weapon">Register a weapon</button>
  </div>
  <p class="muted small" style="margin:0 0 14px">Keepers — weapons you want to keep no matter what. Stored on this phone only.</p>`;
  if (!list.length) {
    h += `<div class="card empty"><div class="big">No weapons registered yet</div><p>Register one to keep it safe.</p></div>`;
    return h;
  }
  for (const e of sorted) {
    const isT = !!e.isTranscendent;
    const rClass = rarityClass(e);
    h += `<div class="card weapon${isT ? ' transcendent' : ''}${rClass ? ' ' + rClass : ''}">
      <div class="w-head"><span class="w-name">${esc(e.name)}</span>
      <span class="chip">${esc(e.type || '')}</span>
      ${rarityChip(e)}
      <span class="muted small">Lv ${e.level ?? '—'}</span>
      ${e.slotId != null ? `<span class="muted small">Slot ${esc(e.slotId)}</span>` : ''}
      <span class="muted small" style="margin-left:auto">Registered ${fmtDate(e.registeredAt)}</span></div>
      ${renderWeaponAbility(e)}
      ${renderWeaponDps(e)}
      ${isT ? renderTranscendentStats(e) : ''}
      ${renderWeaponMods(e.modules)}
      ${renderWeaponCores(e.cores)}
      <div class="row" style="margin-top:10px"><span class="spacer"></span>
        <button class="btn danger small" data-action="remove-registered-weapon" data-id="${esc(e.id)}">Remove</button>
      </div>
    </div>`;
  }
  return h;
}

// The Transcendent split entry: exactly three trait boxes, one per trait —
// a Transcendent weapon only ever has 3 traits, so there is no "+" button
// to add more. When the weapon's trait names are known (from
// transcendent-traits.json) each box is labelled with its trait name;
// otherwise the boxes fall back to plain "Trait 1/2/3" labels. Shared by
// the save-loadout and register-weapon forms.
function renderSplitRow(w) {
  const names = transcendentTraitNames(w.name);
  const boxes = [0, 1, 2].map((i) => {
    const label = names && names[i] ? names[i] : `Trait ${i + 1}`;
    return `<span class="split-box"><label for="split-${esc(w.slotId)}-${i}">${esc(label)}</label><input type="number" id="split-${esc(w.slotId)}-${i}" name="split-${esc(w.slotId)}-${i}" min="0" max="150" inputmode="numeric" aria-label="${esc(label)} points" /></span>`;
  });
  return `<div class="split-row" data-split="${esc(w.slotId)}">${boxes.join('<span class="sep">/</span>')}</div>`;
}

// --- Register a weapon (pick from the currently equipped weapons) ----------
// If the selected weapon is Transcendent, Quality / Points / Split inputs
// use the same pattern as the save-loadout form (quality 1–400, points
// 1–150, exactly three split trait boxes — one per trait, labelled with
// the trait names when known; split is added up for the total when no
// total is entered). Non-Transcendent weapons register directly with no
// extra inputs.
export function renderRegisterWeaponForm(snapshot, error) {
  let h = `<div class="row" style="margin-bottom:12px">
    <button class="btn ghost small" data-action="nav-weapon-registry">‹ Weapon Registry</button>
  </div>
  <h2 style="margin:0 0 4px;font-size:20px">Register a weapon</h2>
  <p class="muted small" style="margin:0 0 14px">Pick one of your currently equipped weapons to keep no matter what.</p>
  ${error ? `<div class="error">${esc(error)}</div>` : ''}`;
  const weapons = (snapshot && snapshot.weapons) || [];
  if (!weapons.length) {
    h += `<div class="card empty"><div class="big">No equipped weapons to register</div><p>Fetch your live build first, then come back here.</p></div>`;
    return h;
  }
  h += `<form id="register-weapon-form">`;
  for (const w of weapons) {
    const isT = !!w.isTranscendent;
    h += `<div class="check-row">
      <input type="radio" id="reg-${esc(w.slotId)}" name="weapon" value="${esc(w.slotId)}" required />
      <label for="reg-${esc(w.slotId)}" style="flex:1"><span class="name">${esc(w.name)}</span><br><span class="meta">${esc(w.type || '')} · Lv ${w.level ?? '—'}${isT ? ' · Transcendent' : ''}</span></label>
    </div>`;
    if (isT) {
      h += `<div class="tw-fields" data-tw="${esc(w.slotId)}" style="margin:-2px 0 10px 30px">
        <div class="tw-col">
          <div class="field"><label>Quality (out of 400)</label>
            <input type="number" name="quality-${esc(w.slotId)}" min="1" max="400" inputmode="numeric" placeholder="optional" /></div>
          <div class="field"><label>Total points (out of 150)</label>
            <input type="number" name="points-${esc(w.slotId)}" min="1" max="150" inputmode="numeric" placeholder="optional" /></div>
        </div>
        <div class="field"><label>Split (one box per trait)</label>
          ${renderSplitRow(w)}
          <div class="hint">If you enter a split but no total, the split is added up for the total.</div>
        </div>
      </div>`;
    }
  }
  h += `<button class="btn primary block" type="submit">Register weapon</button>
    <p class="small faint" style="margin-top:10px">Stored on this phone only. It never writes or equips anything in game.</p>
  </form>`;
  return h;
}

// --- Save Loadout form ------------------------------------------------------
// Each checkmarked Transcendent weapon gets Quality / Points / Split inputs.
// Split is three number boxes (one per trait, labelled with the trait names
// when known) with "/" shown between them (no slash key).
export function renderSaveLoadoutForm(build) {
  const weapons = build.weapons || [];
  let h = `<div class="row" style="margin-bottom:12px">
    <button class="btn ghost small" data-action="nav-live">‹ Live</button>
  </div>
  <h2 style="margin:0 0 4px;font-size:20px">Save as loadout</h2>
  <p class="muted small" style="margin:0 0 14px">${esc(build.descendant?.name || '')} · modules, reactor and external components come along automatically. Tick the weapons to include.</p>
  <form id="save-loadout-form">
    <div class="field"><label for="loadout-name">Loadout name</label>
      <input type="text" id="loadout-name" name="name" required maxlength="80" placeholder="e.g. Freyna Contagion" />
    </div>`;
  for (const w of weapons) {
    const isT = !!w.isTranscendent;
    h += `<div class="check-row">
      <input type="checkbox" id="w-${esc(w.slotId)}" name="weapon-${esc(w.slotId)}" value="1" ${isT ? 'checked' : 'checked'} data-weapon="${esc(w.slotId)}" />
      <label for="w-${esc(w.slotId)}" style="flex:1"><span class="name">${esc(w.name)}</span><br><span class="meta">${esc(w.type || '')} · Lv ${w.level ?? '—'}${isT ? ' · Transcendent' : ''}</span></label>
    </div>`;
    if (isT) {
      h += `<div class="tw-fields" data-tw="${esc(w.slotId)}" style="margin:-2px 0 10px 30px">
        <div class="tw-col">
          <div class="field"><label>Quality (out of 400)</label>
            <input type="number" name="quality-${esc(w.slotId)}" min="1" max="400" inputmode="numeric" placeholder="optional" /></div>
          <div class="field"><label>Total points (out of 150)</label>
            <input type="number" name="points-${esc(w.slotId)}" min="1" max="150" inputmode="numeric" placeholder="optional" /></div>
        </div>
        <div class="field"><label>Split (one box per trait)</label>
          ${renderSplitRow(w)}
          <div class="hint">If you enter a split but no total, the split is added up for the total.</div>
        </div>
      </div>`;
    }
  }
  h += `<button class="btn primary block" type="submit">Save loadout</button>
    <p class="small faint" style="margin-top:10px">Stored on this phone only. It never writes or equips anything in game.</p>
  </form>`;
  return h;
}

// --- Add Snapshot form (manual entry) ---------------------------------------
export function renderAddSnapshotForm() {
  return `<div class="row" style="margin-bottom:12px">
    <button class="btn ghost small" data-action="nav-live">‹ Live</button>
  </div>
  <h2 style="margin:0 0 4px;font-size:20px">Add a snapshot</h2>
  <p class="muted small" style="margin:0 0 14px">Type in a build by hand. It becomes the latest snapshot (replacing the live one until the next fetch). Fill in what you know; leave the rest blank.</p>
  <form id="add-snapshot-form">
    <div class="tw-col">
      <div class="field"><label>Descendant</label><input type="text" name="descName" required maxlength="60" placeholder="e.g. Ultimate Freyna" /></div>
      <div class="field"><label>Level</label><input type="number" name="descLevel" min="1" max="40" inputmode="numeric" value="40" /></div>
    </div>
    <div class="field"><label>Modules (one per line — name, optional level after a comma)</label>
      <textarea name="modules" placeholder="Contagion, 11&#10;Focus on Toxic, 11&#10;Tech Integration, 11"></textarea></div>
    <div class="field"><label>Transcendent module (optional)</label><input type="text" name="transcendent" maxlength="60" placeholder="e.g. Contagion" /></div>
    <div class="field"><label>Ancestor module (optional)</label><input type="text" name="ancestor" maxlength="60" placeholder="e.g. Dominator's Resolution" /></div>
    <div class="field"><label>Trigger module (optional)</label><input type="text" name="trigger" maxlength="60" placeholder="e.g. Power Beyond" /></div>
    <div class="field"><label>Trigger module category (optional)</label><input type="text" name="triggerCategory" maxlength="40" placeholder="e.g. Training" /></div>
    <div class="field"><label>Weapons (one per line — name, type, level)</label>
      <textarea name="weapons" placeholder="Nightmare Launcher, Launcher, 100&#10;Dogma 21, Beam Rifle, 100"></textarea>
      <div class="hint">For a Transcendent weapon, add Quality, Points and Split after the level, e.g. “Sparky, Handgun, 100, 150, 100, 24/75/1”. Split uses slashes.</div></div>
    <div class="field"><label>Reactor (optional)</label><input type="text" name="reactor" maxlength="80" placeholder="e.g. Toxic Mechanics Reactor" /></div>
    <div class="field"><label>External components (one per line — set name + slot)</label>
      <textarea name="externals" placeholder="Moving Fortress Auxiliary Power&#10;Polar Night Sensor"></textarea></div>
    <div class="tw-col">
      <div class="field"><label>Arche Tuning points used (out of 40)</label><input type="number" name="archeCount" min="0" max="40" inputmode="numeric" placeholder="e.g. 39" /></div>
      <div class="field"><label>Mutant Cell (optional)</label><input type="text" name="mutantCell" maxlength="60" placeholder="e.g. Arche Concentration" /></div>
    </div>
    <div class="field"><label>Arche Tuning node ids (optional, one per line — nodeId, e.g. 101510051)</label>
      <textarea name="archeNodes" placeholder="101510051&#10;101520051"></textarea>
      <div class="hint">If you list node ids, the “Total applied effects” are computed from the node data. Otherwise only the point count is shown.</div></div>
    <button class="btn primary block" type="submit">Save snapshot</button>
  </form>`;
}

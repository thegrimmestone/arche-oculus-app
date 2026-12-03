// Arche Oculus — entry point.
// Refresh on open: the live build is fetched when the app opens, and again
// whenever "Check now" is tapped. There are no background checks. Only the
// most recent snapshot is kept; each fetch replaces it entirely.
import './style.css';
import { store } from './store.js';
import { applyTheme } from './theme.js';
import { fetchLiveProfile, normalizeProfile } from './api.js';
import { computeTotals } from './arche.js';
import { checkForOtaUpdate, signalAppReady } from './ota.js';
import { renderLiveView, renderLoadoutsView, renderLoadoutDetail, renderSaveLoadoutForm, renderAddSnapshotForm, renderTagSetupView, renderSettingsView, renderWeaponRegistryView, renderRegisterWeaponForm } from './views.js';

const app = document.getElementById('app');

const state = {
  view: 'live', // live | loadouts | loadout-detail | save-loadout | add-snapshot | tag-setup | settings | weapon-registry | register-weapon
  snapshot: null,
  loadouts: [],
  registry: [],
  registrySort: 'registered',
  openLoadoutId: null,
  refreshing: false,
  error: '',
  justRefreshed: false,
  tag: '',
  otaNote: '',
  theme: 'yellow',
  drawerOpen: false, // left navigation drawer (popout) open or closed
};

// A Nexon tag looks like Name#0000 — a name, a '#', and a 4-digit code.
export function isValidTag(tag) {
  return /^[^#\s][^#]*#\d{4}$/.test(String(tag || '').trim());
}

function currentTag() {
  return (store.getSettings().playerTag || '').trim();
}

function attachTotals(snapshot) {
  if (!snapshot) return snapshot;
  const at = snapshot.archeTuning || {};
  if (at.totals == null && at.activeNodeKeys && at.activeNodeKeys.length) {
    const res = computeTotals(at.activeNodeKeys);
    snapshot.archeTuning = { ...at, totals: res, unmatchedNodeCount: res.unmatchedNodeCount };
  } else if (at.totals == null) {
    snapshot.archeTuning = { ...at, totals: { totals: [], unmatchedNodeCount: 0, resolvedCount: 0 }, unmatchedNodeCount: 0 };
  }
  return snapshot;
}

// The current view's display name, shown in the top bar.
function viewName(view) {
  if (view === 'live' || view === 'save-loadout' || view === 'add-snapshot') return 'Live Viewer';
  if (view === 'loadouts' || view === 'loadout-detail') return 'Loadouts';
  if (view === 'weapon-registry' || view === 'register-weapon') return 'Weapon Registry';
  if (view === 'settings') return 'Settings';
  if (view === 'tag-setup') return 'Setup';
  return '';
}

function render() {
  let inner = '';
  const loadoutCount = state.loadouts.length;
  const registryCount = state.registry.length;
  if (state.view === 'tag-setup') inner = renderTagSetupView(state);
  else if (state.view === 'settings') inner = renderSettingsView(state);
  else if (state.view === 'live') inner = renderLiveView(state);
  else if (state.view === 'loadouts') inner = renderLoadoutsView(state.loadouts);
  else if (state.view === 'weapon-registry') inner = renderWeaponRegistryView(state.registry, state.registrySort);
  else if (state.view === 'register-weapon') inner = renderRegisterWeaponForm(state.snapshot, state.error);
  else if (state.view === 'loadout-detail') {
    const l = state.loadouts.find((x) => x.id === state.openLoadoutId);
    inner = l ? renderLoadoutDetail(l) : renderLoadoutsView(state.loadouts);
  } else if (state.view === 'save-loadout') {
    inner = state.snapshot ? renderSaveLoadoutForm(state.snapshot) : renderLiveView(state);
  } else if (state.view === 'add-snapshot') {
    inner = renderAddSnapshotForm();
  }

  const liveActive = state.view === 'live' || state.view === 'save-loadout' || state.view === 'add-snapshot';
  const loadoutsActive = state.view === 'loadouts' || state.view === 'loadout-detail';
  const registryActive = state.view === 'weapon-registry' || state.view === 'register-weapon';
  const settingsActive = state.view === 'settings';
  app.innerHTML = `
    <header class="topbar">
      <button class="menu-btn" data-action="toggle-drawer" aria-label="Open menu">☰</button>
      <h1>Arche <span>Oculus</span></h1>
      <span class="spacer"></span>
      <span class="view-name">${viewName(state.view)}</span>
      <span class="fetched">${state.snapshot ? 'Updated ' + (state.snapshot.fetchedAt ? new Date(state.snapshot.fetchedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '') : ''}</span>
    </header>
    <div class="drawer-scrim ${state.drawerOpen ? 'open' : ''}" data-action="close-drawer"></div>
    <nav class="drawer ${state.drawerOpen ? 'open' : ''}" aria-label="Menu">
      <div class="drawer-head">
        <span>Menu</span>
        <button class="drawer-close" data-action="close-drawer" aria-label="Close menu">×</button>
      </div>
      <button class="nav-item ${liveActive ? 'active' : ''}" data-action="nav-live">Live Viewer</button>
      <button class="nav-item ${loadoutsActive ? 'active' : ''}" data-action="nav-loadouts">Loadouts <span class="count">${loadoutCount}</span></button>
      <button class="nav-item ${registryActive ? 'active' : ''}" data-action="nav-weapon-registry">Weapon Registry <span class="count">${registryCount}</span></button>
      ${state.otaNote ? `<div class="drawer-note">${state.otaNote}</div>` : ''}
      <div class="drawer-spacer"></div>
      <div class="drawer-settings">
        <button class="nav-item ${settingsActive ? 'active' : ''}" data-action="nav-settings">Settings</button>
      </div>
    </nav>
    <div class="layout">
      <main class="content">${inner}</main>
    </div>`;
}

// --- Refresh (live fetch) ----------------------------------------------------
// No tag yet: do not fetch — show the tag prompt instead.
async function refresh(manual) {
  const tag = currentTag();
  if (!tag) {
    state.view = 'tag-setup';
    state.error = '';
    render();
    return;
  }
  if (state.refreshing) return;
  state.refreshing = true;
  state.error = '';
  state.justRefreshed = false;
  render();
  const res = await fetchLiveProfile(tag);
  state.refreshing = false;
  if (!res.ok) {
    state.error = res.error || 'The live lookup failed.';
    render();
    return;
  }
  try {
    const snap = attachTotals(normalizeProfile(res.data, { source: 'live' }));
    store.setSnapshot(snap);
    state.snapshot = snap;
    state.justRefreshed = true;
    state.error = '';
  } catch (e) {
    state.error = 'The live lookup returned data the app could not read.';
  }
  render();
}

// --- Save Loadout ------------------------------------------------------------
function collectSaveLoadout(form, build) {
  const fd = new FormData(form);
  const name = String(fd.get('name') || '').trim();
  if (!name) return { error: 'Give the loadout a name.' };
  // Deep-copy the build so edits here never touch the live snapshot.
  const copy = JSON.parse(JSON.stringify(build));
  const included = [];
  for (const w of copy.weapons) {
    const checked = fd.get(`weapon-${w.slotId}`) === '1';
    if (!checked) continue;
    included.push(w.slotId);
    if (w.isTranscendent) {
      const q = fd.get(`quality-${w.slotId}`);
      const p = fd.get(`points-${w.slotId}`);
      const quality = q === '' || q == null ? null : Math.max(1, Math.min(400, parseInt(q, 10) || 0)) || null;
      let points = p === '' || p == null ? null : Math.max(1, Math.min(150, parseInt(p, 10) || 0)) || null;
      // Split: collect the numbered boxes in order, drop blanks.
      const split = [];
      for (let i = 0; i < 8; i++) {
        const v = fd.get(`split-${w.slotId}-${i}`);
        if (v === '' || v == null) break;
        const n = parseInt(v, 10);
        if (!Number.isNaN(n)) split.push(Math.max(0, Math.min(400, n)));
      }
      if (split.length && points == null) {
        // Split entered without a total: add the split up.
        points = split.reduce((a, b) => a + b, 0) || null;
        if (points != null && points > 150) points = 150;
      }
      w.quality = quality;
      w.points = points;
      w.split = split.length ? split : null;
    }
  }
  if (!included.length) return { error: 'Tick at least one weapon to include.' };
  // Keep only the included weapons on the saved copy.
  copy.weapons = copy.weapons.filter((w) => included.includes(w.slotId));
  const loadout = {
    id: `lo_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`,
    name,
    savedAt: new Date().toISOString(),
    includedWeapons: included,
    build: copy,
  };
  return { loadout };
}

// --- Register Weapon (Weapon Registry) --------------------------------------
// Pick one equipped weapon to keep no matter what. Transcendent weapons
// get the same Quality / Points / Split parsing as the save-loadout form
// (quality 1–400, points 1–150, split summed into points when no total
// is entered); non-Transcendent weapons register with no extra inputs.
function collectRegisterWeapon(form, snapshot) {
  const fd = new FormData(form);
  const slotId = String(fd.get('weapon') || '').trim();
  if (!slotId) return { error: 'Pick a weapon to register.' };
  const weapons = (snapshot && snapshot.weapons) || [];
  const w = weapons.find((x) => String(x.slotId) === slotId);
  if (!w) return { error: 'That weapon is no longer equipped.' };
  let quality = null;
  let points = null;
  let split = null;
  if (w.isTranscendent) {
    const q = fd.get(`quality-${slotId}`);
    const p = fd.get(`points-${slotId}`);
    quality = q === '' || q == null ? null : Math.max(1, Math.min(400, parseInt(q, 10) || 0)) || null;
    points = p === '' || p == null ? null : Math.max(1, Math.min(150, parseInt(p, 10) || 0)) || null;
    const s = [];
    for (let i = 0; i < 8; i++) {
      const v = fd.get(`split-${slotId}-${i}`);
      if (v === '' || v == null) break;
      const n = parseInt(v, 10);
      if (!Number.isNaN(n)) s.push(Math.max(0, Math.min(400, n)));
    }
    if (s.length && points == null) {
      points = s.reduce((a, b) => a + b, 0) || null;
      if (points != null && points > 150) points = 150;
    }
    split = s.length ? s : null;
  }
  const entry = {
    id: `rg_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`,
    name: w.name,
    type: w.type || '',
    level: w.level ?? null,
    rarity: w.rarity || null,
    isTranscendent: !!w.isTranscendent,
    slotId: w.slotId,
    registeredAt: new Date().toISOString(),
    quality,
    points,
    split,
    // The weapon's ability name/description (shown in the registry card
    // exactly as in the live view) and its equipped cores. Both are
    // copied from the snapshot weapon as recorded; a weapon with none
    // stores null / [] and the registry card simply omits those sections
    // (older entries registered before this change have neither field).
    abilityName: w.abilityName || null,
    abilityDescription: w.abilityDescription || null,
    cores: Array.isArray(w.cores) ? w.cores.map((c) => ({ ...c })) : [],
    // The weapon's equipped modules as recorded at registration, plus
    // the build slot it was in (slotId, stored above). This is a
    // snapshot, not a live link — swapping the weapon later does not
    // change the entry. A weapon with no modules stores [] and the
    // registry card omits the mods dropdown (entries registered before
    // this field existed simply lack it).
    modules: Array.isArray(w.modules) ? w.modules.map((m) => ({ ...m })) : [],
    // The weapon's ATK and base stats (Firearm ATK, Fire Rate, Crit
    // Rate / Crit Damage, ...) so the registry card can compute the
    // same DPS the live card shows. Copied from the snapshot weapon; a
    // weapon with none stores [] and the registry card omits the DPS
    // line (older entries registered before this change simply lack
    // the fields). additionalStats is copied too — the effective DPS
    // needs it (Crit Rate/Damage, Additional Attack Chance).
    atkStats: Array.isArray(w.atkStats) ? w.atkStats.map((s) => ({ ...s })) : [],
    baseStats: Array.isArray(w.baseStats) ? w.baseStats.map((s) => ({ ...s })) : [],
    additionalStats: Array.isArray(w.additionalStats) ? w.additionalStats.map((s) => ({ ...s })) : [],
  };
  return { entry };
}

// --- Add Snapshot (manual entry) ----------------------------------------------
function parseLines(text) {
  return String(text || '').split('\n').map((s) => s.trim()).filter(Boolean);
}

function collectAddSnapshot(form) {
  const fd = new FormData(form);
  const descName = String(fd.get('descName') || '').trim();
  if (!descName) return { error: 'Enter a Descendant name.' };
  const modules = parseLines(fd.get('modules')).map((line) => {
    const [name, lv] = line.split(',').map((s) => s.trim());
    return { slotId: 'Main', name, level: lv ? parseInt(lv, 10) || null : null, socket: null, type: null, tier: null, rarity: null };
  });
  const trans = String(fd.get('transcendent') || '').trim();
  const ancestor = String(fd.get('ancestor') || '').trim();
  const trigger = String(fd.get('trigger') || '').trim();
  const triggerCat = String(fd.get('triggerCategory') || '').trim();
  if (trans) modules.unshift({ slotId: 'Skill 1', name: trans, level: null, socket: null, type: null, tier: 'Tier4', rarity: 'Transcendent' });
  if (ancestor) modules.push({ slotId: 'Main', name: ancestor, level: null, socket: null, type: null, tier: 'Tier4', rarity: 'Transcendent' });

  const weapons = parseLines(fd.get('weapons')).map((line, i) => {
    const parts = line.split(',').map((s) => s.trim());
    const [name, type, lv, q, p, splitStr] = parts;
    const isT = false; // manual weapons are only Transcendent if Quality/Points/Split given
    let split = null;
    let points = p ? parseInt(p, 10) || null : null;
    if (splitStr) {
      split = splitStr.split('/').map((s) => parseInt(s.trim(), 10)).filter((n) => !Number.isNaN(n));
      if (split.length && points == null) points = split.reduce((a, b) => a + b, 0);
    }
    const hasTW = q != null || p != null || split != null;
    return {
      slotId: String(i + 1), name: name || 'Weapon', type: type || '', level: lv ? parseInt(lv, 10) || null : null,
      rarity: hasTW ? 'Transcendent' : 'Ultimate', isTranscendent: hasTW,
      abilityName: null, abilityDescription: null,
      moduleCapacity: null, moduleMaxCapacity: null,
      atkStats: [], baseStats: [], modules: [],
      quality: q ? parseInt(q, 10) || null : null, points, split,
    };
  });

  const archeCountRaw = fd.get('archeCount');
  const archeCount = archeCountRaw === '' || archeCountRaw == null ? 0 : parseInt(archeCountRaw, 10) || 0;
  const nodeIds = parseLines(fd.get('archeNodes'));
  const activeNodeKeys = nodeIds.map((id) => `${id}:0:0`);

  const snap = {
    kind: 'snapshot',
    source: 'manual',
    fetchedAt: new Date().toISOString(),
    userName: currentTag() || null,
    platformType: null,
    masteryRankLevel: null,
    masteryRankExp: null,
    descendant: {
      name: descName,
      level: fd.get('descLevel') ? parseInt(fd.get('descLevel'), 10) || null : null,
      moduleCapacity: null, moduleMaxCapacity: null,
      baseStats: [],
      modules,
      triggerModule: trigger ? { name: trigger, category: triggerCat || null } : null,
      transcendentModule: trans ? { name: trans, level: null } : null,
      ancestorModule: ancestor ? { name: ancestor, level: null } : null,
    },
    weapons,
    reactor: String(fd.get('reactor') || '').trim()
      ? { name: String(fd.get('reactor')).trim(), level: null, skillPower: null, coefficients: [], options: [] }
      : null,
    externalComponents: parseLines(fd.get('externals')).map((line) => ({
      slot: '', name: line, level: null, baseStats: [], subOptions: [], cores: [], setName: null, setOptions: [],
    })),
    archeTuning: {
      boardId: null,
      activeNodeKeys,
      activeNodeCount: archeCount,
      mutantCell: String(fd.get('mutantCell') || '').trim() || null,
      totals: null,
      unmatchedNodeCount: 0,
    },
    notes: '',
  };
  return { snapshot: attachTotals(snap) };
}

// --- Events -------------------------------------------------------------------
app.addEventListener('click', (e) => {
  const t = e.target.closest('[data-action]');
  if (!t) return;
  const action = t.dataset.action;

  if (action === 'toggle-drawer') { state.drawerOpen = !state.drawerOpen; render(); }
  else if (action === 'close-drawer') { state.drawerOpen = false; render(); }
  else if (action === 'nav-live') { state.view = 'live'; state.error = ''; state.drawerOpen = false; render(); }
  else if (action === 'nav-loadouts') { state.view = 'loadouts'; state.drawerOpen = false; render(); }
  else if (action === 'nav-weapon-registry') { state.view = 'weapon-registry'; state.error = ''; state.drawerOpen = false; render(); }
  else if (action === 'open-register-weapon') { state.view = 'register-weapon'; state.error = ''; render(); }
  else if (action === 'remove-registered-weapon') {
    if (window.confirm('Remove this weapon from the registry?')) {
      store.removeRegisteredWeapon(t.dataset.id);
      state.registry = store.getRegistry();
      state.view = 'weapon-registry';
      render();
    }
  }
  else if (action === 'nav-settings') { state.view = 'settings'; state.error = ''; state.drawerOpen = false; render(); }
  else if (action === 'set-theme') {
    // Apply immediately (no save button) and persist. Re-render so the
    // picker shows the new selection.
    const theme = applyTheme(t.dataset.theme);
    store.setTheme(theme.id);
    state.theme = theme.id;
    render();
  }
  else if (action === 'check-now') { refresh(true); }
  else if (action === 'open-save-loadout') { state.view = 'save-loadout'; render(); }
  else if (action === 'open-add-snapshot') { state.view = 'add-snapshot'; render(); }
  else if (action === 'open-loadout') { state.openLoadoutId = t.dataset.id; state.view = 'loadout-detail'; render(); }
  else if (action === 'delete-loadout') {
    if (window.confirm('Delete this loadout?')) {
      store.deleteLoadout(t.dataset.id);
      state.loadouts = store.getLoadouts();
      state.view = 'loadouts';
      render();
    }
  }
});

// The registry sort <select>: persist the choice and re-render the list
// in the new order. (A plain 'change' listener — the select has no
// data-action, so the click handler above ignores it.)
app.addEventListener('change', (e) => {
  const sel = e.target.closest('[data-sort-select]');
  if (!sel) return;
  store.setRegistrySort(sel.value);
  state.registrySort = store.getRegistrySort();
  render();
});

app.addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.target;
  if (form.id === 'tag-setup-form' || form.id === 'settings-form') {
    const tag = String(new FormData(form).get('playerTag') || '').trim();
    if (!isValidTag(tag)) {
      state.error = 'Enter a Nexon tag like Name#0000 — a name, a #, and four digits.';
      state.view = form.id === 'tag-setup-form' ? 'tag-setup' : 'settings';
      render();
      return;
    }
    const changed = tag !== state.tag;
    store.setSettings({ playerTag: tag });
    state.tag = tag;
    state.error = '';
    state.view = 'live';
    render();
    // A new (or first) tag: fetch that tag's live build right away.
    if (changed) refresh(true);
    return;
  }
  if (form.id === 'save-loadout-form') {
    const res = collectSaveLoadout(form, state.snapshot);
    if (res.error) {
      state.error = res.error;
      state.view = 'save-loadout';
      render();
      const el = document.querySelector('.error');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    store.addLoadout(res.loadout);
    state.loadouts = store.getLoadouts();
    state.openLoadoutId = res.loadout.id;
    state.view = 'loadout-detail';
    render();
  } else if (form.id === 'register-weapon-form') {
    const res = collectRegisterWeapon(form, state.snapshot);
    if (res.error) {
      state.error = res.error;
      state.view = 'register-weapon';
      render();
      return;
    }
    const added = store.addRegisteredWeapon(res.entry);
    if (!added.ok) {
      state.error = added.error;
      state.view = 'register-weapon';
      render();
      return;
    }
    state.registry = store.getRegistry();
    state.error = '';
    state.view = 'weapon-registry';
    render();
  } else if (form.id === 'add-snapshot-form') {
    const res = collectAddSnapshot(form);
    if (res.error) {
      state.error = res.error;
      state.view = 'add-snapshot';
      render();
      return;
    }
    store.setSnapshot(res.snapshot);
    state.snapshot = res.snapshot;
    state.view = 'live';
    state.error = '';
    state.justRefreshed = false;
    render();
  }
});

// --- Boot ---------------------------------------------------------------------
async function boot() {
  // Apply the stored theme BEFORE the first render, so there is no flash
  // of the default theme. Default (nothing stored) is Yellow — the
  // original gold look.
  state.theme = applyTheme(store.getTheme()).id;
  state.loadouts = store.getLoadouts();
  state.registry = store.getRegistry();
  state.registrySort = store.getRegistrySort();
  state.tag = currentTag();
  const snap = store.getSnapshot();
  state.snapshot = snap ? attachTotals(snap) : null;
  // First launch with no tag: show the prompt to enter a Nexon tag.
  // No build is pre-filled — not even a seed — so a friend who installs
  // the APK never sees someone else's build before entering their own tag.
  state.view = state.tag ? 'live' : 'tag-setup';
  render();
  // Tell the Live Update plugin the app started cleanly (prevents rollback).
  signalAppReady();
  // OTA: check for a newer web bundle on launch and apply it if there is
  // one. Silent when offline or when no update is published.
  try {
    const ota = await checkForOtaUpdate();
    if (ota && ota.status === 'updated') {
      state.otaNote = `Updated to web ${ota.bundleId}`;
    }
  } catch (e) {
    // OTA is best-effort; a failed check never blocks the live viewer.
  }
  // Refresh on open: replace the stored snapshot with the live build.
  // (No-op when no tag is set — the tag prompt stays up instead.)
  refresh(false);
}

boot();

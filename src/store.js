// Persistence for Arche Oculus.
// Everything lives in the app's private internal storage (localStorage, which
// Capacitor backs with the WebView's private data directory). No external
// storage is used. Only ONE snapshot is kept: each new fetch or manual save
// replaces the previous snapshot entirely (no snapshot history).
// Saved loadouts are user-saved copies and are kept as the user saves them.
import { getThemeById, DEFAULT_THEME_ID } from './theme.js';

const KEYS = {
  snapshot: 'arche-oculus:latest-snapshot',
  loadouts: 'arche-oculus:loadouts',
  registry: 'arche-oculus:weapon-registry',
  registrySort: 'arche-oculus:registry-sort',
  settings: 'arche-oculus:settings',
  theme: 'arche-oculus:theme',
};

// --- Weapon Registry sort order (view preference, not entry data) --------
// The registry list is only ever reordered for display — sorting never
// touches the stored array. Default is 'registered' (newest first), which
// matches the order entries are added in (addRegisteredWeapon unshifts).
export const REGISTRY_SORTS = [
  { id: 'registered', label: 'Date registered' },
  { id: 'type', label: 'Weapon type' },
  { id: 'rarity', label: 'Rarity' },
  { id: 'name', label: 'Name' },
  { id: 'level', label: 'Level' },
  { id: 'quality', label: 'Quality' },
  { id: 'cores', label: 'Core count' },
];
export const DEFAULT_REGISTRY_SORT = 'registered';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}

export const store = {
  // --- Latest snapshot (single, replaced on every fetch/manual save) ---
  getSnapshot() {
    return readJson(KEYS.snapshot, null);
  },
  setSnapshot(snapshot) {
    return writeJson(KEYS.snapshot, snapshot);
  },
  clearSnapshot() {
    try {
      localStorage.removeItem(KEYS.snapshot);
    } catch (e) {}
  },

  // --- Loadouts (user-saved copies, kept) ---
  getLoadouts() {
    const list = readJson(KEYS.loadouts, []);
    return Array.isArray(list) ? list : [];
  },
  setLoadouts(list) {
    return writeJson(KEYS.loadouts, list);
  },
  addLoadout(loadout) {
    const list = this.getLoadouts();
    list.unshift(loadout);
    return this.setLoadouts(list);
  },
  deleteLoadout(id) {
    const list = this.getLoadouts().filter((l) => l.id !== id);
    return this.setLoadouts(list);
  },

  // --- Weapon Registry (user-registered keepers, kept) ---
  // A weapon the user registers as one to keep no matter what, so it is
  // never accidentally dismantled or sold. Entry shape:
  // { id, name, type, level, rarity, isTranscendent, slotId, registeredAt,
  //   quality, points, split, abilityName, abilityDescription, cores, modules } —
  // quality/points/split are only set for Transcendent weapons (entered
  // at registration), null otherwise. abilityName/abilityDescription are
  // the weapon's ability as shown in the live view (null when the weapon
  // has none); cores is the equipped-cores array (empty when the weapon
  // has none — Transcendent and Rare weapons have no cores); modules is
  // the equipped-modules array as recorded at registration (a snapshot —
  // later swaps don't change it; empty when the weapon had none).
  // slotId is the build slot (1/2/3) the weapon was in when registered.
  // Entries registered before those fields existed simply lack them, and
  // the registry card omits those sections for them. atkStats /
  // baseStats are the weapon's ATK and base stats as recorded at
  // registration, so the registry card can compute the same DPS the
  // live card shows (empty when the weapon had none).
  // Duplicate rule: a non-Transcendent weapon is a duplicate when the same
  // name is already registered; a Transcendent weapon is a duplicate only
  // when the same name AND the same quality are already registered (a
  // different-quality copy is a different keeper).
  getRegistry() {
    const list = readJson(KEYS.registry, []);
    return Array.isArray(list) ? list : [];
  },
  setRegistry(list) {
    return writeJson(KEYS.registry, list);
  },
  addRegisteredWeapon(entry) {
    const list = this.getRegistry();
    const dup = list.find((e) => {
      if (e.name !== entry.name) return false;
      if (entry.isTranscendent) return e.isTranscendent && e.quality === entry.quality;
      return !e.isTranscendent;
    });
    if (dup) {
      return { ok: false, error: entry.isTranscendent
        ? `${entry.name} (Quality ${entry.quality ?? '—'}) is already registered.`
        : `${entry.name} is already registered.` };
    }
    list.unshift(entry);
    this.setRegistry(list);
    return { ok: true };
  },
  removeRegisteredWeapon(id) {
    const list = this.getRegistry().filter((e) => e.id !== id);
    return this.setRegistry(list);
  },

  // --- Weapon Registry sort (display order only) ---
  // Stored under its own key, like the theme. An unknown or missing
  // value falls back to the default (newest first).
  getRegistrySort() {
    try {
      const raw = localStorage.getItem(KEYS.registrySort);
      if (!raw) return DEFAULT_REGISTRY_SORT;
      const id = JSON.parse(raw);
      return REGISTRY_SORTS.some((s) => s.id === id) ? id : DEFAULT_REGISTRY_SORT;
    } catch (e) {
      return DEFAULT_REGISTRY_SORT;
    }
  },
  setRegistrySort(id) {
    const valid = REGISTRY_SORTS.some((s) => s.id === id) ? id : DEFAULT_REGISTRY_SORT;
    return writeJson(KEYS.registrySort, valid);
  },

  // --- Theme ---
  // The selected preset theme id (e.g. 'yellow'). Stored under its own key
  // so saving the tag (setSettings) can never clobber it. Unknown or missing
  // values fall back to the default Yellow theme — the original gold look.
  getTheme() {
    try {
      const raw = localStorage.getItem(KEYS.theme);
      if (!raw) return DEFAULT_THEME_ID;
      return getThemeById(JSON.parse(raw)).id;
    } catch (e) {
      return DEFAULT_THEME_ID;
    }
  },
  setTheme(id) {
    return writeJson(KEYS.theme, getThemeById(id).id);
  },

  // --- Settings ---
  // The watched Nexon tag is BLANK by default. On first launch the app
  // shows a prompt to enter a tag (Name#0000); once entered it is saved
  // on-device and the live viewer watches that tag. No tag is pre-filled
  // for anyone — Matt enters Baelzebul#9370 himself, a friend enters
  // their own. The tag, snapshots and loadouts are per-device local data.
  getSettings() {
    return readJson(KEYS.settings, { playerTag: '' });
  },
  setSettings(settings) {
    return writeJson(KEYS.settings, settings);
  },
};

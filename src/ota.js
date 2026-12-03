// Over-the-air (OTA) updates for Arche Oculus.
// The web content (HTML / CSS / JS) is updated from a bundle hosted on
// GitHub Pages. On launch the app fetches a small manifest; if a newer
// bundle is available it downloads it (the plugin verifies the SHA-256
// checksum), sets it as the next bundle, and reloads so the new content
// takes effect. A friend's copy of the same APK gets the same updates
// automatically — the update check is built into the app and is not tied
// to any account or Nexon tag.
//
// LIMIT: only web-content changes come over the air. Native-shell changes
// (a new Capacitor plugin, a permission change, a version bump) still
// require a new APK. Web updates are also restricted to native versions
// the bundle supports (see `minAppVersion` in the manifest).
import { CapacitorHttp } from '@capacitor/core';
import { LiveUpdate } from '@capawesome/capacitor-live-update';

// GitHub Pages URL for the update manifest.
// The updates repo is `arche-oculus-updates`, served from GitHub Pages.
// If the repo lives under a different GitHub account, update the username
// here (and rebuild + republish the APK).
export const OTA_MANIFEST_URL =
  'https://thegrimmestone.github.io/arche-oculus-updates/latest.json';

// Version of the web content baked into the APK (the built-in bundle).
// The first OTA bundle published should be a higher version than this.
export const BUILT_IN_WEB_VERSION = '1.0.0';

// Compare dotted numeric versions ("1.0.1" > "1.0.0"). Returns <0, 0, >0.
export function compareVersions(a, b) {
  const pa = String(a || '0').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d;
  }
  return 0;
}

async function fetchManifest() {
  // Native HTTP first (bypasses CORS); plain fetch as a fallback.
  try {
    const res = await CapacitorHttp.get({
      url: OTA_MANIFEST_URL,
      headers: { Accept: 'application/json' },
      connectTimeout: 10000,
      readTimeout: 15000,
    });
    if (res && res.status >= 200 && res.status < 300 && res.data) {
      return typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
    }
  } catch (e) {
    // fall through
  }
  try {
    const res = await fetch(OTA_MANIFEST_URL, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    return null;
  }
}

// Check for an OTA update on launch. Returns a status object:
//   { status: 'up-to-date' } | { status: 'updated', bundleId }
//   { status: 'no-manifest' } | { status: 'error', error }
// If an update is applied, the app reloads onto the new bundle, so the
// caller should not assume this function returns in that case.
export async function checkForOtaUpdate() {
  let currentBundleId = null;
  try {
    const cur = await LiveUpdate.getCurrentBundle();
    currentBundleId = cur && cur.bundleId ? cur.bundleId : null;
  } catch (e) {
    currentBundleId = null;
  }
  const currentVersion = currentBundleId || BUILT_IN_WEB_VERSION;

  const manifest = await fetchManifest();
  if (!manifest || !manifest.bundleId || !manifest.url || !manifest.checksum) {
    return { status: 'no-manifest' };
  }
  // Only apply bundles meant for this native app version.
  if (manifest.minAppVersion && compareVersions(manifest.minAppVersion, '1.0') > 0) {
    return { status: 'up-to-date' };
  }
  if (compareVersions(manifest.bundleId, currentVersion) <= 0) {
    return { status: 'up-to-date', currentVersion };
  }

  try {
    // The plugin verifies the SHA-256 checksum while downloading and
    // throws if it does not match — a bad or tampered bundle is rejected.
    await LiveUpdate.downloadBundle({
      url: manifest.url,
      bundleId: manifest.bundleId,
      checksum: manifest.checksum,
    });
  } catch (e) {
    if (e && (e.code === 'BUNDLE_ALREADY_EXISTS' || /already exists/i.test(String(e.message || '')))) {
      // Already downloaded (e.g. a previous launch); just switch to it.
    } else {
      return { status: 'error', error: 'The update could not be downloaded or failed its checksum.' };
    }
  }

  try {
    await LiveUpdate.setNextBundle({ bundleId: manifest.bundleId });
  } catch (e) {
    return { status: 'error', error: 'The update was downloaded but could not be applied.' };
  }

  // Apply now: reload onto the new bundle. The app calls ready() after it
  // renders, so a faulty bundle rolls back to the built-in one.
  try {
    await LiveUpdate.reload();
  } catch (e) {
    // If reload fails the next launch picks the bundle up anyway.
  }
  return { status: 'updated', bundleId: manifest.bundleId };
}

// Tell the Live Update plugin the app started cleanly, so it does not roll
// back to the built-in bundle. Call once the app has rendered.
export async function signalAppReady() {
  try {
    const res = await LiveUpdate.ready();
    return res || null;
  } catch (e) {
    return null;
  }
}

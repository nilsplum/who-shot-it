/**
 * Everything the app needs from the phone, in one place: photo access, random previews
 * and the chosen photos, keeping the screen on, opening the app's settings and the store's
 * own rating window (the app's own native plugin `Phone`, `docs/apps.md`), the share sheet,
 * invite links, the Android back button, vibration and the launch screen (Capacitor's
 * official App, Share, Haptics and SplashScreen plugins), which platform it runs on, where
 * the server is, and where this build gets a newer version.
 *
 * Mechanisms: inside the store apps Capacitor injects `window.Capacitor` with a proxy per
 * native plugin. The same page opened in a plain browser has no `Phone` plugin: it is the
 * website then, and `main.js` shows the invite page instead of the game (`inApp`). The
 * end-to-end tests inject a fake `Phone` plugin, so they play the real UI in a browser.
 *
 * Invariants:
 * - Photos are picked, shrunk and re-encoded on the phone (JPEG, location and all other
 *   data dropped): small previews (LIMITS.previewSide) to choose from, which never leave
 *   the phone, and the chosen photos (LIMITS.photoMaxSide), which leave it only through
 *   `uploadPhotos` after the player taps "Yes".
 * - The app's own page runs at one of `SERVER.appOrigins` and talks to the server of the
 *   environment its build was made for (`ENVIRONMENTS`, `environment.js`: production, or
 *   staging for a test build); anywhere else (the website, local development, the tests) it
 *   talks to the origin it came from. `serverOrigin`, `updateLink` and `codeFromLink` are
 *   pure, so they are unit-tested.
 */

import { APP, ENVIRONMENTS, LIMITS, SERVER, TIMING, isRoomCode } from '../shared/config.js';
import { ENVIRONMENT } from './environment.js';

const plugin = (name) => (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[name]) || null;

/** True inside the store apps (and the tests' fake of them): this page can play. */
export const inApp = () => Boolean(plugin('Phone'));

/** 'ios' or 'android' inside the store apps, 'web' in a plain browser: Capacitor's own answer. */
export const platform = () => (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.getPlatform ? window.Capacitor.getPlatform() : 'web');

/** Where the API, the room sockets and the photos are, seen from a page at `origin` of a build for `environment`. */
export function serverOrigin(origin = location.origin, environment = ENVIRONMENT) {
  return SERVER.appOrigins.includes(origin) ? ENVIRONMENTS[environment].origin : origin;
}

/**
 * Where a build for `environment` on `on` (`platform`) gets a newer version: its store page,
 * or TestFlight for a test build (`ENVIRONMENTS[...].update`); null in a plain browser. It
 * opens like any outside link: the phone hands it to the store's app.
 */
export function updateLink(environment = ENVIRONMENT, on = platform()) {
  return ENVIRONMENTS[environment].update[on] || null;
}

/**
 * The room code in an invite link: `whoshotit://join/ABCD` (opens the app) or the
 * website's `https://<server>/ABCD` (opens the invite page). Null for anything else.
 */
export function codeFromLink(link) {
  const m = String(link || '').match(new RegExp(`^(?:${APP.scheme}://join/|https?://[^/]+/)([A-Za-z0-9]{${LIMITS.codeLength}})/?$`));
  const code = m ? m[1].toUpperCase() : null;
  return isRoomCode(code) ? code : null;
}

// ---------- Photos ----------

/**
 * 'full', 'limited' (the player shared only some photos), 'denied' or 'ask' (the phone's
 * question can still come: never answered, or on Android refused once).
 */
export async function photoAccess() {
  return (await plugin('Phone').photoAccess()).access;
}

/**
 * Shows the phone's own permission question wherever the phone still shows it
 * (`allPhotosWay`), and answers the access after it (unchanged where it showed nothing).
 */
export async function askPhotoAccess() {
  return (await plugin('Phone').requestPhotoAccess()).access;
}

/**
 * The way to all photos on each platform: the phone's own words on the button of its
 * question that shares all photos (`question`), the buttons on the app's page in its
 * settings that lead to the same (`settings`), and the access besides 'ask' at which the
 * phone shows its question again (`askAgain`). The iPhone asks only once; after that only
 * Settings turns all photos on. Android asks again after one "Don't allow" (the plugin
 * reports 'ask' until it was refused twice) and, from Android 14, while only some photos are
 * shared: its question then offers "Allow all" again (PhonePlugin.java `requestPhotoAccess`).
 * The words are the phones' English ones; a phone set to another language shows its own
 * words for the same buttons.
 */
const ALL_PHOTOS = {
  ios: { askAgain: [], question: ['Allow Full Access'], settings: ['Photos', 'Full Access'] },
  android: { askAgain: ['limited'], question: ['Allow all'], settings: ['Permissions', 'Photos and videos', 'Allow all'] },
};

/**
 * How this phone gets to all photos from `access` (`photoAccess`): `{ ask, tap }`. With
 * `ask`, through the phone's own question (`askPhotoAccess`), else through the app's page
 * in the phone's settings (`openSettings`); `tap` is what to tap there, in order. The
 * lobby's photo card and the "Why all photos?" sheet show it. The website never asks for
 * photos, so anything but Android gets the iPhone's way.
 */
export function allPhotosWay(access, on = platform()) {
  const phone = ALL_PHOTOS[on] || ALL_PHOTOS.ios;
  const ask = access === 'ask' || phone.askAgain.includes(access);
  return { ask, tap: ask ? phone.question : phone.settings };
}

/** The plugin's base64 JPEG as a Blob. A plain loop: it runs for every preview and photo, and
 * a mapping callback per byte would keep the page busy right when "No" is tapped. */
function jpegBlob(base64) {
  const text = atob(base64);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return new Blob([bytes], { type: 'image/jpeg' });
}

/** The phone's answer, or an error after `ms` (the caller then tries other photos). */
function within(ms, call) {
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));
  return Promise.race([call, timeout]);
}

/**
 * Up to `count` random photos that are not in `exclude` (ids from earlier calls), as
 * previews to choose from: `[{ id, blob, screenshot }]`. Fewer when the phone has no more
 * (an empty array: every photo the app may see is excluded). Every photo has the same
 * chance: previews come from what the phone keeps on the device, and on the iPhone a photo
 * kept only in iCloud fetches its preview within `cloudMs`.
 */
export async function randomPhotos(count, exclude) {
  const answer = await within(TIMING.previewMs, plugin('Phone').randomPhotos({ count, exclude, side: LIMITS.previewSide, quality: LIMITS.previewQuality, cloudMs: TIMING.previewCloudMs }));
  return (answer.photos || []).filter((p) => p.id && p.data).map((p) => ({ id: p.id, blob: jpegBlob(p.data), screenshot: Boolean(p.screenshot) }));
}

/**
 * The photo `id` as it is uploaded: a JPEG Blob at most LIMITS.photoMaxSide. Throws if the
 * phone cannot read it or needs longer than TIMING.photoPickMs (an iCloud original that
 * does not download). `download: false` takes only what the phone stores: a photo kept
 * only in iCloud then throws at once instead of costing mobile data (the bucket's big
 * versions ahead of time); Android keeps no cloud-only photos and ignores it.
 */
export async function photo(id, { download = true } = {}) {
  const answer = await within(TIMING.photoPickMs, plugin('Phone').photo({ id, maxSide: LIMITS.photoMaxSide, quality: LIMITS.photoQuality, download }));
  if (!answer || !answer.data) throw new Error('unreadable');
  return jpegBlob(answer.data);
}

/** Opens this app's page in the phone's settings (to turn all photos on, `allPhotosWay`). */
export function openSettings() {
  plugin('Phone').openSettings().catch(() => {});
}

/** Keeps the screen on while in a game, so phones on the table do not drop out. */
export function keepAwake(on) {
  const phone = plugin('Phone');
  if (phone) phone.keepAwake({ on }).catch(() => {});
}

/**
 * Asks the phone for the store's own rating window (`requestReview`: StoreKit's on the
 * iPhone, Google Play's In-App Review card on Android), at the moment `review.js` picks.
 * Fire and forget: the phone alone decides whether it shows, and the plugin answers with
 * nothing either way (also when the store is missing or fails), so there is nothing to wait
 * for or to tell the player. Nothing without the plugin.
 */
export function askForRating() {
  const phone = plugin('Phone');
  if (phone && typeof phone.requestReview === 'function') phone.requestReview().catch(() => {});
}

// ---------- Launch screen ----------

/**
 * Lets the phone's launch screen go (Capacitor's SplashScreen plugin, set up in
 * `capacitor.config.json`, `docs/apps.md`). It stays from the moment the app is tapped until
 * the page shows the same picture, the opening's first frame (`intro.js`, `shown`), so a
 * start never shows an empty or half-loaded page; if the page never calls this, the plugin
 * lets it go by itself after `launchShowDuration`. Nothing without the plugin.
 */
export function hideLaunchScreen() {
  const splash = plugin('SplashScreen');
  if (splash) splash.hide().catch(() => {});
}

// ---------- Vibration ----------

/**
 * The app's vibrations: seven, each with one meaning wherever it is felt, so a player learns
 * them without looking (and someone who cannot see the screen well feels them). Nothing else
 * vibrates. Each is a list of steps: an impact of a strength the Haptics plugin knows, a
 * vibration of `ms` (felt longer than an impact), or a pause before the next step.
 *
 * Short and strong rather than long and soft: everything but the 3-2-1 is an impact. Where a
 * story builds (my streak's tower, the podium), the strength climbs with it (tap, firm,
 * heavy, then the double hit) and the strongest is kept for its climax. `yes` and `land` feel
 * the same but mean different things, so each can change without the other.
 *
 * On Android the plugin plays an impact as a short vibration (a heavy one 60 ms), and a new
 * one cuts off the one still running: two hits need more than 60 ms between their starts to
 * be felt as two there. So the double hit is 90 ms apart (still quick) and two hits for "no"
 * 150 ms (slower, so the two never feel alike).
 */
const HAPTICS = {
  /** A light tap: the opening's shutter and each of its words, a photo is swapped, an orb pops onto the podium or ticks as it charges, each bang of the winner's fireworks, the leaderboard's first coin, the first block of my streak's tower. */
  tap: [{ impact: 'LIGHT' }],
  /** A firm pulse: something arrives: third place bursts onto the podium, the leaderboard's medal lands, the second block of my streak's tower. */
  firm: [{ impact: 'MEDIUM' }],
  /** A heavy hit: my guess was right. */
  yes: [{ impact: 'HEAVY' }],
  /** Two heavy hits: my guess was wrong (or I gave none), a swap was refused. */
  no: [{ impact: 'HEAVY' }, { pause: 150 }, { impact: 'HEAVY' }],
  /** A longer buzz: each number of the 3-2-1; the winner's orb, full, just before it bursts. */
  count: [{ ms: 120 }],
  /** A heavy thud: the opening's "?" lands, a new photo appears for everyone, second place or the winner bursts onto the podium, FINAL ROUND lands, the third and fourth blocks of my streak's tower. */
  land: [{ impact: 'HEAVY' }],
  /** The double hit, the strongest: my streak's tower from its fifth block on, and its bonus arriving in my points. */
  peak: [{ impact: 'HEAVY' }, { pause: 90 }, { impact: 'HEAVY' }],
};

/** Plays one of the vibrations (`HAPTICS`); nothing without the plugin (the website, the browser tests). */
export function buzz(kind) {
  const haptics = plugin('Haptics');
  if (!haptics || !HAPTICS[kind]) return;
  let at = 0;
  for (const step of HAPTICS[kind]) {
    if (step.pause) {
      at += step.pause;
      continue;
    }
    const play = () => (step.impact ? haptics.impact({ style: step.impact }) : haptics.vibrate({ duration: step.ms })).catch(() => {});
    if (at) setTimeout(play, at);
    else play();
  }
}

// ---------- Sharing, invite links, back button ----------

/** The phone's share sheet; false when there is none (the caller copies instead). */
export async function share({ text, url }) {
  const sheet = plugin('Share');
  if (!sheet) return false;
  try {
    await sheet.share({ title: APP.name, text, url, dialogTitle: APP.name });
  } catch {
    // Closing the share sheet without sharing also lands here; nothing to tell the player.
  }
  return true;
}

/**
 * Calls `onCode(code)` for an invite link that opened the app: the one it was started
 * with, and every one that arrives while it runs.
 */
export async function onInvite(onCode) {
  const app = plugin('App');
  if (!app) return;
  app.addListener('appUrlOpen', ({ url }) => {
    const code = codeFromLink(url);
    if (code) onCode(code);
  });
  try {
    const launch = await app.getLaunchUrl();
    const code = launch && codeFromLink(launch.url);
    if (code) onCode(code);
  } catch {}
}

/** The Android back button: `handle()` returns false when there is nothing to go back to. */
export function onBack(handle) {
  const app = plugin('App');
  if (!app) return;
  app.addListener('backButton', () => {
    if (!handle()) app.minimizeApp().catch(() => {});
  });
}

/** The app comes back to the front (for example from the phone's settings). */
export function onResume(callback) {
  const app = plugin('App');
  if (app) app.addListener('resume', callback);
}

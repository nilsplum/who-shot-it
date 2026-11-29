/**
 * The app's state: what this phone remembers (`device`, in the app's local storage) and
 * what the app knows while it runs (`session`).
 *
 * Mechanisms: `main.js` reads and changes both and repaints; views only read them.
 * `session.view` is always the latest full snapshot the room sent (`src/game/view.js`).
 *
 * Invariants:
 * - Local storage holds only what the game needs on this phone (privacy policy, "On
 *   your phone"): name, avatar, the settings for the next game, which version of the
 *   terms was accepted, the current game (so the app lands back in it after it was closed),
 *   the code of the last game (it fills the code field, so joining the same group again is
 *   one tap), and the player keys of its recent games. Nothing else; storage that fails is
 *   ignored, everything still works while the app runs, it is just not remembered.
 * - A player key is this phone's secret identity in one game (`keyFor`): made with the
 *   crypto random source when the phone first joins that game, and kept for its last
 *   LIMITS.keptGames games, also after leaving one. So coming back to a game makes the same
 *   player again, and the host's "Block" holds there for as long as the game exists, even
 *   when the phone played other games meanwhile (only reinstalling the app gets around it).
 *   A key is only ever sent to its own game: in `hello` and the `Authorization` header.
 */

import { EMOJIS, LIMITS, isRoomCode, normalizeGate, normalizeSettings } from '../shared/config.js';

const STORAGE_KEY = 'whoshotit';
const KEY_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const newKey = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => KEY_CHARS[b & 63]).join('');
const isKey = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(value);

/** The saved keys of recent games (`[{ code, key }]`, most recent first), with anything malformed left out. */
const savedKeys = (list) => (Array.isArray(list) ? list.filter((k) => k && isRoomCode(k.code) && isKey(k.key)).slice(0, LIMITS.keptGames) : []);

function read() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

const saved = read();

export const device = {
  name: typeof saved.name === 'string' ? saved.name.slice(0, LIMITS.nameMax) : '',
  /**
   * A new phone starts with a random avatar, saved right away like the name (`saveDevice`
   * below), so it stays the same on every start; an avatar the app no longer offers becomes
   * a random one too.
   */
  avatar: EMOJIS.includes(saved.avatar) ? saved.avatar : EMOJIS[Math.floor(Math.random() * EMOJIS.length)],
  settings: normalizeSettings(saved.settings),
  /** The terms token (`termsToken()`: legal date and app version) this phone accepted, or null. */
  agreed: typeof saved.agreed === 'string' ? saved.agreed : null,
  /** The game this phone is in, or null. */
  room: isRoomCode(saved.room) ? saved.room : null,
  /** The code of the last game this phone was in (kept after leaving), or null. */
  lastRoom: isRoomCode(saved.lastRoom) ? saved.lastRoom : null,
  /** The player keys of this phone's recent games, most recent first: `[{ code, key }]` (`keyFor`). */
  keys: savedKeys(saved.keys),
};

export function saveDevice() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(device));
  } catch {}
}

/**
 * The key for game `code` among `keys` (most recent first), and the list after this game was
 * used: the key this phone has there already, moved to the front, or a new one (`make`) in
 * front, the oldest dropping out beyond LIMITS.keptGames. Pure, so it is unit-tested; the list
 * comes back unchanged when this game is at the front already.
 */
export function rememberKey(keys, code, make) {
  const found = keys.find((k) => k.code === code);
  if (found && keys[0] === found) return { key: found.key, keys };
  const entry = found || { code, key: make() };
  return { key: entry.key, keys: [entry, ...keys.filter((k) => k !== entry)].slice(0, LIMITS.keptGames) };
}

/** The player key for game `code`: the one this phone already has there, else a new one (`rememberKey`). */
export function keyFor(code) {
  const { key, keys } = rememberKey(device.keys, code, newKey);
  if (keys !== device.keys) {
    device.keys = keys;
    saveDevice();
  }
  return key;
}

saveDevice();

export const session = {
  /** The room this app is in, or null outside a game. */
  code: null,
  /** A room code from an invite link, shown as "Join <CODE>" on the home screen. */
  invite: null,
  /** True on the "New game" step between the home screen and creating the room. */
  setup: false,
  /** The latest view the room sent, or null before the first one. */
  view: null,
  /** 'connecting' | 'open' | 'down' | 'replaced' */
  conn: 'connecting',
  downSince: 0,
  /** The open sheet: 'settings' | 'help' | 'avatar' | 'invite' | 'leave' | 'report' | 'remove' | 'start' | 'update' | null. */
  sheet: null,
  /**
   * The server's version gate (`normalizeGate`, `api.fetchGate`), asked once per start: open
   * (every version may play, nothing newer is out) until the answer comes, or without one.
   */
  gate: normalizeGate(null),
  /** While "Is everyone here?" is open on this phone: which Yes it asks for ('yes' with the photos, 'guess' without), said on "Yes, start" (`main.js` `sayYes`); else null. */
  confirm: null,
  /** The avatars in the order the open avatar sheet shows them (shuffled when it opens, `main.js`). */
  avatarOrder: [],
  /** The setting whose "?" explanation is open in the settings sheet, or null. */
  helpKey: null,
  /** The player about to be removed ('remove' sheet). */
  target: null,
  /** The round whose photo this phone flagged, while its report sheet is open; else null. */
  flagged: null,
  /** Photo access as the phone last reported it ('full' | 'limited' | 'denied' | 'ask'), or null before asking. */
  access: null,
  /**
   * What a finger holds to see big (`main.js`, hold to look): `{ tile }` (a photo of the
   * choice, by its place) or `{ photo }` (the round's photo, "Show again"); else null.
   */
  look: null,
  /**
   * The entrances this phone already played (a leaderboard's, FINAL ROUND's, the podium's,
   * by the screen's key): a repaint or a reconnect then shows their end state (`main.js`
   * `startBoard`, `startPodium`).
   * Forgotten when this phone is back in a lobby, so the next game plays them again.
   */
  shown: new Set(),
  /** The answer just tapped, shown before the room confirms it: { photo, id }. */
  pick: null,
  /** performance.now() when each photo was first shown, for effects without a timer. */
  shownAt: {},
  /**
   * This phone's "Yes" while its photos are on their way (`main.js` `readyWith`): `{ upload
   * (its id, also in every hello), count (photos it sends), share (how much is sent, 0 to
   * 1), stop (an AbortController, for "Change") }`; else null.
   */
  sending: null,
  /**
   * This phone's memory of the wait for the last player (`nudge.js` `nudgeTrack`): which wait
   * goes on, since when on this phone, and how many appearances each wait's bubble had in this
   * lobby; null outside a room.
   */
  nudge: null,
  creating: false,
};

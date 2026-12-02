/**
 * The phone's player keys (web/js/store.js): a new key is one the room accepts (`isPlayerKey`,
 * the shape both sides share), and `rememberKey` keeps one secret key per game, the same one
 * whenever the phone comes back to that game, for its last LIMITS.keptGames games, so the
 * host's "Block" holds even after the phone played other games.
 */
import { expect, test } from 'vitest';
import { LIMITS, isPlayerKey } from '../../web/shared/config.js';
import { newKey, rememberKey } from '../../web/js/store.js';

test('a key the phone makes is one the room accepts, and a new one every time', () => {
  const keys = Array.from({ length: 20 }, newKey);
  expect(keys.every(isPlayerKey)).toBe(true);
  expect(new Set(keys).size).toBe(keys.length);
  // Keys that older apps made (both cases, digits, - and _) still count; anything else does not.
  expect(isPlayerKey('Ab0-_Ab0-_Ab0-_Ab0-_Ab0-')).toBe(true);
  expect(isPlayerKey('short')).toBe(false);
  expect(isPlayerKey('x'.repeat(65))).toBe(false);
  expect(isPlayerKey('has space in it, too long')).toBe(false);
  expect(isPlayerKey(undefined)).toBe(false);
});

test('a game keeps its key, also after other games, until more than the kept number of games came after it', () => {
  let made = 0;
  let keys = [];
  const use = (code) => {
    const result = rememberKey(keys, code, () => `key-${++made}`);
    keys = result.keys;
    return result.key;
  };
  const first = use('ABCD');
  expect(use('ABCD')).toBe(first);
  use('WXYZ');
  // Back after another game: the same key, so a block of this phone still holds there.
  expect(use('ABCD')).toBe(first);
  expect(keys.map((k) => k.code)).toEqual(['ABCD', 'WXYZ']);
  // The game in front changes nothing, so there is nothing to save.
  expect(rememberKey(keys, 'ABCD', () => 'unused').keys).toBe(keys);
  // More games than kept: the oldest drops out, and coming back to it makes a new key.
  for (let i = 0; i < LIMITS.keptGames; i++) use(`G${i}`);
  expect(keys).toHaveLength(LIMITS.keptGames);
  expect(use('ABCD')).not.toBe(first);
});

/**
 * The leaderboard: who wears the gold medal (web/js/views/board.js), which medals move in its
 * story (web/js/board.js `medalMoves`: only a change at the top), and that the story fits the
 * time the room gives it (TIMING.boardStoryMs). The motion itself only a browser shows (the
 * end-to-end tests play every board to its end and check where the rows and the medal stand).
 */
import { expect, test } from 'vitest';
import { REACTIONS, TIMING } from '../../web/shared/config.js';
import { STORY_MS, medalMoves } from '../../web/js/board.js';
import { boardScreen } from '../../web/js/views/board.js';

/**
 * The board after round 3 of 10 for `players`: [name, total after the round, points it won],
 * me first (and host), everyone online; `more` replaces fields of the view.
 */
function boardOf(players, state = { loading: null }, more = {}) {
  const view = {
    phase: 'board', code: 'DRFT', me: { id: 'p0' }, hostId: 'p0', settings: {}, total: null, waiting: null,
    players: players.map(([name, score], i) => ({ id: `p${i}`, name, avatar: '🦊', score, connected: true })),
    round: { n: 3, total: 10, photo: 'x', owner: 'p0', results: Object.fromEntries(players.map(([, , points], i) => [`p${i}`, { pick: points ? 'p0' : null, points }])) },
    ...more,
  };
  return boardScreen({ view }, { reactions: REACTIONS, ...state });
}

/** The names of the rows that wear the medal, in the order of the board. */
function medals(board) {
  return board.parts.board.split('data-rank=').slice(1).filter((row) => row.includes('data-medal')).map((row) => row.match(/<b class="truncate text-xl">([^<]*)<\/b>/)[1]);
}

test('the leader wears the medal, and so does everyone tied with them', () => {
  expect(medals(boardOf([['Ana', 2410, 520], ['Ben', 1980, 410], ['Lena', 2140, 0]]))).toEqual(['Ana']);
  expect(medals(boardOf([['Ana', 2410, 520], ['Ben', 2410, 410], ['Lena', 2140, 0]]))).toEqual(['Ana', 'Ben']);
});

test('nobody wears it before the first points are won, and nobody without points', () => {
  // Round 1 with nobody right: everyone is first with 0, and nobody leads.
  expect(medals(boardOf([['Ana', 0, 0], ['Ben', 0, 0], ['Lena', 0, 0]]))).toEqual([]);
  // The first points: only those who won them lead, not the ones tied for first before.
  expect(medals(boardOf([['Ana', 0, 0], ['Ben', 500, 500], ['Lena', 0, 0]]))).toEqual(['Ben']);
});

test('only a change at the top moves a medal: a leader who stays keeps theirs where it is', () => {
  // Rows of the story: `old` the medal worn before this round, `medal` the one worn now.
  const row = (name, old, medal) => ({ name, old, medal });
  const moves = (rows) => {
    const { flights, gone } = medalMoves(rows);
    return { flights: flights.map(({ to, from }) => [to.name, from && from.name]), gone: gone.map((r) => r.name) };
  };
  // The leader stays: nothing moves.
  expect(moves([row('Ana', true, true), row('Ben', false, false)])).toEqual({ flights: [], gone: [] });
  // A new leader: the medal flies over from the old one.
  expect(moves([row('Ana', true, false), row('Ben', false, true)])).toEqual({ flights: [['Ben', 'Ana']], gone: [] });
  // Someone draws level with a leader who stays: theirs stays, the newcomer's drops in.
  expect(moves([row('Ana', true, true), row('Ben', false, true)])).toEqual({ flights: [['Ben', null]], gone: [] });
  // The first points of the game: a medal drops in.
  expect(moves([row('Ana', false, true), row('Ben', false, false)])).toEqual({ flights: [['Ana', null]], gone: [] });
  // Two leaders before, one after: one medal flies over, the other goes out.
  expect(moves([row('Ana', true, false), row('Ben', true, false), row('Lena', false, true)])).toEqual({ flights: [['Lena', 'Ana']], gone: ['Ben'] });
});

test('a medal stays hidden while the story plays, until it lands', () => {
  const html = boardOf([['Ana', 500, 500], ['Ben', 0, 0]]).parts.board;
  expect(html).toContain('in-data-playing:not-data-go:invisible');
  expect(html).toContain('data-go:animate-lb-medal');
});

test('there is no timer bar on the board, only an empty slot that holds the loading bar while the table waits', () => {
  const calm = boardOf([['Ana', 500, 500], ['Ben', 0, 0]]);
  expect(calm.layout).not.toContain('tbar');
  expect(calm.parts.loading).toBe('');
  expect(boardOf([['Ana', 500, 500], ['Ben', 0, 0]], { loading: 0.4 }).parts.loading).toContain('role="progressbar"');
});

test('the story fits its time, and the game goes on 1.5 s after it ends; the quiet last second lies within that rest', () => {
  expect(STORY_MS).toBeLessThanOrEqual(TIMING.boardStoryMs);
  expect(TIMING.boardRestMs).toBe(1500);
  expect(TIMING.boardMs).toBe(TIMING.boardStoryMs + TIMING.boardRestMs);
  expect(TIMING.boardEndMs).toBeLessThanOrEqual(TIMING.boardRestMs);
});

test('the reactions sit in the wrapper that falls quiet; Next greys out once the board\'s last second runs', () => {
  const board = boardOf([['Ana', 500, 500], ['Ben', 0, 0]]);
  expect(board.layout).toMatch(/inert:pointer-events-none[^"]*" data-reactions><div[^>]*data-sideways/);
  const host = (more) => boardOf([['Ana', 500, 500], ['Ben', 0, 0]], { loading: null }, { settings: { auto: false }, ...more }).parts.next;
  expect(host({ total: null, waiting: null })).not.toContain('disabled');
  expect(host({ total: TIMING.boardEndMs, waiting: null })).toContain('disabled');
});

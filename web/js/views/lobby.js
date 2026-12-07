/**
 * The lobby: the room code, the settings summary, who is here and ready, and the
 * player's own photos: n random ones from the phone, "Play with these?" Yes / "No →".
 *
 * Mechanisms: shown in the `lobby` and `countdown` phases. `main.js` deals the photos by
 * itself as soon as the app may read them (`photos.roll`). Until then the photo card leads to
 * all photos (`c.allPhotos`, `phone.allPhotosWay`): which of the phone's buttons to tap and
 * "Continue" to its own question while the phone still shows it, else the taps in the phone's
 * settings and "Open settings"; its "Why all photos?" opens the sheet that says why and what
 * happens to the photos (`views/sheets.js`). With only some photos shared the game plays with
 * those, and a quiet "Share all photos ›" opens that sheet. The game starts by itself when
 * everyone said "Yes" (server rule `everyoneSaidYes`). The player whose Yes would start it
 * sees a stamped START on their Yes (`nudge.startsWith`); in a group's first game that Yes
 * asks "Is everyone here?" on their phone first (the 'start' sheet, `main.js` `sayYes`).
 * Only when everyone said Yes without that (the last one left or was removed, two at once,
 * an older app) does every phone ask (`views/overlays.js`), and after a No "Start now"
 * appears at the bottom while it can start the game (`startNow`). The start (its film
 * leader: the loading, the 3-2-1) is an overlay (`views/overlays.js`). Tapping the code
 * opens the invite sheet, tapping the settings summary opens the settings sheet (read-only
 * for everyone but the host), and tapping a player opens "Remove?" (the host may remove
 * anyone, everyone a player who is offline; nobody is removed for being offline).
 *
 * The players: a small pill each, its border always 2 px (so nothing shifts): green when
 * ready, dashed grey while the game waits for them to be ready, red and glowing slowly with
 * "Offline, tap to remove" while they are offline, never faded. They take exactly two rows
 * that scroll sideways together, with an arrow at their right while they do not all fit
 * (`players`, `ui.sidewaysRow`), so the photo grid keeps the same room for 2 players or 16.
 *
 * The photos: a grid of 2 x 2 to 5 x 5 places (by "Photos per player") filling the room
 * between the players and the buttons, exactly as wide as No and Yes; on a short screen
 * (`short:`) the code and the gaps above it are smaller to leave it more. Tapping a photo
 * swaps it (`photos.swap`): the tile turns over like a card and shows how many swaps are left
 * (a number, or a red ✕ when this was the last), then the new photo pops out over it; a
 * refused tap shakes the photo with a red ✕ over it. No line under the grid explains it: the
 * tile itself does ("How to play" says it in one line). Holding a photo shows it big
 * (`main.js`, hold to look). "No →" slides the set out to the right while the new one comes in
 * from the left and snaps in place (`photos.leaving`); the first set of a game fades in.
 * "Yes" makes the player ready at once: the set stays with a big "✓ Ready" and an underlined
 * orange "Change" (`ASIDE`) while its photos go in
 * the background (`session.sending`; if the group waits for them, the start's film leader
 * fills its ring as they come in, `views/overlays.js`). Every wait shows itself: "Picking
 * photos…" under a spinner before the first set, and the set dimmed under a spinner while
 * "No →" waits for new photos.
 *
 * The photo area is five parts (`title`, `pick`, `note`, `actions`, `links`), so a change to
 * the buttons or the lines under the grid never repaints the grid and its photos (a swap
 * does: its tile turns).
 *
 * The bubble: while the group waits for one last player, the others' phones show a comic
 * bubble over the photos teasing them (`web/js/nudge.js` decides when and what, `context.nudge`
 * is the moment's appearance): a speech bubble in that player's colour slides in from a side,
 * its tail below it leaning that way, two to four small bubbles call the name from around the
 * photos and pop away again, and the big one leaves (`nudge`). It is a part
 * of its own (`nudge`), laid over the photos and taking no tap, so holding a photo, "Change"
 * and the players all work through it; its markup changes only when an appearance starts or
 * begins to leave, and main.js fits its line right after it is painted (`fitNudge`).
 */

import { SETTINGS, normalizeSettings } from '../../shared/config.js';
import { NUDGE, bulgeRows, startsWith } from '../nudge.js';
import { photos } from '../photos.js';
import { ARROW, HELP_BUTTON, LEAVE_BUTTON, OFFLINE_LOOK, SPINNER, avatar, colourOf, esc, photoWay, removable, sidewaysRow, topBar } from '../ui.js';

const label = (key, value) => {
  const setting = SETTINGS.find((s) => s.key === key);
  const option = setting.options.find(([v]) => v === value);
  return option ? option[1] : '';
};

export function settingsSummary(s) {
  return [`${s.photos} photos`, s.rounds ? `${s.rounds} rounds` : '', s.time ? `${s.time} s` : '∞', label('mode', s.mode)].filter(Boolean).join(' · ');
}

/** The grid's columns and rows by its side (whole class names, so Tailwind builds them). */
const SIDES = { 2: 'grid-cols-2 grid-rows-2', 3: 'grid-cols-3 grid-rows-3', 4: 'grid-cols-4 grid-rows-4', 5: 'grid-cols-5 grid-rows-5' };

/**
 * The photos as a grid of `size` places (the setting), filling its box: the box takes the
 * free space (a size container), the grid its full width (as wide as No and Yes) and as much
 * of its height as keeps a tile at most 3:4 portrait (`100cqw * 4/3`, the gaps aside); in a
 * taller box it sits in the middle. Its rows and columns stretch, so the tiles take the free
 * space's shape. Only below 9rem of free height (7rem on a short screen, which has the least
 * to give) does the page scroll instead. Without container units (iOS 15) the tiles are square and the grid
 * takes the full width. `busy` dims it under a spinner while "No →" waits for new photos.
 * `leaving` (the previews of the set "No →" replaced) lies over it as a second grid of the
 * same shape, sliding out to the right while the new one slides in from the left (`set-out`,
 * `set-in`); with Reduce Motion the old one is simply gone. The screen clips them at its edges
 * (`lobbyScreen`), so nothing ever makes the page scroll sideways.
 */
function grid(tiles, size, { busy = false, leaving = [] } = {}) {
  const side = SIDES[Math.ceil(Math.sqrt(size))];
  const wait = busy ? `<div class="absolute inset-0 grid place-items-center">${SPINNER}</div>` : '';
  const old = leaving.length
    ? `<div class="pointer-events-none absolute inset-0 grid gap-1 ${side} animate-set-out motion-reduce:hidden" aria-hidden="true" data-cell="leaving">${leaving.map((url) => `<span class="${TILE}">${face(url)}</span>`).join('')}</div>`
    : '';
  const slide = leaving.length ? 'animate-set-in motion-reduce:animate-none' : '';
  return `<div class="@container-size relative flex min-h-36 flex-1 flex-col justify-center short:min-h-28"><div class="relative w-full supports-[width:1cqw]:h-[min(100cqh,calc(100cqw*4/3))]"><div class="grid size-full gap-1 ${side} ${busy ? 'opacity-40' : ''} ${slide}">${tiles.join('')}</div>${old}</div>${wait}</div>`;
}

/** A place in the grid; it takes the shape the grid gives it (square without container units, see `grid`). */
const TILE = 'relative grid place-items-center rounded-lg bg-card text-4xl text-white not-supports-[width:1cqw]:aspect-square';
/** How a photo enters the set: dealt in (a fade), or turned over by a swap (`transform-3d` keeps its two faces in 3D). */
const ENTRANCE = { in: 'animate-deal', swap: 'animate-swap-turn transform-3d' };

/** One face of a tile: the photo filling it; a face never shows its back, so a turn hides it half way. */
const face = (url) =>
  `<span class="absolute inset-0 rounded-lg bg-cover bg-center bg-no-repeat backface-hidden" style="background-image:url('${url}')"></span>`;

/** What a swapped tile shows on its back: the swaps left in the yellow, or a red ✕ when none is, sized to the tile. */
const mark = (left, extra = '') =>
  `<b class="font-display leading-none font-extrabold tile-count ${left ? 'text-yellow' : 'text-red'} ${extra}" data-cell="count">${left || '✕'}</b>`;

/**
 * The back of a swapped tile, turned away at first (`rotate-y-180`, so the turn brings it
 * round): a plain card with the swaps left landing on it, and the new photo popping out over
 * it once the turn is done. With Reduce Motion there is no turn: the back faces the player at
 * once and the new photo simply stands there.
 */
const swapBack = (c) => `<span class="absolute inset-0 grid place-items-center rounded-lg bg-raised backface-hidden rotate-y-180 @container-size motion-reduce:rotate-y-0">${mark(c.left, 'animate-swap-count motion-reduce:hidden')}${face(c.url).replace('backface-hidden', 'animate-swap-pop motion-reduce:animate-none')}</span>`;

/**
 * The set on screen as tiles: tap to swap (unless `fixed`), hold to see big. A swapped tile
 * turns over like a card (`swap-turn`) from its old photo to its back (`swapBack`), and is
 * painted plain once that has played (`photos.settleLater`). The tile of a refused tap
 * (`photos.refused`) shakes (unless it is still turning, which it then finishes) and, when no
 * swap was left, fades a red ✕ in and out over itself; each refusal is a new element
 * (`data-try`), so it plays again.
 */
function chosenTiles(fixed) {
  const refused = fixed ? null : photos.refused;
  return photos.chosen.map((c, i) => {
    const no = refused && refused.index === i ? refused : null;
    const cls = `${TILE} ${ENTRANCE[c.anim] || (no ? 'animate-jiggle' : '')} motion-reduce:animate-none`;
    const nope = no && no.none ? `<span class="pointer-events-none absolute inset-0 grid place-items-center rounded-lg bg-stage/60 opacity-0 animate-nope @container-size" data-cell="nope" data-try="${no.n}"><b class="font-display leading-none font-extrabold tile-count text-red">✕</b></span>` : '';
    const faces = c.anim === 'swap' ? `${face(c.from).replace('backface-hidden', 'backface-hidden motion-reduce:hidden')}${swapBack(c)}` : `${face(c.url)}${nope}`;
    const hold = `data-hold="tile" data-v="${i}"`;
    return fixed
      ? `<div class="${cls}" ${hold} role="img" aria-label="Photo ${i + 1}">${faces}</div>`
      : `<button class="${cls}" data-act="swap" ${hold} aria-label="Photo ${i + 1}: tap to swap it">${faces}</button>`;
  });
}

const withoutPhotos = '<button class="link" data-act="guess">Play without photos</button>';

/** The dashed card that stands in for the photos while there are none to show. */
const PICK = 'w-full rounded-3xl border-2 border-dashed border-line-strong px-4 py-6.5 text-center';

/** The card shown instead of photos: an icon, a title, and what to know or do (`body`, HTML). */
function card(icon, title, body) {
  return `<div class="${PICK}"><div class="text-6xl">${icon}</div><b class="mt-2 block text-2xl">${title}</b>${body}</div>${withoutPhotos}`;
}

/** A quiet line on that card. */
const line = (text) => `<small class="mt-1 block text-sm text-muted">${text}</small>`;

/**
 * A step aside from the main way, in the second colour: orange words, underlined, so they read
 * at once as something to tap, yet stay quieter than the big buttons ("Why all photos?" on the
 * photo card, "Change" under "✓ Ready"). A quiet text button (`link`) with its colour and line.
 */
const ASIDE = 'link font-bold text-orange underline decoration-2 underline-offset-4';

/** The question a wary player has, on the card: it opens the "Why all photos?" sheet. */
const WHY = `<button class="${ASIDE} mt-3" data-act="whyphotos">Why all photos?</button>`;

/**
 * START, stamped onto the Yes of the player whose Yes would start the game: dark, extra bold,
 * in a thin frame, a little crooked, landing with the stamp the reveal's ✓ and ✗ use. Never
 * taller than the button's text line (one pixel of padding, no line gap), so the button keeps
 * its height whether it is there or not; a new element each time it appears, so it stamps
 * again then and never on a repaint.
 */
const START = '<span class="inline-block -rotate-8 animate-stamp rounded-md border-2 border-dark px-1.5 py-px font-display text-xs leading-none font-extrabold tracking-wider motion-reduce:animate-none" data-cell="start">START</span>';

/**
 * Yes (green) and "No →" (orange, a new set; its arrow drawn, `ui.ARROW`, so it looks the same
 * on every phone). The last player's Yes carries START next to the word, the pair centred, so
 * "Yes" moves a little to the left; its accessible name says what it does.
 */
function actions(view) {
  const off = photos.rolling ? 'disabled' : '';
  const yes = startsWith(view, true)
    ? `<button class="btn flex items-center justify-center gap-2 bg-green text-dark" data-act="yes" data-start aria-label="Yes, start the game" ${off}>Yes${START}</button>`
    : `<button class="btn bg-green text-dark" data-act="yes" ${off}>Yes</button>`;
  return `<div class="mt-3.5 grid grid-cols-2 gap-2.5">${yes}<button class="btn flex items-center justify-center gap-1.5 bg-orange text-dark" data-act="no" aria-label="No, other photos" ${off}>No${ARROW}</button></div>`;
}

/** The player's photo area as its five parts: `{ title, pick, note, actions, links }` (empty ones are ''). */
function mine(c) {
  const { view, session } = c;
  const me = view.me;
  const parts = { title: '', pick: '', note: '', actions: '', links: '' };
  // "✓ Ready" big, so it reads across the table; "Change" a step aside (`ASIDE`).
  const ready = `<div class="mt-3.5 text-center font-display text-3xl font-extrabold text-green short:mt-2 short:text-2xl">✓ Ready</div><button class="${ASIDE} mt-0.5" data-act="unready">Change</button>`;
  // Ready from the moment "Yes" is tapped: the photos go in the background (`session.sending`).
  if (me.ready || session.sending) {
    const count = me.photoCount || (session.sending ? session.sending.count : 0);
    if (!count) return { ...parts, pick: ready };
    // The set as it was chosen ("Yes" sends no more of it than the game can show); without
    // the local previews (the app was closed meanwhile), neutral tiles stand in.
    const tiles = photos.chosen.length >= count && photos.chosen.every((c) => c.url)
      ? chosenTiles(true)
      : Array.from({ length: count }, () => `<div class="${TILE}">📷</div>`);
    return { ...parts, pick: grid(tiles, view.settings.photos), note: ready };
  }
  if (photos.chosen.length) {
    // Only some photos shared: a quiet offer that never stands in the way (its sheet shows how).
    const limited = session.access === 'limited' ? '<button class="link" data-act="whyphotos">Share all photos ›</button>' : '';
    return {
      title: '<h2 class="mb-3 text-center font-display text-2xl font-extrabold short:mb-2 short:text-xl">Play with these?</h2>',
      note: '',
      pick: grid(chosenTiles(false), view.settings.photos, { busy: photos.rolling, leaving: photos.leaving.map((c) => c.url) }),
      actions: actions(view),
      links: `${limited}${withoutPhotos}`,
    };
  }
  // Nothing to show yet, or nothing the app may read: the card leads to all photos. While the
  // phone still shows its own question, "Your photos" with the button to tap in it; else
  // (refused, or only some shared and none of them usable) the taps in the phone's settings.
  if (session.access === 'ask' || session.access === 'denied' || (session.access === 'limited' && photos.empty)) {
    const way = c.allPhotos;
    const pick = way.ask
      ? card('🖼️', 'Your photos', `${line('Picked at random. You see them first.')}${photoWay(way)}${WHY}`)
      : card('🔒', 'Allow all photos', `${photoWay(way)}${WHY}`);
    return { ...parts, pick };
  }
  if (photos.empty) {
    const filtered = normalizeSettings(view.settings).filter !== 'all';
    return { ...parts, pick: card('🔍', 'No photos found', line(filtered ? 'None of the photos here fit “Which photos” in the game settings.' : 'This phone has no photos the game can use.')) };
  }
  return { ...parts, pick: `<div class="${PICK}">${SPINNER}<p class="mt-3 text-sm text-muted">Picking photos…</p></div>` };
}

/**
 * The quiet line at the bottom: who the game is waiting on (not ready, still on the last
 * game's results, or offline), whether or not this player is ready already.
 */
function status({ view }) {
  const ps = view.players;
  const line = (text) => `<div class="mt-4 text-center text-muted">${text}</div>`;
  if (ps.length < 2) return line('Waiting for friends…');
  const waiting = ps.filter((p) => p.id !== view.me.id && (!p.ready || !p.connected));
  if (waiting.length) return `<div class="mt-2.5 text-center text-xs text-muted">Waiting on ${waiting.map((p) => esc(p.name)).join(', ')}</div>`;
  if (view.me.ready && !ps.some((p) => p.photoCount > 0 || p.sending)) return line('Someone needs photos.');
  return '';
}

/**
 * "Start now", the fallback's second half: on every phone once someone answered the
 * room-wide "Is everyone here?" with No (`view.start.mode` 'button', `views/overlays.js`),
 * big and pulsing at the bottom, but only while it can start the game (everyone said "Yes").
 * Before that the last player's own Yes starts it (its START), and a greyed button next to
 * that would only compete. Anyone may tap it.
 */
function startNow({ view }) {
  if (!view.start || view.start.mode !== 'button' || !view.start.everyone) return '';
  return '<button class="btn mt-3 animate-breathe bg-yellow text-dark motion-reduce:animate-none" data-act="go">Start now</button>';
}

/**
 * A player's pill, its look by how the game stands with them: ready (green), not ready
 * (dashed grey), offline (the red warning light, `ui.OFFLINE_LOOK`, with "Offline, tap to
 * remove" under the name). A player this phone may remove (`ui.canRemove`: the host anyone
 * else, everyone an offline player) is a button that opens the "Remove?" sheet
 * (`ui.removable`). It is as
 * tall as its row (`players`), the offline note's two lines included, and a long name is cut
 * short, so one name never takes a row's width.
 */
function chip(view, p) {
  const offline = !p.connected;
  const look = offline ? OFFLINE_LOOK : p.ready ? 'border-green bg-card' : 'border-dashed border-line-strong bg-card';
  const name = offline
    ? `<span class="flex flex-col text-left"><span class="max-w-28 truncate leading-tight">${esc(p.name)}</span><small class="text-2xs leading-none whitespace-nowrap text-red">Offline, tap to remove</small></span>`
    : `<span class="max-w-28 truncate">${esc(p.name)}</span>`;
  const inner = `${avatar(p, 'sm')}${name}${p.id === view.hostId ? '<span aria-label="Host">👑</span>' : ''}${p.ready && !offline ? '<span class="text-green">✓</span>' : ''}`;
  const cls = `flex items-center gap-1 rounded-full border-2 pr-2 pl-0.5 text-xs ${look}`;
  return removable(view, p, inner, cls);
}

/**
 * The players in two rows that scroll sideways together (the `chips` slot of the lobby's
 * sideways row): the first, third, fifth… player on top, the others below, so whoever joins
 * is added at the end of a row and nobody else moves. Both rows are always there and every
 * pill is exactly as tall as its row, so the two rows take the same height for one player or
 * sixteen, offline or not.
 */
function players(view) {
  const pills = view.players.map((p) => chip(view, p));
  const row = (second) => `<div class="flex h-8 gap-1.5">${pills.filter((_, i) => i % 2 === second).join('')}</div>`;
  return row(0) + row(1);
}

/**
 * The slot the players are painted into: as wide as they are and in the middle while they
 * fit, else starting at the left edge (an auto margin, so nothing is ever cut off at the
 * start). Its 4 px around them, which the scroller's negative margin takes back in height,
 * keep an offline player's glow (`animate-beacon`, 4 px) from being clipped by the scroller.
 */
const PLAYERS_SLOT = '<div class="mx-auto flex w-max flex-col gap-1.5 p-1" data-part="chips"></div>';

/**
 * A comic tail: a short bent wedge sitting on a straight part of its bubble's edge (never a
 * corner, so it always meets the edge cleanly), drawn pointing up and to the left from a top
 * edge; `where` places it and may mirror it (`-scale-x-100` points right, `-scale-y-100`
 * down from a bottom edge). Its fill (the first path, reaching a little into the bubble)
 * covers the bubble's outline where the tail leaves it, and its two sides (the second path)
 * carry the outline on to a rounded tip, so bubble and tail are one outline without a seam.
 * Three of its units are its bubble's outline (one unit is 1px at the base font size): the
 * big bubble's tail is 1.75rem wide (0.19rem outline), a small bubble's 1.4rem (0.15rem);
 * `nudge-tail` in styles/app.css colours it. Its base runs through the middle of the
 * outline's band (y 20.5 of 22), where the outline of its sides begins.
 */
const TAIL_SIDES = 'M6 20.5 Q7.5 10 2 1.5 Q13 8 24 20.5';
const tail = (where) => `<svg class="pointer-events-none absolute nudge-tail ${where}" viewBox="0 0 28 22" aria-hidden="true"><path d="M6 23 L${TAIL_SIDES.slice(1)} L24 23 Z"/><path d="${TAIL_SIDES}"/></svg>`;

/** A line as the bubble's letters, each sized by its place ("ss SS ss", `nudge.bulgeRows`); an emoji keeps its colours. */
const letters = (text, call = false) => bulgeRows(text, { call }).map((row) => `<span class="block whitespace-nowrap">${row.map((c) => `<span class="bulge" style="--k:${c.k}"${c.emoji ? ' data-emoji' : ''}>${esc(c.ch)}</span>`).join('')}</span>`).join('');

/** A small bubble's tail on its top edge (up and out) or its bottom edge (down and out), to its left or right (`tail`). */
const CALL_TAILS = {
  'top left': 'bottom-full left-[max(1rem,18%)] h-[1.1rem] w-[1.4rem]',
  'top right': 'bottom-full right-[max(1rem,18%)] h-[1.1rem] w-[1.4rem] -scale-x-100',
  'bottom left': 'top-full left-[max(1rem,18%)] h-[1.1rem] w-[1.4rem] -scale-y-100',
  'bottom right': 'top-full right-[max(1rem,18%)] h-[1.1rem] w-[1.4rem] -scale-100',
};

/**
 * The places the small bubbles take (`nudge.CALLS.spots`; an appearance picks two to four):
 * spread around the photos in three rows, a left and a right one each: near the top, and two
 * near the bottom. Each is held to its edge, so a long call never leaves the photos, and two in
 * a row always fit side by side (a long call is drawn at the smallest size: two of the longest
 * fit the narrowest phone). Each pops out from its outer corner, where its tail points off the
 * screen: up and out from the two upper rows, down and out from the lowest, so no tail reaches
 * into another bubble. They lie under the big bubble: where the photos are short, they peek out
 * around it and never cover its line. The steps (rem) give each row its own height, tails
 * included.
 */
const CALL_SPOTS = [
  { box: 'left-[3cqw] top-[1.2rem]', from: 'top left' },
  { box: 'right-[3cqw] top-[1.6rem]', from: 'top right' },
  { box: 'left-[5cqw] bottom-[4rem]', from: 'top left' },
  { box: 'right-[5cqw] bottom-[4.5rem]', from: 'top right' },
  { box: 'left-[3cqw] bottom-[1.2rem]', from: 'bottom left' },
  { box: 'right-[3cqw] bottom-[1.4rem]', from: 'bottom right' },
];
/** The small bubbles' sizes (`nudge.CALLS.sizes`; a long call always the first), whole class names so Tailwind builds them. */
const CALL_SIZES = ['text-base', 'text-xl', 'text-2xl'];

/**
 * How each piece moves, entering (`in`) and leaving (`out`): one complete set of classes
 * each, picked by the view. Leaving is a new paint, so the endless moves (the rock, the
 * turning rays) would start over and jump; they go on instead from where an appearance
 * always is when it leaves (`resume`, its time on screen). The small bubbles are not painted
 * then: each has popped away by itself (`animate-nudge-call`, its `--out`) before the big one
 * leaves.
 */
const MOVES = {
  in: { bubble: 'animate-nudge-in', boing: 'animate-nudge-boing', resume: '' },
  out: { bubble: 'animate-nudge-out', boing: '', resume: ` style="animation-delay:-${NUDGE.showMs}ms"` },
};

/**
 * One small bubble of the appearance (`nudge.nudgeAt`'s `calls`): at its place, in its
 * colour, size and tilt, popping in (`--in`) and away (`--out`) by itself, wiggling between.
 */
function call(c) {
  const at = CALL_SPOTS[c.spot];
  const still = 'motion-reduce:animate-none';
  return `<div class="absolute ${at.box}" style="--tilt:${c.tilt}deg;--in:${c.in}s;--out:${c.out}s">
      <div class="animate-nudge-call ${still}" style="transform-origin:${at.from}">
        <div class="rotate-(--tilt) animate-nudge-wiggle ${still}">
          <div class="nudge-call px-3.5 py-1.5" style="--player:${colourOf(c.avatar)}" data-cell="call"><i class="nudge-dots"></i>${tail(CALL_TAILS[at.from])}<p class="nudge-text relative w-max text-center ${CALL_SIZES[c.size]}" aria-hidden="true">${letters(c.text, true)}</p></div>
        </div>
      </div>
    </div>`;
}

/** The big bubble's tail on its bottom edge, leaning to the side it came from (`from`). */
const BIG_TAILS = {
  '-1': 'top-full left-[max(2rem,22%)] h-[1.375rem] w-[1.75rem] -scale-y-100',
  1: 'top-full right-[max(2rem,22%)] h-[1.375rem] w-[1.75rem] -scale-100',
};

/**
 * The bubble over the photos for the moment's appearance `n` (`nudge.nudgeAt`), or '' while
 * there is none: the big bubble in the waited-for player's colour, with its rays, its tail
 * below it leaning to the side it came from, its pop-art dots, its gleam and its line; around
 * the photos, under it, the small bubbles (`call`). Entering, it slides in from its side
 * (`--from`) while it grows, rocks and bounces once, and the small ones pop in one after
 * another and away again; leaving, the big one is painted once more with the exit's classes.
 * The line is also there as plain text for screen readers, announced once per appearance (not
 * again as it leaves).
 */
function nudge(n) {
  if (!n) return '';
  const m = MOVES[n.leaving ? 'out' : 'in'];
  const still = 'motion-reduce:animate-none';
  const calls = n.leaving ? '' : n.calls.map(call).join('');
  return `${calls}<div class="absolute top-[40%] left-1/2 -translate-1/2" style="--from:${n.from}">
      <div class="${m.bubble} ${still}">
        <div class="relative animate-nudge-rock ${still}"${m.resume}>
          <i class="nudge-rays pointer-events-none absolute -inset-[40%] animate-nudge-turn ${still}"${m.resume}></i>
          <div class="relative origin-bottom ${m.boing} ${still}">
            <div class="nudge-bubble grid min-w-52 place-items-center px-5 py-4" style="--player:${colourOf(n.avatar)}" data-cell="bubble">
              <i class="nudge-dots"></i><i class="nudge-gleam"></i>
              ${tail(BIG_TAILS[n.from])}
              <p class="nudge-text relative w-max text-center" aria-hidden="true" data-cell="line">${letters(n.line)}</p>
            </div>
          </div>
        </div>
      </div>
    </div>${n.leaving ? '' : `<p class="sr-only" role="status">${esc(n.line)}</p>`}`;
}

export function lobbyScreen(c) {
  const { view } = c;
  const host = view.hostId === view.me.id;
  return {
    key: `lobby|${view.code}`,
    // The screen clips sideways at its edges: the set "No →" slides out leaves it there, and
    // nothing makes the page scroll sideways (the players' glow sits inside its padding).
    layout: `<div class="screen h-dvh overflow-x-clip">
      ${topBar(LEAVE_BUTTON, '', HELP_BUTTON)}
      <button class="mx-auto mt-1.5 mb-2 flex justify-center gap-2 active:scale-97" data-act="invite" aria-label="Invite friends">${[...view.code].map((ch) => `<span class="grid h-16 w-13.5 place-items-center rounded-2xl bg-yellow font-display text-6xl font-extrabold text-dark short:h-12 short:w-10.5 short:text-4xl">${esc(ch)}</span>`).join('')}</button>
      <div data-part="cfg"></div>
      ${sidewaysRow(PLAYERS_SLOT, 'More players', { row: 'mt-4.5 mb-1.5 short:mt-2.5', scroller: '-my-1' })}
      <div class="mt-4.5 flex flex-1 flex-col short:mt-2.5">
        <div data-part="title"></div>
        <div class="relative flex flex-1 flex-col">
          <div class="flex flex-1 flex-col" data-part="pick"></div>
          <div class="pointer-events-none absolute inset-0 z-10 @container-size" data-part="nudge"></div>
        </div>
        <div data-part="note"></div>
        <div data-part="actions"></div>
        <div data-part="links"></div>
      </div>
      <div data-part="status"></div>
      <div data-part="go"></div>
    </div>`,
    parts: {
      cfg: `<button class="mx-auto block rounded-full border border-line bg-card px-3.5 py-1.75 text-xs ${host ? 'text-ink' : 'text-muted'}" data-act="settings">${esc(settingsSummary(view.settings))}${host ? ' ⚙︎' : ''}</button>`,
      chips: players(view),
      ...mine(c),
      nudge: nudge(c.nudge),
      status: status(c),
      go: startNow(c),
    },
  };
}

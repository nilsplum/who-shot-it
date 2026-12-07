/**
 * Shared UI building blocks: HTML escaping, avatars (and how an offline player looks, who
 * may remove them, and the button that opens "Remove?"), the top bar and its buttons, the
 * logo with the big title, the arrow of "No →", the two ways to show a wait (the spinner and
 * the progress bar), the timer bar, the streak's badge, the list of rules or steps, the way
 * to all photos, the quiet scrollbars, the one toast, the row that scrolls sideways with its
 * arrow (the lobby's players, the reactions), and the reaction row with its floating emojis.
 *
 * Mechanisms: every view (`web/js/views/`) builds HTML strings with these helpers;
 * `web/js/main.js` paints them. All transient feedback goes through `toast`; confirmations
 * are sheets (`views/sheets.js`), never native `alert`/`confirm`. Styling is Tailwind
 * utility classes (`styles/app.css` holds the theme and the component classes `screen`,
 * `btn` and `link`); a piece of markup that more than one screen shows is built here, once.
 *
 * Invariants: every text from a player (names) passes through `esc` before it reaches
 * the DOM. A player's colour is one of the tokens `--color-p0`..`--color-p11`, chosen by
 * the emoji, so a player looks the same on the home screen and in every room (a big game
 * has more players than colours, so some share one, but the room keeps avatars unique, so
 * two players never look alike); `--player` on an element hands it
 * to the classes `border-player`, `bg-player` and `bg-player-fill`. Class names are always
 * written out whole: Tailwind builds only the classes it finds as complete words here.
 */

import { EMOJIS } from '../shared/config.js';

const PLAYER_COLOURS = 12;

export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The player colour of an avatar emoji, as the value for `--player`. */
export const colourOf = (emoji) => `var(--color-p${Math.max(0, EMOJIS.indexOf(emoji)) % PLAYER_COLOURS})`;

/** Avatar sizes; the emoji grows with the circle. */
const AVATAR_SIZES = {
  sm: 'size-6 text-xs', // the lobby's pills, the compact cards
  md: 'size-8 text-lg', // the ranking under the podium, the cards for 5 to 9 players
  lg: 'size-10 text-3xl', // the cards for up to 4 players, the leaderboard (where a tap may remove the player)
  xl: 'size-13 text-4xl', // the podium
};

/**
 * How a player who is offline looks wherever they are shown (the lobby's pill, their avatar
 * on the leaderboard, the "Remove?" sheet): red border and background, glowing slowly like a
 * warning light (`animate-beacon`), so the others see at once who is missing and may remove
 * them (`canRemove`). It brings its own animation, so nothing else animates the same element.
 */
export const OFFLINE_LOOK = 'border-solid border-red bg-red-dark animate-beacon motion-reduce:animate-none';

/** The avatar's ring and fill: the player's colour, or offline the red warning light. */
const AVATAR_RINGS = {
  on: 'border-solid border-player bg-player-fill',
  offline: OFFLINE_LOOK,
};

/**
 * A round avatar for a player (`{ avatar }`) in their colour; `offline` gives it the red
 * ring, `extra` adds classes (margin, animation; never with `offline`, which animates
 * already).
 */
export const avatar = (player, size = 'md', { offline = false, extra = '' } = {}) =>
  `<span class="inline-grid shrink-0 place-items-center rounded-full border-2 leading-none ${AVATAR_RINGS[offline ? 'offline' : 'on']} ${AVATAR_SIZES[size]} ${extra}" style="--player:${colourOf(player.avatar)}">${esc(player.avatar)}</span>`;

/**
 * Whether this phone may remove player `p` (a tap opens the "Remove?" sheet,
 * `views/sheets.js`): the host anyone else (and may block them), everyone a player who is
 * offline. The room decides the same way (`remove` in src/game/rules.js).
 */
export const canRemove = (view, p) => p.id !== view.me.id && (view.hostId === view.me.id || !p.connected);

/**
 * Player `p` as a list shows them (`inner`: the lobby's pill, an avatar on the leaderboard):
 * when this phone may remove them (`canRemove`), a button that opens the "Remove?" sheet, named for screen readers (and the tests) by who it is and whether they are offline;
 * otherwise just `inner`, in a `<div>` with the classes `cls` when there are any.
 */
export function removable(view, p, inner, cls = '') {
  if (!canRemove(view, p)) return cls ? `<div class="${cls}">${inner}</div>` : inner;
  const label = `${esc(p.name)}${p.connected ? '' : ' is offline'}: remove from game`;
  return `<button${cls ? ` class="${cls}"` : ''} data-act="remove" data-v="${esc(p.id)}" aria-label="${label}">${inner}</button>`;
}

/**
 * The bar at the top of a screen: a button on the left (leave, back), a title in the middle
 * and a button on the right ("?"); each may be empty. The left glyph lines up with the
 * content's edge.
 */
export const topBar = (left = '', middle = '', right = '') =>
  `<div class="grid min-h-9 grid-cols-[1fr_auto_1fr] items-center"><div class="-ml-2 justify-self-start">${left}</div><div>${middle}</div><div class="justify-self-end">${right}</div></div>`;

/** The top bar's title. */
export const barTitle = (text) => `<span class="font-display text-xl font-extrabold">${text}</span>`;

/** A glyph button of the top bar: ✕ (leave), ‹ (back). */
export const iconButton = (act, label, glyph) =>
  `<button class="min-h-9 min-w-10 px-2 py-1 text-3xl leading-none text-muted" data-act="${act}" aria-label="${label}">${glyph}</button>`;

export const LEAVE_BUTTON = iconButton('leave', 'Leave', '✕');

/** The round "?" that opens "How to play". */
export const HELP_BUTTON = '<button class="size-8.5 rounded-full border-2 border-line text-lg leading-none font-extrabold text-muted" data-act="help" aria-label="How to play">?</button>';

/** The app's name as a title: "Who Shot It?" with its second half in yellow. */
export const NAME_TITLE = 'Who <span class="text-yellow">Shot It?</span>';

/**
 * The logo over a big title (start screen, website, terms): the app's icon in its colouring
 * for dark backgrounds (`web/icons/icon.svg#logo`, the one source of both), the same the
 * launch screen shows, so the app, the website and the stores look the same. `small` for the
 * terms screen; `more` goes under the title.
 */
export const hero = (title, { small = false, more = '' } = {}) =>
  `<div class="text-center ${small ? 'mb-4.5' : 'mb-7'}"><img class="mx-auto animate-bob motion-reduce:animate-none ${small ? 'size-18' : 'size-24'}" src="/icons/icon.svg#logo" alt="">
    <h1 class="mt-3.5 font-display text-7xl font-extrabold tracking-tight">${title}</h1>${more}</div>`;

/**
 * The arrow after "No" (a new set), drawn instead of typed: the app's Inter has no arrow
 * (Fontsource's latin subset), so a typed → came from each phone's own font, the iPhone's
 * bold arrow centred on the word, Android's thin one sitting low. Drawn in the shape of the
 * iPhone's, it is the same on every phone: in the text's colour, a little under the text's
 * size, as heavy as the bold word next to it. Its button centres it on the word (`flex
 * items-center`; with Inter the line's middle is the capitals' middle).
 */
export const ARROW = '<svg class="size-[0.95em] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';

/** A wait of unknown length (the photo being picked, joining); for a known amount, `progress`. */
export const SPINNER = '<div class="mx-auto size-10 animate-spin rounded-full border-4 border-line border-t-yellow"></div>';

/**
 * A wait whose amount is known: what it waits for, how far it is (`share`, 0 to 1, as a
 * percentage) and a bar filling up. It is as tall as the timer bar's slot, so a screen that
 * starts waiting for photos swaps one for the other without anything moving (the leaderboard
 * keeps a slot of that height empty until it waits, `views/board.js`).
 */
export function progress(share, label) {
  const pct = Math.round(Math.max(0, Math.min(1, share)) * 100);
  return `<div class="flex h-7 w-full flex-col justify-center gap-1" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
    <div class="flex justify-between text-xs leading-none text-muted"><span>${esc(label)}</span><span class="tabular-nums">${pct}%</span></div>
    <div class="h-1.5 overflow-hidden rounded-full bg-raised"><i class="block h-full w-(--share) rounded-full bg-yellow" style="--share:${pct}%"></i></div></div>`;
}

/**
 * The timer bar's two looks, by what the time is for: `answer`, from the ember through the
 * yellow to the green, the time to pick (the bar shrinks from its green end, so it turns
 * hotter as the time runs out); `look`, quiet (two of the text's greys), the time to look at
 * the answer on the reveal, which runs on by itself.
 */
const TIMER_LOOKS = {
  answer: 'from-ember via-yellow to-green',
  look: 'from-hint to-muted',
};

/**
 * The timer bar under the top bar (the round and its reveal), in one of its looks, centred in a
 * slot as tall as `progress`; `data-kind` names it for the tests. `main.js` shrinks `#tbar`
 * with one animation per timer, which the browser runs by itself (`syncBar`), and sets
 * `data-off` on it while no timer runs (the empty track stays).
 */
export const timerBar = (kind) =>
  `<div class="flex h-7 flex-col justify-center"><div class="h-1.5 overflow-hidden rounded-full bg-raised"><i id="tbar" class="block h-full origin-left bg-linear-to-r/srgb ${TIMER_LOOKS[kind]} data-off:opacity-0" data-kind="${kind}"></i></div></div>`;

/**
 * The tiers of a streak (right answers in a row), from which number on: its colour as the
 * light's theme name (`tint`, also the colour of the bonus while it counts up, `streak.js`),
 * and as the badge's band (a whole class name, so Tailwind builds it). A longer streak looks
 * hotter: yellow, orange, ember, then two player colours beyond them, a coral red and a
 * pink (never the signal red, which means "wrong").
 */
const STREAK_TIERS = [
  { from: 2, tint: 'yellow', band: 'border-yellow' },
  { from: 4, tint: 'orange', band: 'border-orange' },
  { from: 7, tint: 'ember', band: 'border-ember' },
  { from: 10, tint: 'p0', band: 'border-p0' },
  { from: 15, tint: 'p8', band: 'border-p8' },
];

/** The look of a streak of `n` right answers in a row: its tier (`level`, 1 to 5) and the tier's colours. */
export function streakLook(n) {
  const level = Math.max(1, STREAK_TIERS.filter((t) => n >= t.from).length);
  return { level, ...STREAK_TIERS[level - 1] };
}

/**
 * A player's streak as a small badge: a white card, a little askew, with the number of right
 * answers in a row and a flame under a band in the tier's colour. `normal` on the reveal (at
 * the bottom middle of the photo, in a soft halo that keeps it legible on any photo),
 * `small` on the avatar of a row of the leaderboard. The number is dark on white, so it reads
 * at once; the whole badge is one element with `data-streak`, so a change is one replacement.
 */
export function streakBadge(n, size = 'normal') {
  const small = size === 'small';
  return `<span class="relative inline-flex -rotate-6 items-center gap-0.5 rounded-md border-t-4 ${streakLook(n).band} bg-white ${small ? 'px-1 py-px text-2xs shadow-lift' : 'px-2 py-0.5 text-base streak-halo'} leading-none font-extrabold text-dark" data-streak="${n}" aria-label="${n} right answers in a row">${n}<i class="not-italic" aria-hidden="true">🔥</i></span>`;
}

/** A few rules or steps, each with an emoji in front (the terms, "How to play"); the texts are HTML. */
export const steps = (items) =>
  `<ul class="mb-4">${items.map(([icon, text]) => `<li class="flex items-start gap-3 py-2 leading-snug"><span class="text-3xl leading-none">${icon}</span>${text}</li>`).join('')}</ul>`;

/**
 * The way to all photos (`phone.allPhotosWay`), the same on the lobby's photo card and in the
 * "Why all photos?" sheet: what to tap next, in the phone's own words framed like the buttons
 * they name and in order ("Photos › Full Access"), and the big button that goes there:
 * "Continue" to the phone's question, or "Open settings". Apple wants a screen before its
 * question to lead straight to it, so that button says Continue and does nothing else.
 */
export function photoWay(way) {
  const words = way.tap.map((w) => `<b class="rounded-md border-[1.5px] border-yellow px-1.5 py-px whitespace-nowrap text-yellow">${esc(w)}</b>`).join(' <span aria-hidden="true">›</span> ');
  const button = way.ask
    ? '<button class="btn mt-3 bg-yellow text-dark" data-act="allow">Continue</button>'
    : '<button class="btn mt-3 bg-yellow text-dark" data-act="opensettings">Open settings</button>';
  return `<p class="mt-4 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-sm text-muted">${way.ask ? 'Next, tap' : 'In Settings, tap'} ${words}</p>${button}`;
}

/**
 * Scrollbars that show only while their list scrolls (`scrollbar-quiet` in styles/app.css):
 * one listener for the whole page marks whatever scrolls (`data-scrolling`) until it has
 * stood still for a moment. Phones show their own thin bars only while scrolling anyway;
 * this gives a computer's browser the same. Call once (main.js; the drafts' screens).
 */
export function quietScrollbars() {
  const resting = new WeakMap();
  document.addEventListener('scroll', (e) => {
    const el = e.target;
    if (!(el instanceof Element)) return;
    el.setAttribute('data-scrolling', '');
    clearTimeout(resting.get(el));
    resting.set(el, setTimeout(() => el.removeAttribute('data-scrolling'), 800));
  }, { capture: true, passive: true });
}

let toastTimer = 0;
/** The one toast (`#toast` in index.html): `data-on` slides it in. */
export function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.toggleAttribute('data-on', true);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toggleAttribute('data-on', false), 2600);
}

/**
 * A row that scrolls sideways with an arrow right after it, the same wherever a row may be
 * longer than the screen is wide: the lobby's players (two rows that scroll together) and
 * the reaction row. `content` is what scrolls (or the empty `data-part` slot a view fills),
 * `label` names the arrow, `row` and `scroller` add classes. A finger swipes it as usual.
 * The arrow (action `sideways`, `stepRow`) moves it a page at a time to the right; once
 * the right end is reached it turns round (`data-back`) and moves it back a page at a time
 * until the left end, where it turns again. While everything fits, the arrow is hidden
 * (`data-off`) and the row gets its room. `main.js` keeps the arrow right after every
 * paint and every scroll (`syncRow`). The scroller and the arrow belong to the screen's
 * layout and only `content` may be repainted, so a repaint keeps the scroll and the
 * arrow's way.
 */
export const sidewaysRow = (content, label, { row = '', scroller = '' } = {}) =>
  `<div class="flex gap-1.5 ${row}" data-sideways><div class="flex min-w-0 flex-1 scroll-smooth overflow-x-auto overscroll-x-contain scrollbar-none motion-reduce:scroll-auto [&::-webkit-scrollbar]:hidden ${scroller}">${content}</div><button class="w-8 shrink-0 text-4xl text-muted transition-transform data-back:rotate-180 data-off:hidden motion-reduce:transition-none" data-act="sideways" aria-label="${label}">›</button></div>`;

/**
 * Brings the arrow of a sideways row (`row`, the element with `data-sideways`) up to date
 * with its scroll. Hidden while everything fits, measured against the whole row with the
 * arrow's room, so hiding the arrow never makes the row overflow and showing it never makes
 * it fit (no state in between flips back and forth). Otherwise it points back from the
 * moment the right end is reached until the left end is. It reads three numbers of one
 * element and changes an attribute only when its state changes, so `main.js` calls it after
 * every paint (a player joined, the screen turned, a font arrived) and on every scroll.
 */
export function syncRow(row) {
  const [scroller, arrow] = row.children;
  const fits = scroller.scrollWidth <= row.clientWidth + 1;
  arrow.toggleAttribute('data-off', fits);
  if (fits || scroller.scrollLeft <= 1) arrow.toggleAttribute('data-back', false);
  else if (scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 1) arrow.toggleAttribute('data-back', true);
}

/** A tap on a sideways row's arrow: a page (the row's visible width) the way it points; the row glides there (`scroll-smooth`). */
export function stepRow(arrow) {
  const scroller = arrow.previousElementSibling;
  scroller.scrollBy({ left: (arrow.hasAttribute('data-back') ? -1 : 1) * scroller.clientWidth });
}

/**
 * The reaction row, the same on every screen that has one: emoji buttons in a sideways row
 * (`sidewaysRow`), most used first. Each button is exactly a fifth of the row (the round
 * emoji in its middle) and the row snaps to whole buttons, so it always shows five whole
 * ones: never a button cut off at the edge, and the ten reactions are two pages, one tap
 * of the arrow apart. Its markup never changes, so a repaint keeps the scroll.
 */
export function reactionsRow(reactions) {
  const buttons = reactions.map((e) => `<button class="group grid w-1/5 shrink-0 snap-start place-items-center py-1" data-act="react" data-v="${e}" aria-label="React ${e}"><span class="grid aspect-square w-[calc(100%-4px)] max-w-13 place-items-center rounded-full bg-card text-4xl group-active:scale-85">${e}</span></button>`).join('');
  return sidewaysRow(buttons, 'More reactions', { scroller: 'snap-x snap-mandatory' });
}

/**
 * Lets `emoji` rise up the screen from its button in the reaction row (also for someone
 * else's reaction): from the button's middle, kept inside the row's visible part, so a
 * button scrolled away (or half way while the row moves) sends it from the nearest edge.
 * Without a reaction row on screen it rises from the bottom middle.
 */
export function floatEmoji(emoji) {
  const el = document.createElement('span');
  el.className = 'pointer-events-none fixed z-60 animate-rise text-7xl leading-none';
  el.textContent = emoji;
  const button = [...document.querySelectorAll('[data-act="react"]')].find((b) => b.dataset.v === emoji);
  const box = button && button.getBoundingClientRect();
  if (box && box.width) {
    const row = button.parentElement.getBoundingClientRect();
    const half = box.width / 2;
    el.style.left = `${Math.min(Math.max(box.left + half, row.left + half), row.right - half)}px`;
    el.style.top = `${box.top}px`;
  } else {
    el.style.left = '50vw';
    el.style.top = 'calc(100vh - 90px)';
  }
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2500);
}

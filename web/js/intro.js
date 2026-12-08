/**
 * The opening, on every start of the app: the launch screen's logo comes apart into the
 * game's name. Its viewfinder's corners shoot out from their places in the logo to frame the
 * screen while its "?" pops away, the shutter clicks (a white flash and a light tap), WHO, SHOT
 * and IT are stamped in one after the other (a light tap each), and the "?" sticker drops in
 * after IT with a heavy thud that shakes the words while the corners snap onto them, like a
 * camera locking its focus. Then the whole name stands for about a second and a half, slowly
 * coming closer. Yellow on the near-black, about four seconds, so every player sees what
 * happens and the name sticks.
 *
 * Mechanisms: `main.js` paints the opening in its final state into `#intro`
 * (`views/overlays.js` `introScreen`) once per start of the app (the page loads; coming back
 * from the background does not) and calls `playIntro` in the same task. The story only
 * animates that markup (the animation API, each move from where it starts to where the view
 * put it), so it ends exactly on the final frame. Every move is made at once and held on its
 * first frame (paused), so the first frame the page ever shows is the launch screen's. Then
 * it hands over from the launch screen the way apps do: once what it shows is there
 * (`loaded`: the fonts, the logo's pieces, the page) and drawn (`drawn`), the phone's launch
 * screen gives way to that same frame (`shown`, `phone.hideLaunchScreen`), and the logo
 * stands until the page draws at an even pace (`steady`); only then does anything move. Then
 * `main.js` fades it out with `endIntro`, earlier when a tap skips it (`ACTIONS.intro`), and
 * only then starts the app's own work (`startApp`), so the story has the phone to itself and
 * never stutters. The vibrations are `phone.buzz` (`tap`, `land`), handed in.
 *
 * Invariants:
 * - Its first frame is the launch screen: the logo in the middle of the screen, `LAUNCH_LOGO`
 *   wide (`scripts/helpers/app-assets.mjs`), made of the same pieces of the one icon
 *   (`icon.svg#corner` four times, turned, and `icon.svg#sticker`), so the native launch
 *   screen gives way to the page without a jump.
 * - Nothing is measured: where each piece starts and ends is CSS relative to the screen's
 *   middle and size (`intro` in styles/app.css), never to its safe areas, which the web view
 *   learns only some time after the page loaded. A late change of the safe areas, or of the
 *   web view's size, therefore never moves the logo before it opens.
 * - Every move starts in the same frame (`steady`), and the vibrations are timed from it.
 * - Every wait is bounded (`READY_MS`, `DRAWN_MS`, `HOLD.max`): on a slow phone the story
 *   starts anyway.
 * - Once it is ending (`data-ending`, `endIntro`), it takes no tap and vibrates no more.
 * - With Reduce Motion `main.js` asks for the still version: the final frame for a moment,
 *   without movement or vibration.
 */
import { EASE, wait } from './motion.js';

/**
 * The story's beats, in ms from the moment it moves: the logo's "?" popping away while the
 * corners spread, the shutter's click as they arrive, the three words a beat apart, the "?"
 * falling (from `drop`, landing `fall` later and settling), and the end, the name having
 * stood complete for about a second and a half. The words come slowly enough that each is
 * read before the next, and the whole name stays long enough to read it once more.
 */
const STEPS = { away: 160, spread: 560, click: 560, words: [720, 1170, 1620], drop: 1940, fall: 260, settle: 170, end: 3900 };
/** How long the flash fades, a word's stamp takes, the shake and the corners' snap as the "?" lands (ms). */
const FLASH_MS = 280;
const STAMP_MS = 320;
const SHAKE_MS = 300;
const SNAP_MS = 380;
/**
 * How big a word starts its stamp, how far the corners snap towards the name as the "?" lands
 * (px), and how much closer the name comes while it stands (its scale at the end). The stamp
 * stays modest: a phone draws a growing word's picture at its biggest size, so a bigger start
 * costs it more work at the very moment the word lands.
 */
const STAMP_FROM = 1.8;
const SNAP_PX = 10;
const CLOSER = 1.05;
/** How long the still version (Reduce Motion) stays before it fades (ms). */
const STILL_MS = 1500;
/** The longest the story waits for its fonts and pictures (`loaded`), and for the page's first frames before the launch screen goes (`drawn`), in ms. */
const READY_MS = 1500;
const DRAWN_MS = 100;
/**
 * How long the logo stands once the launch screen went, before it opens (`steady`): at least
 * `min`, longer while the page still draws unevenly, at most `max` (ms). A frame later than
 * `UNEVEN_MS` after the one before is uneven (one missed frame at 60 Hz), and `EVEN_FRAMES`
 * even ones in a row make the pace steady.
 */
const HOLD = { min: 300, max: 1000 };
const UNEVEN_MS = 30;
const EVEN_FRAMES = 4;
/** How long the opening fades out: at its end, and when a tap skips it (ms). */
export const FADE = { end: 400, skip: 150 };

/** Where the corners sit in the logo, in their order in the view (top left, top right, bottom right, bottom left): each is a quarter of it. */
const QUARTERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/**
 * Resolves once what the story shows is there: the fonts (the words are Bricolage, preloaded
 * by index.html) and the logo's pieces decoded (images of icon.svg), so nothing pops in or
 * changes its face halfway, and the page loaded (its `load` event): while a page still loads,
 * the iPhone's web view puts its frames on the screen only every half second or so (WebKit
 * holds them back). At the latest after `READY_MS`.
 */
function loaded(screen) {
  const pictures = [...screen.querySelectorAll('img')].map((img) => img.decode().catch(() => {}));
  const page = new Promise((resolve) => (document.readyState === 'complete' ? resolve() : addEventListener('load', resolve, { once: true })));
  return Promise.race([Promise.all([document.fonts.ready, page, ...pictures]), wait(READY_MS)]);
}

/**
 * Resolves once the page has drawn two frames, so its first frame is on the screen, or after
 * `DRAWN_MS`. The iPhone's web view draws under its launch screen, so the launch screen goes
 * only once the same picture lies beneath it (else its fade would show an empty page for a
 * moment). Android's launch screen keeps the page from drawing at all, so there it waits the
 * short `DRAWN_MS`, and the launch screen's own fade covers the page's first frames.
 */
function drawn() {
  const frames = new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  return Promise.race([frames, wait(DRAWN_MS)]);
}

/**
 * Resolves once the page draws at an even pace, `HOLD.min` to `HOLD.max` after it starts
 * looking (by the clock alone at the latest, for a page that draws nothing). The first frames
 * after a cold start come unevenly while the phone is still starting the app (on Android the
 * web view draws its first frames only once the launch screen is gone), and a move started
 * then would stutter. Meanwhile the logo simply stands, as the launch screen showed it.
 */
function steady() {
  return new Promise((resolve) => {
    const start = performance.now();
    let last = start;
    let even = 0;
    const frame = (now) => {
      even = now - last <= UNEVEN_MS ? even + 1 : 0;
      last = now;
      if ((even >= EVEN_FRAMES && now - start >= HOLD.min) || now - start >= HOLD.max) resolve();
      else requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    setTimeout(resolve, HOLD.max);
  });
}

/** Every move of the story over `screen`, each from its first frame (the launch screen's logo) to the view's final one, timed from the moment it moves. */
function moves(screen) {
  const cell = (name) => screen.querySelector(`[data-cell="${name}"]`);
  const all = [];
  const move = (el, frames, timing) => all.push(el.animate(frames, timing));

  // The corners: each starts as its quarter of the logo, at half its size, and shoots out to
  // its place at the frame (the top left one's way is `--to-x`, `--to-y`; the others mirror
  // it). As the "?" lands, they snap a little towards the name and back, like a camera
  // locking its focus.
  screen.querySelectorAll('[data-cell="corner"]').forEach((corner, i) => {
    const [dx, dy] = QUARTERS[i];
    const from = { translate: `calc(${-dx} * var(--to-x)) calc(${-dy} * var(--to-y))`, scale: 0.5 };
    move(corner, [from, { translate: '0 0', scale: 1 }], { duration: STEPS.spread, easing: EASE.out, fill: 'backwards' });
    move(corner, [{ translate: '0 0' }, { translate: `${-dx * SNAP_PX}px ${-dy * SNAP_PX}px`, offset: 0.35 }, { translate: '0 0' }], { delay: STEPS.drop + STEPS.fall, duration: SNAP_MS, easing: 'ease-out' });
  });

  // The logo's own "?" (hidden in the final frame) pops away as the corners leave.
  move(cell('logo-sticker'), [{ scale: 1, opacity: 1 }, { scale: 0, opacity: 0 }], { duration: STEPS.away, easing: 'ease-in', fill: 'backwards' });

  // The shutter's click.
  move(cell('flash'), [{ opacity: 0.7 }, { opacity: 0 }], { delay: STEPS.click, duration: FLASH_MS, easing: 'ease-out' });

  // WHO, SHOT, IT: each stamped on, a little too big first (like the reveal's ✓, `stamp`).
  screen.querySelectorAll('[data-cell="word"]').forEach((word, i) => {
    move(word, [
      { scale: STAMP_FROM, rotate: '-8deg', opacity: 0 },
      { scale: 0.92, rotate: '2deg', opacity: 1, offset: 0.6 },
      { scale: 1, rotate: '0deg', opacity: 1 },
    ], { delay: STEPS.words[i], duration: STAMP_MS, easing: EASE.out, fill: 'backwards' });
  });

  // The "?" falls from above the screen, turning straight, squashes as it lands and settles;
  // the landing shakes the words and is the strongest beat. Then the whole name comes a
  // little closer while it stands, so the end is still alive when it fades.
  const lands = STEPS.fall / (STEPS.fall + STEPS.settle);
  move(cell('sticker'), [
    { translate: '0 -100vh', rotate: '-35deg', scale: 1, easing: 'cubic-bezier(0.55, 0, 1, 0.45)' },
    { translate: '0 0', rotate: '0deg', scale: '1.2 0.8', offset: lands, easing: EASE.bounce },
    { translate: '0 0', rotate: '0deg', scale: 1 },
  ], { delay: STEPS.drop, duration: STEPS.fall + STEPS.settle, fill: 'backwards' });
  const words = cell('words');
  move(words, [{ translate: '0 0' }, { translate: '0 8px' }, { translate: '0 -3px' }, { translate: '0 0' }], { delay: STEPS.drop + STEPS.fall, duration: SHAKE_MS, easing: 'ease-out' });
  move(words, [{ scale: 1 }, { scale: CLOSER }], { delay: STEPS.drop + STEPS.fall, duration: STEPS.end - STEPS.drop - STEPS.fall + FADE.end, easing: 'ease-out', fill: 'forwards' });
  return all;
}

/**
 * Plays the opening over `screen`, the final state just painted (`still`: Reduce Motion, the
 * final frame stays a while instead). `shown` is called once the page shows the story's first
 * frame: the phone's launch screen may give way to it. Resolves when it may fade
 * (`endIntro`).
 */
export async function playIntro(screen, buzz, { still = false, shown = () => {} } = {}) {
  const story = still ? [] : moves(screen);
  for (const m of story) m.pause();
  await loaded(screen);
  await drawn();
  shown();
  if (still) return wait(STILL_MS);
  await steady();
  const alive = () => screen.isConnected && !screen.hasAttribute('data-ending');
  if (!alive()) return;
  const at = (ms, kind) => setTimeout(() => alive() && buzz(kind), ms);
  for (const m of story) m.play();
  at(STEPS.click, 'tap');
  for (const ms of STEPS.words) at(ms, 'tap');
  at(STEPS.drop + STEPS.fall, 'land');
  await wait(STEPS.end);
}

/**
 * Fades the opening out over `ms`; from its first moment it takes no tap (the app under it
 * gets them) and vibrates no more. Resolves when it is invisible.
 */
export function endIntro(screen, ms) {
  screen.setAttribute('data-ending', '');
  return screen.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {});
}

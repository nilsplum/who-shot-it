/**
 * The opening, on every start of the app: the launch screen's logo comes apart into the
 * game's name. Its viewfinder's corners spread out to frame the whole screen while its "?"
 * pops away, the shutter clicks (a white flash and a light tap), WHO, SHOT and IT are stamped
 * in one after the other (a light tap each), and the "?" sticker drops in after IT with a
 * heavy thud that shakes the words while the corners snap onto them, like a camera locking
 * its focus. Then the whole name stands for a good second, slowly coming closer. Yellow on
 * the near-black, about three and a half seconds, so every player sees what happens and the
 * name sticks.
 *
 * Mechanisms: `main.js` paints the opening in its final state into `#intro`
 * (`views/overlays.js` `introScreen`) once per start of the app (the page loads; coming back
 * from the background does not) and calls `playIntro` in the same task. The story only
 * animates that markup (the animation API, each move from where it starts to where the view
 * put it), so it ends exactly on the final frame. Every move is made at once and held on its
 * first frame (paused), so the first frame the page ever shows is the launch screen's; the
 * story starts once what it shows is loaded (`loaded`: the fonts, the logo's pieces, the
 * page), the phone's launch screen has given way to that same frame (`shown`,
 * `phone.hideLaunchScreen`) and the logo has stood a moment. Then `main.js` fades it out with `endIntro`, earlier when
 * a tap skips it (`ACTIONS.intro`), and only then starts the app's own work (`startApp`), so
 * the story has the phone to itself and never stutters. The vibrations are `phone.buzz`
 * (`tap`, `land`), handed in.
 *
 * Invariants:
 * - Its first frame is the launch screen: the logo, at the size and place the launch screens
 *   draw it (`launchLogo`, `LAUNCH_LOGO`; `scripts/helpers/app-assets.mjs`), made of the same
 *   pieces of the one icon (`icon.svg#corner` four times, turned, and `icon.svg#sticker`), so
 *   the native launch screen gives way to the page without a jump.
 * - Nothing it measures depends on the font (the words may still be loading): the corners'
 *   places come from the screen, the "?" starts above the screen.
 * - It waits for nothing longer than `READY_MS`: on a slow phone the story starts anyway.
 * - Once it is ending (`data-ending`, `endIntro`), it takes no tap and vibrates no more.
 * - With Reduce Motion `main.js` asks for the still version: the final frame for a moment,
 *   without movement or vibration.
 */
import { LAUNCH_LOGO } from '../shared/config.js';
import { EASE, wait } from './motion.js';

/**
 * The story's beats, in ms from its start: the logo held as the launch screen showed it (it
 * covers the launch screen's own fade and the page's first frames), the "?" popping away, the
 * corners spreading, the shutter's click as they arrive, the three words a beat apart, the
 * "?" falling (from `drop`, landing `fall` later and settling), and the end, the name having
 * stood complete for a good second.
 */
const STEPS = { hold: 420, away: 160, spread: 560, click: 980, words: [1140, 1440, 1740], drop: 2060, fall: 260, settle: 170, end: 3400 };
/** How long the flash fades, a word's stamp takes, the shake and the corners' snap as the "?" lands (ms). */
const FLASH_MS = 280;
const STAMP_MS = 320;
const SHAKE_MS = 300;
const SNAP_MS = 380;
/** How far the corners snap towards the name as the "?" lands (px), and how much closer the name comes while it stands (its scale at the end). */
const SNAP_PX = 10;
const CLOSER = 1.05;
/** How long the still version (Reduce Motion) stays before it fades (ms). */
const STILL_MS = 1500;
/** The longest the story waits for its fonts and pictures before it starts anyway (ms). */
const READY_MS = 1500;
/** How long the opening fades out: at its end, and when a tap skips it (ms). */
export const FADE = { end: 400, skip: 150 };

/** The logo as the phone's launch screen shows it: in the middle, `LAUNCH_LOGO` px wide. */
function launchLogo() {
  return { x: innerWidth / 2, y: innerHeight / 2, side: LAUNCH_LOGO };
}

/** Where the corners sit in the logo, in their order in the view (top left, top right, bottom right, bottom left): each is a quarter of it. */
const QUARTERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/**
 * Resolves once what the story shows is there and on the screen: the fonts (the words are
 * Bricolage, preloaded by index.html) and the logo's pieces decoded (images of icon.svg), so
 * nothing pops in or changes its face halfway, and the page loaded (its `load` event): while
 * a page still loads, the iPhone's web view puts its frames on the screen only every half
 * second or so (WebKit holds them back), so the launch screen would give way to an empty page
 * and the story would show up halfway through. At the latest after `READY_MS`. Never waits
 * for a frame (`requestAnimationFrame`): Android draws none while its launch screen is up.
 */
function loaded(screen) {
  const pictures = [...screen.querySelectorAll('img')].map((img) => img.decode().catch(() => {}));
  const page = new Promise((resolve) => (document.readyState === 'complete' ? resolve() : addEventListener('load', resolve, { once: true })));
  return Promise.race([Promise.all([document.fonts.ready, page, ...pictures]), wait(READY_MS)]);
}

/** Every move of the story over `screen`, each from its first frame (the launch screen's logo) to the view's final one, timed from the story's start. */
function moves(screen) {
  const logo = launchLogo();
  const cell = (name) => screen.querySelector(`[data-cell="${name}"]`);
  const all = [];
  const move = (el, frames, timing) => all.push(el.animate(frames, timing));
  // The logo's own "?" stands where the launch screen drew it, at its size.
  screen.style.setProperty('--launch', `${logo.side}px`);

  // The corners: each starts as its quarter of the logo (its middle and size there) and
  // spreads to its place at the edges of the screen; as the "?" lands, they snap a little
  // towards the name and back, like a camera locking its focus.
  screen.querySelectorAll('[data-cell="corner"]').forEach((corner, i) => {
    const box = corner.getBoundingClientRect();
    const [dx, dy] = QUARTERS[i];
    const from = {
      translate: `${logo.x + (dx * logo.side) / 4 - (box.x + box.width / 2)}px ${logo.y + (dy * logo.side) / 4 - (box.y + box.height / 2)}px`,
      scale: logo.side / 2 / box.width,
    };
    move(corner, [from, { translate: '0 0', scale: 1 }], { delay: STEPS.hold, duration: STEPS.spread, easing: EASE.out, fill: 'backwards' });
    move(corner, [{ translate: '0 0' }, { translate: `${-dx * SNAP_PX}px ${-dy * SNAP_PX}px`, offset: 0.35 }, { translate: '0 0' }], { delay: STEPS.drop + STEPS.fall, duration: SNAP_MS, easing: 'ease-out' });
  });

  // The logo's own "?" (hidden in the final frame) pops away.
  const shown = STEPS.hold / (STEPS.hold + STEPS.away);
  move(cell('logo-sticker'), [{ scale: 1, opacity: 1 }, { scale: 1, opacity: 1, offset: shown, easing: 'ease-in' }, { scale: 0, opacity: 0 }], { duration: STEPS.hold + STEPS.away });

  // The shutter's click.
  move(cell('flash'), [{ opacity: 0.7 }, { opacity: 0 }], { delay: STEPS.click, duration: FLASH_MS, easing: 'ease-out' });

  // WHO, SHOT, IT: each stamped on, a little too big first (like the reveal's ✓, `stamp`).
  screen.querySelectorAll('[data-cell="word"]').forEach((word, i) => {
    move(word, [
      { scale: 2.4, rotate: '-8deg', opacity: 0 },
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
 * frame, loaded: the phone's launch screen may give way to it. Resolves when it may fade
 * (`endIntro`).
 */
export async function playIntro(screen, buzz, { still = false, shown = () => {} } = {}) {
  const story = still ? [] : moves(screen);
  for (const m of story) m.pause();
  await loaded(screen);
  shown();
  if (still) return wait(STILL_MS);
  const alive = () => screen.isConnected && !screen.hasAttribute('data-ending');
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

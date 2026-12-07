/**
 * The opening, on every start of the app: the launch screen's logo comes apart into the
 * game's name. Its viewfinder's corners spread out to frame the whole screen while its "?"
 * pops away, the shutter clicks (a white flash and a light tap), WHO, SHOT and IT are stamped
 * in one after the other (a light tap each), and the "?" sticker drops in after IT with a
 * heavy thud that shakes the words. Yellow on the near-black, about two seconds, so the name
 * sticks in a player's head.
 *
 * Mechanisms: `main.js` paints the opening in its final state into `#intro`
 * (`views/overlays.js` `introScreen`) once per start of the app (the page loads; coming back
 * from the background does not) and calls `playIntro` in the same task, so no frame shows
 * the final state first. The story only animates that markup (the animation API, each move
 * from where it starts to where the view put it), so it ends exactly on the final frame.
 * Then `main.js` fades it out with `endIntro`, earlier when a tap skips it (`ACTIONS.intro`).
 * The app starts underneath meanwhile, so the opening costs no waiting. The vibrations are
 * `phone.buzz` (`tap`, `land`), handed in.
 *
 * Invariants:
 * - Its first frame is the launch screen: the logo, at the size and place the launch screens
 *   draw it (`launchLogo`; `scripts/helpers/app-assets.mjs`), made of the same pieces of the
 *   one icon (`icon.svg#corner` four times, turned, and `icon.svg#sticker`), so the native
 *   launch screen gives way to the page without a jump.
 * - Nothing it measures depends on the font (the words may still be loading): the corners'
 *   places come from the screen, the "?" starts above the screen.
 * - Once it is ending (`data-ending`, `endIntro`), it takes no tap and vibrates no more.
 * - With Reduce Motion `main.js` asks for the still version: the final frame for a moment,
 *   without movement or vibration.
 */
import { EASE, wait } from './motion.js';

/**
 * The story's beats, in ms from its first frame: the logo held as the launch screen showed
 * it, the "?" popping away, the corners spreading, the shutter's click, the three words, the
 * "?" falling (from `drop`, landing `fall` later and settling), and the end, a moment after
 * the "?" has settled.
 */
const STEPS = { hold: 140, away: 120, spread: 420, click: 590, words: [720, 880, 1040], drop: 1220, fall: 240, settle: 160, end: 1950 };
/** How long the flash fades, a word's stamp takes and the shake as the "?" lands (ms). */
const FLASH_MS = 260;
const STAMP_MS = 300;
const SHAKE_MS = 280;
/** How long the still version (Reduce Motion) stays before it fades (ms). */
const STILL_MS = 1100;
/** How long the opening fades out: at its end, and when a tap skips it (ms). */
export const FADE = { end: 320, skip: 150 };

/**
 * The logo as the launch screens show it: centred, 12% of the screen's longer side wide (the
 * iPhone's launch image is a square with the logo at 12% of it, which the launch storyboard
 * scales to fill the screen, `app-assets.mjs` `launch(0.12)`). Older Androids draw theirs a
 * little larger and Android 12 and newer show the app's icon instead, so there the opening
 * starts close to, not exactly on, what was there. The middle and the side in px.
 */
function launchLogo() {
  return { x: innerWidth / 2, y: innerHeight / 2, side: 0.12 * Math.max(innerWidth, innerHeight) };
}

/** Where the corners sit in the logo, in their order in the view (top left, top right, bottom right, bottom left): each is a quarter of it. */
const QUARTERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/**
 * Plays the opening over `screen`, the final state just painted (`still`: Reduce Motion, the
 * final frame stays a while instead). Resolves when it may fade (`endIntro`).
 */
export async function playIntro(screen, buzz, { still = false } = {}) {
  if (still) return wait(STILL_MS);
  const alive = () => screen.isConnected && !screen.hasAttribute('data-ending');
  const at = (ms, kind) => setTimeout(() => alive() && buzz(kind), ms);
  const logo = launchLogo();
  const cell = (name) => screen.querySelector(`[data-cell="${name}"]`);

  // The corners: each starts as its quarter of the logo (its middle and size there) and
  // spreads to its place at the edges of the screen.
  screen.querySelectorAll('[data-cell="corner"]').forEach((corner, i) => {
    const box = corner.getBoundingClientRect();
    const [dx, dy] = QUARTERS[i];
    const from = {
      translate: `${logo.x + (dx * logo.side) / 4 - (box.x + box.width / 2)}px ${logo.y + (dy * logo.side) / 4 - (box.y + box.height / 2)}px`,
      scale: logo.side / 2 / box.width,
    };
    corner.animate([from, { translate: '0 0', scale: 1 }], { delay: STEPS.hold, duration: STEPS.spread, easing: EASE.out, fill: 'backwards' });
  });

  // The logo's own "?" (where the launch screen drew it, hidden in the final frame) pops away.
  const shown = STEPS.hold / (STEPS.hold + STEPS.away);
  cell('logo-sticker').animate([{ scale: 1, opacity: 1 }, { scale: 1, opacity: 1, offset: shown, easing: 'ease-in' }, { scale: 0, opacity: 0 }], { duration: STEPS.hold + STEPS.away });

  // The shutter's click.
  cell('flash').animate([{ opacity: 0.6 }, { opacity: 0 }], { delay: STEPS.click, duration: FLASH_MS, easing: 'ease-out' });
  at(STEPS.click, 'tap');

  // WHO, SHOT, IT: each stamped on, a little too big first (like the reveal's ✓, `stamp`).
  screen.querySelectorAll('[data-cell="word"]').forEach((word, i) => {
    word.animate([
      { scale: 2.2, rotate: '-8deg', opacity: 0 },
      { scale: 0.92, rotate: '2deg', opacity: 1, offset: 0.6 },
      { scale: 1, rotate: '0deg', opacity: 1 },
    ], { delay: STEPS.words[i], duration: STAMP_MS, easing: EASE.out, fill: 'backwards' });
    at(STEPS.words[i], 'tap');
  });

  // The "?" falls from above the screen, turning straight, squashes as it lands and settles;
  // the landing shakes the words and is the strongest beat.
  const lands = STEPS.fall / (STEPS.fall + STEPS.settle);
  cell('sticker').animate([
    { translate: '0 -100vh', rotate: '-35deg', scale: 1, easing: 'cubic-bezier(0.55, 0, 1, 0.45)' },
    { translate: '0 0', rotate: '0deg', scale: '1.2 0.8', offset: lands, easing: EASE.bounce },
    { translate: '0 0', rotate: '0deg', scale: 1 },
  ], { delay: STEPS.drop, duration: STEPS.fall + STEPS.settle, fill: 'backwards' });
  cell('words').animate([{ translate: '0 0' }, { translate: '0 7px' }, { translate: '0 -3px' }, { translate: '0 0' }], { delay: STEPS.drop + STEPS.fall, duration: SHAKE_MS, easing: 'ease-out' });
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

/**
 * The "New game" step between "Create game" and the lobby: the four ways most groups play
 * as cards in one choice (Classic, Blurred, Zoomed, Pixelated), "Custom" under them on the
 * right for everything else, and "Start game".
 *
 * Mechanisms: shown while `session.setup` is on. It edits the settings this phone
 * remembers (`device.settings`): a preset replaces them all (`PRESETS`), "Custom" opens the
 * settings sheet (`views/sheets.js`) to fine-tune them, and "Start game" creates the room
 * with them. The host can still change everything in the lobby.
 *
 * Invariant: exactly one choice is highlighted (`aria-pressed`, dark gold with the yellow
 * border): a card while the settings are exactly that preset (`presetOf`), otherwise Custom.
 * The cards carry only an icon, a word and one line, so the choice reads at a glance. Custom
 * is in their look, so it is plainly one of the choices and easy to find, but slimmer, without
 * a line and only as wide as what it holds, on the right, with the chevron of what opens
 * something: it is the door to the settings rather than a fifth way to play.
 */

import { PRESETS, presetOf } from '../../shared/config.js';
import { HELP_BUTTON, barTitle, esc, iconButton, topBar } from '../ui.js';

/** A choice's look: dark gold with the yellow border (and title) while it is the one chosen. */
const CHOICE = 'group grid items-center gap-x-3.5 rounded-3xl border-2 border-transparent bg-card text-left active:scale-98 aria-pressed:border-yellow aria-pressed:bg-picked';
/** A card of the choice: icon left, title and line right. */
const CARD = `${CHOICE} grid-cols-[auto_1fr] p-4`;
const ICON = 'row-span-2 text-6xl';
const TITLE = 'font-display text-2xl font-extrabold group-aria-pressed:text-yellow';
/** "Custom": icon, title and the chevron in one slimmer row, its icon as big as the cards'; only as wide as these, on the grid's right. */
const CUSTOM = `${CHOICE} w-fit grid-cols-[auto_1fr_auto] justify-self-end px-4 py-3`;

export function newGameScreen({ device, session }) {
  const current = presetOf(device.settings);
  const busy = session.creating;
  return {
    key: 'newgame',
    layout: `<div class="screen">
      ${topBar(iconButton('back', 'Back', '‹'), barTitle('New game'), HELP_BUTTON)}
      <div class="mt-4.5 mb-3 grid gap-2.5" data-part="presets"></div>
      <div class="flex-1"></div>
      <div data-part="start"></div>
    </div>`,
    parts: {
      presets: `${PRESETS.map((p) => `<button class="${CARD}" data-act="preset" data-v="${p.key}" aria-pressed="${current === p}">
          <span class="${ICON}">${p.icon}</span><b class="${TITLE}">${esc(p.label)}</b><small class="text-sm font-medium text-muted">${esc(p.text)}</small></button>`).join('')}
        <button class="${CUSTOM}" data-act="settings" aria-pressed="${!current}"><span class="text-6xl leading-none" aria-hidden="true">⚙️</span><b class="${TITLE}">Custom</b><span class="text-4xl leading-none text-muted" aria-hidden="true">›</span></button>`,
      start: `<button class="btn bg-yellow text-dark" data-act="start" ${busy ? 'disabled' : ''}>Start game</button>`,
    },
  };
}

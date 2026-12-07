/**
 * The "New game" step between "Create game" and the lobby: the three ways most groups play
 * as cards in one choice (Classic, Blurred, Pixelated), a small "Custom" pill under them on
 * the right for everything else, and "Start game".
 *
 * Mechanisms: shown while `session.setup` is on. It edits the settings this phone
 * remembers (`device.settings`): a preset replaces them all (`PRESETS`), "Custom" opens the
 * settings sheet (`views/sheets.js`) to fine-tune them, and "Start game" creates the room
 * with them. The host can still change everything in the lobby.
 *
 * Invariant: exactly one choice is highlighted (`aria-pressed`): a card while the settings
 * are exactly that preset (`presetOf`, dark gold with the yellow border), otherwise the
 * Custom pill (a yellow ring). The cards carry only an icon, a word and one line, so the
 * choice reads at a glance; Custom is not a fourth way to play but the door to the settings,
 * so it is small and in the second colour.
 */

import { PRESETS, presetOf } from '../../shared/config.js';
import { HELP_BUTTON, barTitle, esc, iconButton, topBar } from '../ui.js';

/** A card of the choice: icon left, title and line right; dark gold with the yellow border (and title) while it is the one chosen. */
const CARD = 'group grid grid-cols-[auto_1fr] items-center gap-x-3.5 rounded-3xl border-2 border-transparent bg-card p-4 text-left active:scale-98 aria-pressed:border-yellow aria-pressed:bg-picked';
const ICON = 'row-span-2 text-6xl';
const TITLE = 'font-display text-2xl font-extrabold group-aria-pressed:text-yellow';
/** "Custom": the small orange pill (`pill`, styles/app.css) on the right; a yellow ring while the settings match no card. */
const PILL = 'pill justify-self-end aria-pressed:ring-2 aria-pressed:ring-yellow';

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
        <button class="${PILL}" data-act="settings" aria-pressed="${!current}"><span aria-hidden="true">⚙️</span>Custom<span class="text-base leading-none" aria-hidden="true">›</span></button>`,
      start: `<button class="btn bg-yellow text-dark" data-act="start" ${busy ? 'disabled' : ''}>Start game</button>`,
    },
  };
}

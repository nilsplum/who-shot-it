/**
 * The single source of truth for everything the app and the server must agree on: the
 * brand and app identity, where the servers live and the store pages, the versions and the
 * version gate's rules, the game settings (options, defaults, labels, help) and the two
 * presets, the limits, the timings and the scoring.
 *
 * Mechanisms: the Worker and the room's Durable Object import this file (Wrangler bundles
 * it); the app loads it unchanged as an ES module from its bundle (`web/` is the app's
 * page inside both store apps, see `capacitor.config.json`). So a value changed here
 * changes both sides at once, and nothing else may hardcode one of these values.
 *
 * Invariants:
 * - Settings are always read through `normalizeSettings` / `normalizeSetting`: a value
 *   that is not one of a setting's options falls back to its default, so a stale or
 *   tampered app can never put an unknown value into a room.
 * - Values a setting stores are plain JSON (numbers, strings, booleans), because the room
 *   state is persisted and sent as JSON.
 * - Files that cannot import this module restate a few values, and
 *   `test/unit/config.test.js` pins each copy: the brand name (`index.html`, `legal.html`,
 *   `capacitor.config.json`, the native projects), the app id (`capacitor.config.json`,
 *   the native projects), the link scheme (the native projects), the environments' Workers
 *   (`wrangler.jsonc`) and addresses (the page's Content-Security-Policy in `index.html`)
 *   and the terms version and minimum age (`legal.html`).
 */

export const APP = {
  name: 'Who Shot It?',
  /** The store id of both apps: Android application id and iOS bundle id. */
  id: 'com.hivedone.whoshotit',
  /** Invite links of the form `whoshotit://join/ABCD` open the app straight in a game. */
  scheme: 'whoshotit',
  /**
   * The app's version, restated from `package.json` (the page cannot read it; a test keeps
   * both equal). Every new version asks for the terms once more (`termsToken`), and the app
   * tells it to its server when it creates or joins a game (the version gate, `mayPlay`).
   */
  version: '1.0.18',
};

/**
 * The side of the logo on the phones' launch screens (the logo for dark backgrounds, in the
 * middle of the app's dark), and so of the opening's first frame (`--launch`, set by
 * `views/overlays.js` `introScreen`), which must sit exactly where the launch screen left it,
 * in the middle of the screen. One size on every
 * phone: points on the iPhone (its launch storyboard, `LaunchScreen.storyboard`, which
 * restates it under `test/unit/config.test.js`), dp on Android (its launch screen draws the
 * icon in the middle), and both are the web view's px. `scripts/helpers/app-assets.mjs`
 * draws the images from it.
 */
export const LAUNCH_LOGO = 112;

/**
 * The app's page in each store: the App Store page is the App Store Connect record's Apple ID
 * (it opens once a version is approved), Google Play's is the app id's. TestFlight's is the
 * public link of its "Friends" group (`scripts/helpers/app-store.mjs` puts every staging
 * build there), where the test builds are installed and updated.
 */
const APP_STORE = 'https://apps.apple.com/app/id6837810354';
const GOOGLE_PLAY = `https://play.google.com/store/apps/details?id=${APP.id}`;
const TESTFLIGHT = 'https://testflight.apple.com/join/zhJxgPPs';

/**
 * The deployed environments, the one table every part reads: the app (`phone.serverOrigin`,
 * by the environment its build was made for, `web/js/environment.js`), the scripts
 * (`scripts/helpers/environments.sh`) and the store links. Each has its address (the API,
 * the room sockets and the photos, and the website with the legal page and the invite
 * links), its Worker (`wrangler.jsonc`: production is the top level, staging `env.staging`),
 * the digit its builds' numbers end in (`buildNumber`), and where an app built for it gets a
 * newer version, by platform (`update`: the button of "Update", `phone.updateLink`). Local
 * development (`./scripts/dev.sh`, the tests) has no entry: a page in a browser talks to the
 * server it came from.
 * - production: the store apps everyone installs, the website and the store links. Every
 *   installed app has its address built in, so it never changes: a move to a domain needs a
 *   new app release, and the old address stays served until no installed app uses it any
 *   more (README, Release).
 * - staging: the test builds (TestFlight, Google Play's internal track), with their own rooms
 *   and photos, so new code is tried there without touching anyone's game. Its iPhone app
 *   updates in TestFlight; Google Play shows its internal testers the test version.
 * Each deployed server also has its own version gate (`normalizeGate`), given at its deploy.
 */
export const ENVIRONMENTS = {
  production: { origin: 'https://who-shot-it.nils-plum.workers.dev', worker: 'who-shot-it', build: 1, update: { ios: APP_STORE, android: GOOGLE_PLAY } },
  staging: { origin: 'https://who-shot-it-staging.nils-plum.workers.dev', worker: 'who-shot-it-staging', build: 0, update: { ios: TESTFLIGHT, android: GOOGLE_PLAY } },
};

/** Whether `value` is a version as the apps carry it (`APP.version`), like `1.0.11`: minor and patch stay below 100 (`versionNumber`). */
export const isVersion = (value) => typeof value === 'string' && /^\d{1,3}\.\d{1,2}\.\d{1,2}$/.test(value);

/** A version as one number that sorts like it: 1.0.9 is 10009, 1.2.0 is 10200. */
const versionNumber = (version) => {
  const [major, minor, patch] = version.split('.').map(Number);
  return major * 10000 + minor * 100 + patch;
};

/** Whether version `a` comes before version `b` (both `isVersion`). */
export const olderThan = (a, b) => versionNumber(a) < versionNumber(b);

/**
 * A build's number for the stores (the iPhone's build number, Android's version code): the
 * version as a number (1.0.9 is 10009) times ten, plus its environment's digit, so 1.0.9 is
 * 100090 built for staging and 100091 for production. The same version can be tried on
 * staging and then released; App Store Connect shows which build is which, so only a
 * production build can be sent to App Review (`scripts/helpers/app-store.mjs`); and the
 * numbers only grow (the builds before environments were the plain version number, 10007 and
 * lower), as Google requires.
 */
export function buildNumber(version, environment) {
  if (!ENVIRONMENTS[environment]) throw new Error(`No environment "${environment}" (${Object.keys(ENVIRONMENTS).join(', ')})`);
  return versionNumber(version) * 10 + ENVIRONMENTS[environment].build;
}

/**
 * The version gate of a deployed server: which app versions may play on it, and the newest
 * one people can install for it. `./scripts/deploy.sh` asks for it at every deploy (starting
 * from what the live server serves) and hands it to the Worker (`GATE`, read by `gateOf` in
 * `src/http.js`), so it belongs to the deployed version (a rollback restores it with the
 * code); the server answers it at `API.gate()`, and the app asks once per start.
 * - `min`: the oldest version that may create or join a game (`mayPlay`); an older app is
 *   asked to update (`STATUS.update`, `CLOSE.update` in `web/shared/api.js`). A player
 *   already in a game plays on, so a running game never breaks.
 * - `newest`: by platform, the newest version people can install for this server where its
 *   `update` link leads (the stores for production; for staging TestFlight's public link,
 *   which has a build only after Apple's beta check, and Google Play's internal track). An
 *   older app shows "✨ Update" on its start screen. Never below `min` (the deploy refuses
 *   that), so an app that must update always can.
 * Every value is a version or null (no minimum, no hint). Anything malformed reads as null, so
 * a missing or broken gate (local development, the tests, a server deployed before it, an
 * app that cannot reach its server) lets every app play and offers no update.
 */
export function normalizeGate(raw) {
  const version = (value) => (isVersion(value) ? value : null);
  const gate = raw && typeof raw === 'object' ? raw : {};
  const newest = gate.newest && typeof gate.newest === 'object' ? gate.newest : {};
  return { min: version(gate.min), newest: { ios: version(newest.ios), android: version(newest.android) } };
}

/**
 * The apps up to this version say no version (the version gate came with the next one), so
 * the server counts each of them as this version (`mayPlay`). They cannot show "Update to
 * play" either: a minimum above it refuses them without saying why (`src/room.js`).
 */
export const SILENT_VERSION = '1.0.10';

/** Whether an app of `version` may create or join a game under `gate` (an app that says none counts as `SILENT_VERSION`). */
export const mayPlay = (version, gate) => !gate.min || !olderThan(isVersion(version) ? version : SILENT_VERSION, gate.min);

export const SERVER = {
  /**
   * The origins of the app's own page inside the store apps (Capacitor's defaults:
   * iOS serves the bundle from `capacitor://localhost`, Android from `https://localhost`).
   * The server allows cross-origin calls from exactly these (`src/http.js`).
   */
  appOrigins: ['capacitor://localhost', 'https://localhost'],
  /** Game rooms, and the photos in them, live only in data centres in the EU. */
  jurisdiction: 'eu',
};

/**
 * The legal texts (`web/legal.html`) as the app needs them: everyone accepts the terms
 * before playing (`views/welcome.js`), again after every install and every app update, and
 * again when `version` changes. The version is the "Last updated" date of the legal page
 * (pinned by a test). `minAge` is also the age set in both stores.
 */
export const LEGAL = {
  version: '2026-11-30',
  minAge: 16,
};

/**
 * What a phone stores when its player accepts the terms: the legal date and the app
 * version. A new install starts without it, and an update or a change of the legal page
 * no longer matches it, so the terms show once more and can never be forgotten.
 */
export const termsToken = () => `${LEGAL.version}+${APP.version}`;

/**
 * Words a nickname may not contain (insults, slurs, obscenities; English and German).
 * Such a name becomes "Player" (`cleanName` in `src/game/state.js`). Kept short and
 * unambiguous, so real names are never caught; photos are filtered by their owners (No /
 * Yes) and by the report button.
 */
export const BLOCKED_WORDS = [
  'fuck', 'shit', 'cunt', 'bitch', 'whore', 'slut', 'nigger', 'nigga', 'faggot', 'retard', 'hitler', 'porn',
  'fick', 'scheiss', 'fotze', 'nutte', 'schlampe', 'wichser', 'arschloch', 'missgeburt', 'schwuchtel', 'kanake', 'spast',
];

/**
 * Store pages, shown on the website's invite page (the shared links and the QR code), so a
 * friend without the app can get it. `null` hides a store until its page is public: a
 * button to a "not found" page would be a dead end. Android's becomes `GOOGLE_PLAY` once
 * Google Play publishes the app. The website shows a change only after
 * `./scripts/deploy.sh production`.
 */
export const STORES = {
  android: null,
  ios: APP_STORE,
};

/**
 * Where a player writes a review on their own ("⭐ Rate the game" in "How to play",
 * `views/sheets.js`), by platform (`phone.platform`): on the iPhone the App Store's
 * write-review page (Apple's documented `action=write-review`), on Android the Google Play
 * page; null while that store has no public page (`STORES`) and in a plain browser.
 */
export function reviewLink(platform) {
  if (platform === 'ios') return STORES.ios ? `${STORES.ios}?action=write-review` : null;
  if (platform === 'android') return STORES.android;
  return null;
}

/**
 * Avatars a player can pick: a curated set, so every group finds different ones (the picker
 * shows them in a new random order each time it opens, `views/sheets.js`). Every one is a
 * single emoji character of Unicode Emoji 12.0 or older, the newest that Android 10 (the
 * oldest Android the app supports) can draw; iOS 15.4 draws up to 14.0. Each looks clearly
 * different from the others. Left out on purpose: people and hands (skin tones, genders),
 * flags, anything religious, political, sexual, violent, alcohol or drug related, and the
 * emojis that already mean something in the app (the REACTIONS, 👑 the host, 📷 Show
 * again). The order sets each avatar's colour (`colourOf` in `web/js/ui.js`).
 */
export const EMOJIS = [
  '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔', '🐧', '🐦', '🦆', '🦅',
  '🦉', '🦇', '🐺', '🐴', '🦄', '🐝', '🐛', '🦋', '🐌', '🐞', '🐢', '🐍', '🦎', '🦖', '🦕', '🐙', '🦞', '🦀', '🐠', '🐬',
  '🐳', '🦈', '🐊', '🦓', '🦍', '🐘', '🦛', '🦏', '🦒', '🦘', '🦙', '🦚', '🦜', '🦢', '🦩', '🦝', '🦦', '🦥', '🦔', '🐲',
  '👻', '👽', '👾', '🤖', '🎃', '😎', '🤓', '🤠', '🥳', '🍕', '🍔', '🍟', '🌭', '🌮', '🍩', '🍪', '🧁', '🍦', '🍭', '🍿',
  '🥨', '🥐', '🥑', '🍉', '🍓', '🍒', '🍍', '🥥', '🍄', '🧀', '🧇', '🍣', '🌵', '🌴', '🌲', '🌻', '🌸', '🍀', '🌈', '⭐',
  '🌙', '🌞', '⚡', '🌊', '🪐', '🌋', '⛄', '🎸', '🎺', '🥁', '🎹', '🎧', '🎮', '🎲', '🧩', '🎯', '⚽', '🏀', '🎾', '🏓',
  '🛹', '🚀', '🛸', '🚗', '⛵', '🎈', '🎁', '🏆', '💎', '🔮', '🎨', '💡', '🧲', '🪁', '🧸', '🧊', '🎪',
];

/**
 * Reactions everyone can send on the reveal, the leaderboard and the end screen, most used
 * first (the row pages to the rest). The room passes on only these. Like the avatars, each
 * is a single emoji of Emoji 12.0 or older, so every supported phone can draw it.
 */
export const REACTIONS = ['😂', '🙈', '🔥', '🤯', '👀', '😳', '😩', '🤭', '🧐', '🎉'];

/** The photo effects a round can use; "mix" draws one of these per round. */
export const EFFECTS = ['classic', 'blur', 'zoom', 'pixel'];

/**
 * The host's game settings, in the order the settings sheet shows them. `options` are
 * [value, label] pairs; `0` means "no limit" for rounds and time. `help` (for every
 * setting that is not obvious) is what the "?" next to it explains: short lines of
 * [which options, what they mean in practice], in words a grandma understands.
 */
export const SETTINGS = [
  // Square numbers only: the photo choice shows them as a square grid (2 x 2 to 5 x 5).
  { key: 'photos', label: 'Photos per player', default: 16, options: [[4, '4'], [9, '9'], [16, '16'], [25, '25']] },
  {
    // Applied on each player's phone while it picks (`web/js/photos.js`); the server only
    // keeps the value. "Full of text" is LIMITS.textLines lines or more (`web/js/textcheck.js`).
    key: 'filter', label: 'Which photos', default: 'little-text',
    options: [['all', 'All'], ['little-text', 'Little text'], ['no-screenshots', 'No screenshots']],
    help: [
      ['All', 'Any photo, screenshots too.'],
      ['Little text', 'No photos full of text, like chats or emails.'],
      ['No screenshots', 'No screenshots, and no photos full of text.'],
    ],
  },
  {
    key: 'rounds', label: 'Rounds', default: 15,
    options: [[5, '5'], [10, '10'], [15, '15'], [20, '20'], [30, '30'], [0, 'All']],
    help: [['5 to 30', 'The game ends after this many photos.'], ['All', 'Every photo in the game is shown once.']],
  },
  {
    key: 'time', label: 'Time per photo', default: 10,
    options: [[5, '5 s'], [10, '10 s'], [15, '15 s'], [20, '20 s'], [30, '30 s'], [0, '∞']],
    help: [['5 s to 30 s', 'How long everyone has to answer.'], ['∞', 'No clock. The photo stays until everyone has answered.']],
  },
  {
    key: 'mode', label: 'Mode', default: 'classic',
    options: [['classic', 'Classic'], ['blur', 'Blur'], ['zoom', 'Zoom'], ['pixel', 'Pixel'], ['mix', 'Mix']],
    help: [
      ['Classic', 'The photo shows right away.'],
      ['Blur', 'It starts blurry and gets sharp.'],
      ['Zoom', 'It starts very close and zooms out.'],
      ['Pixel', 'It starts in big blocks and gets clear.'],
      ['Mix', 'A different one for every photo.'],
    ],
  },
  {
    key: 'points', label: 'Points', default: 'speed', options: [['speed', 'Speed bonus'], ['fixed', 'Fixed']],
    help: [['Speed bonus', 'Right and fast gets the most points.'], ['Fixed', 'Every right answer gets the same points.']],
  },
  {
    key: 'answers', label: 'Answers', default: 0, options: [[0, 'All players'], [4, 'Only 4']],
    help: [['All players', 'You can pick anyone in the game.'], ['Only 4', 'You pick from 4 names. Easier in big groups.']],
  },
  {
    key: 'streak', label: 'Streak bonus', default: true, options: [[true, 'On'], [false, 'Off']],
    help: [['On', 'Right several times in a row? You get extra points.'], ['Off', 'No extra points.']],
  },
  {
    // The share of the points a right guess on one's own photo earns (the owner always
    // knows it). The answer still counts as right for the streak and the reveal.
    key: 'own', label: 'Own photo', default: 80, options: [[80, 'Fewer points'], [0, 'No points'], [100, 'Full points']],
    help: [
      ['Fewer points', 'Right on your own photo: 20% fewer points.'],
      ['No points', 'Your own photo never gives points.'],
      ['Full points', 'Your own photo counts like any other.'],
    ],
  },
  {
    // How many of each player's photos come up when not every photo is played (`src/game/plan.js`).
    // The key stays `fair` (true: Balanced), so stored settings and older apps keep working.
    key: 'fair', label: 'Photo mix', default: true, options: [[true, 'Balanced'], [false, 'Random']],
    help: [['Balanced', 'Everyone’s photos come up, some a bit more than others.'], ['Random', 'Pure chance: some come up a lot, others hardly.']],
  },
  {
    key: 'auto', label: 'Next round', default: true, options: [[true, 'Automatic'], [false, 'Host taps']],
    help: [['Automatic', 'The next photo comes by itself.'], ['Host taps', 'The host decides when the next photo comes.']],
  },
];

export const LIMITS = {
  minPlayers: 2,
  /**
   * The most players a game takes; the room refuses anyone beyond (`CLOSE.full`). The
   * guessing screen's cards, the lobby's pills and the leaderboard are laid out for up to
   * this many on a 360 px phone, and a full room's photos stay small for the free plan's
   * storage. The store description is built from it and `minPlayers`; the README says
   * "2 to 16 players", and the test players' guide (docs/guides/demo-players.md) 16 and
   * "1 to 15" (the test players fill a game up to it, `scripts/helpers/demo-players.mjs`).
   */
  maxPlayers: 16,
  nameMax: 16,
  codeLength: 4,
  /** Room code characters: no 0/O, 1/I/L, so a code read aloud is never ambiguous. */
  codeAlphabet: 'ABCDEFGHJKMNPQRSTUVWXYZ23456789',
  /** Longest side of a photo after the phone shrinks it, before it may be uploaded. */
  photoMaxSide: 1080,
  /** JPEG quality the phone encodes with (0 to 1). */
  photoQuality: 0.75,
  /**
   * Longest side of the previews the phone hands over for choosing (they never leave the
   * phone). The text check's limits and its test images are made for exactly this size.
   */
  previewSide: 480,
  previewQuality: 0.7,
  /** A photo with this many lines of text or more counts as full of text ("Which photos"). */
  textLines: 6,
  /**
   * The phone's bucket of checked previews, filled in the background whenever the app may
   * read photos and no game runs, so a set, "No" and a swap never wait (`web/js/photos.js`):
   * about 10 MB of small JPEGs. Only the next set (the front of the bucket) also gets its
   * big versions ahead, so holding a photo is sharp at once and "Yes" sends at once.
   */
  bucketPreviews: 250,
  /**
   * How many sets of previews the bucket keeps ready beyond the one on screen, refilled at
   * once after every "No" (next to the big versions of the set on screen, never behind
   * them), so "No" is instant even when tapped again and again.
   */
  readySets: 2,
  /**
   * "Photo mix: Balanced": each player's photos come up between 60% and 140% of an equal
   * share of the rounds (rounded; 15 rounds and 4 players: 2 to 5 each), so counting whose
   * photos were shown never tells whose comes next (`balancedRange`).
   */
  balancedSpread: 0.4,
  /**
   * How many single photos a player may swap in one set (tap a photo: its tile shows how
   * many are left as it turns, one digit at most); a new set starts over. Each swap takes the
   * bucket's next preview, which waits there already (`web/js/photos.js`), so none waits.
   */
  swapsPerSet: 10,
  /** Largest accepted JPEG. A Durable Object's SQLite row holds at most 2 MB. */
  photoMaxBytes: 1_500_000,
  /** Largest WebSocket message the room accepts from an app (all of them are tiny). */
  messageMaxBytes: 2048,
  /**
   * How many games a phone keeps its player key for (`web/js/store.js`): coming back to one
   * of them makes the same player again, and the host's block of this phone holds there for as
   * long as the game exists (only reinstalling the app gets around it). A code and a random
   * key each; bounded, so a phone never collects keys without end.
   */
  keptGames: 20,
};

/**
 * "Photo mix: Balanced": how many of one owner's photos a game of `count` rounds with
 * `owners` players who brought photos plays, at least and at most (LIMITS.balancedSpread).
 * The one formula both sides use: the room picks each player's photos within it
 * (`src/game/plan.js`), and on "Yes" a phone sends no more than the most (`web/js/main.js`).
 */
export function balancedRange(count, owners) {
  const share = count / owners;
  return { low: Math.round(share * (1 - LIMITS.balancedSpread)), high: Math.round(share * (1 + LIMITS.balancedSpread)) };
}

/**
 * The leaderboard's story (`web/js/board.js`: the points counted into the totals, the rows
 * overtaking, the medal flying to the leader) takes this long on every phone, and the game
 * goes on this long after it ends. The room's board time is the two together, so the
 * pause after the story is the same on every phone and every table.
 */
const BOARD_STORY_MS = 4000;
const BOARD_REST_MS = 1500;

/** All durations in milliseconds. The server owns every timer; apps only display them. */
export const TIMING = {
  /** The 3-2-1 before the first round, once every phone holds its photo (`src/game/rules.js`, the start). */
  countdownMs: 3000,
  /**
   * Longest wait for every phone to hold the photo of the round about to start: before the
   * 3-2-1 (the start), when round 1 shows, and after a leaderboard's time is up. Every phone
   * loads the whole game's photos from the deal on, in play order (`web/js/upcoming.js`), so
   * the room only waits for a phone far behind; that one catches up while the others play.
   */
  loadMaxMs: 6000,
  /** Extra time after the answer timer, for answers still on the wire. */
  answerGraceMs: 1500,
  /**
   * How long the reveal (green and red cards) stays before the leaderboard, plus what its
   * streak story needs when a streak earned a bonus (`streakExtraMs`).
   */
  revealMs: 3500,
  /** The reveal lasts this much longer for every step of a streak beyond the third, at most `streakExtraMaxMs`. */
  streakExtraStepMs: 400,
  streakExtraMaxMs: 1500,
  /** How long the story of the leaderboard takes (`web/js/board.js` ends exactly then, the pause after it starts). */
  boardStoryMs: BOARD_STORY_MS,
  /** How long the game waits after the story ends, before the next round. */
  boardRestMs: BOARD_REST_MS,
  /** How long the leaderboard stays when "Next round" is automatic: its story, then the rest (paused while someone holds "Show again"). */
  boardMs: BOARD_STORY_MS + BOARD_REST_MS,
  /**
   * The leaderboard's last second before the next photo: the reactions fade away and take no
   * taps (`web/js/main.js`), because the next round's answer cards appear where they sit and
   * a finger still tapping emojis would pick a name by accident. With automatic rounds it is
   * the end of the rest (`boardMs` stays as it is, so the game's rhythm does not change);
   * when the host decides, their "Next" starts it (`rules.js` `next`). At most the rest, so
   * the story always ends before it.
   */
  boardEndMs: 1000,
  /** A "Show again" hold ends by itself this long after the app last renewed it (a lost connection). */
  peekHoldMs: 2500,
  /**
   * A flagged photo is hidden from the others and the round waits while its flagger decides
   * (Delete or Cancel), at most this long: then it is deleted, as if Delete was tapped. So
   * nobody can stop a game, and a flagged photo never comes back by itself.
   */
  flagMs: 15000,
  /** How often an app renews a "Show again" hold while the finger stays down. */
  peekRenewMs: 1000,
  /** Speed points with an unlimited timer are measured against this time. */
  untimedReferenceMs: 20000,
  /** How long effects run with an unlimited timer. */
  untimedEffectMs: 15000,
  /** Effects finish at this share of the answer time. */
  effectShare: 0.85,
  /** During a game, a host offline this long hands the role to the next connected player. */
  hostGraceMs: 8000,
  /**
   * A room with no activity for this long is deleted with everything in it. Until then its
   * code keeps working, even when everyone left, so the same group can play again the next
   * morning (the privacy policy promises this upper limit).
   */
  roomIdleMs: 24 * 60 * 60 * 1000,
  /** Apps ping this often; the room answers without waking up. */
  pingMs: 15000,
  /** A socket without a ping for this long is treated as gone. */
  socketStaleMs: 45000,
  /** While sockets are open, the room checks for stale ones this often. */
  sweepMs: 30000,
  /** Longest wait for one game photo from the server, before the phone counts it as failed. */
  photoFetchMs: 20000,
  /** Longest wait for the phone to hand over one photo (an iCloud original may download). */
  photoPickMs: 20000,
  /**
   * Longest wait for the phone to hand over a batch of previews: a few seconds of work on
   * the phone, plus up to two previews fetched from iCloud (`previewCloudMs` each).
   */
  previewMs: 15000,
  /** Longest wait for one preview the iPhone keeps only in iCloud, so every photo can come up. */
  previewCloudMs: 4000,
};

/**
 * How much longer the reveal lasts when a right answer earned a streak bonus: the story of a
 * streak (`web/js/streak.js`) takes longer the longer the streak is, and every phone stays
 * on the reveal until the longest one is told. `streak` is the longest streak of the round
 * that earned a bonus; a streak of 3 or less fits the reveal's own time. The story's length
 * is held within this by `test/unit/streak.test.js`.
 */
export function streakExtraMs(streak) {
  return Math.min(TIMING.streakExtraMaxMs, Math.max(0, streak - 3) * TIMING.streakExtraStepMs);
}

/** Points: a right answer earns min..max by speed (or `fixed`), plus a streak bonus. */
export const SCORING = {
  min: 500,
  max: 1000,
  fixed: 1000,
  streakStep: 100,
  streakMax: 500,
};

/**
 * What a streak of `streak` right answers in a row adds to the points of its last answer
 * (before the "Own photo" share): `SCORING.streakStep` for every answer beyond the first, at
 * most `SCORING.streakMax`, nothing for a streak of 1. The one formula both sides use: the
 * room scores with it (`src/game/score.js`), and the app builds the streak's story from its
 * steps (`web/js/streak.js`).
 */
export const streakBonus = (streak) => (streak > 1 ? Math.min(SCORING.streakMax, (streak - 1) * SCORING.streakStep) : 0);

export const SETTINGS_DEFAULTS = Object.freeze(Object.fromEntries(SETTINGS.map((s) => [s.key, s.default])));

/** Returns `value` if it is one of the setting's options, else `undefined`. */
export function normalizeSetting(key, value) {
  const setting = SETTINGS.find((s) => s.key === key);
  if (!setting) return undefined;
  return setting.options.some(([v]) => v === value) ? value : undefined;
}

/** Whether `value` is a well-formed room code (it may still name no running room). */
export function isRoomCode(value) {
  return typeof value === 'string' && value.length === LIMITS.codeLength && [...value].every((c) => LIMITS.codeAlphabet.includes(c));
}

/**
 * Whether `value` is a well-formed player key: a phone's secret identity in one game, made by
 * the app (`keyFor` in `web/js/store.js`) and checked by the room on every hello and upload
 * (`src/room.js`, `bearerKey` in `src/http.js`). The phone also drops a saved key that fails
 * it, so both sides must agree on it. Wider than what the app makes now, so the keys older
 * apps made (letters of both cases, digits, `-` and `_`) still count.
 */
export function isPlayerKey(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(value);
}

/** A complete, valid settings object: every unknown or invalid value becomes the default. */
export function normalizeSettings(input) {
  const source = input && typeof input === 'object' ? input : {};
  const out = {};
  for (const s of SETTINGS) {
    const v = normalizeSetting(s.key, source[s.key]);
    out[s.key] = v === undefined ? s.default : v;
  }
  return out;
}

/**
 * The four ways most groups play, offered when a game is created ("New game",
 * `web/js/views/newgame.js`), in the order of the modes. A preset is a complete set of
 * settings: picking one replaces them all, and the settings sheet ("Custom") fine-tunes from
 * there. The first one is the defaults; the three with an effect give 15 s, the time a photo
 * needs to turn clear and still leave a moment to guess. Mix stays in the settings.
 */
export const PRESETS = [
  { key: 'classic', icon: '📸', label: 'Classic', text: 'See the photo, guess whose it is.', settings: {} },
  { key: 'blur', icon: '👓', label: 'Blurred', text: 'Photos start blurry, then get sharp.', settings: { mode: 'blur', time: 15 } },
  { key: 'zoom', icon: '🔍', label: 'Zoomed', text: 'Photos start very close, then zoom out.', settings: { mode: 'zoom', time: 15 } },
  { key: 'pixel', icon: '👾', label: 'Pixelated', text: 'Photos start in big pixels, then get sharp.', settings: { mode: 'pixel', time: 15 } },
].map((p) => Object.freeze({ ...p, settings: Object.freeze(normalizeSettings({ ...SETTINGS_DEFAULTS, ...p.settings })) }));

/** The preset these settings are exactly, or null when they are custom. */
export function presetOf(settings) {
  return PRESETS.find((p) => SETTINGS.every((s) => p.settings[s.key] === settings[s.key])) || null;
}

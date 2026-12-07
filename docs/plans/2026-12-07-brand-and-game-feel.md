# A warm new look, a fairer round and more feel: version 1.0.13 (plan)

Status: planned on 7 December 2026 on the branch `feat/brand-and-feel` (from `main` at
946c1c3, app 1.0.12). Each commit's status line in section 6 says how far it is.

## Operator handoff

What only the operator can do, and what is worth knowing, kept up to date with every commit.

**Done**
- The warm colours and the sticker logo (commit 2): every screen, the icons and launch screens
  of both apps, the store icons and the Android banner are drawn again and committed.
- A fairer round (commit 3): the cards in join order, a count of people instead of names,
  removing on the leaderboard.
- The emoji pause (commit 4): the leaderboard's last second is quiet; the host's Next starts it.
- New game and the lobby (commit 5): Classic, Blurred, Pixelated and the Custom pill, 10 swaps,
  a big Ready with a small Change.
- Stronger, shorter vibrations (commit 6): a new photo is a heavy thud, the verdict heavier,
  a streak's tower climbs from a light tap to double hits within five blocks.
- The opening (commit 7): every start of the app, WHO SHOT IT ? grows out of the launch
  screen's logo; a tap skips it.
- Version 1.0.13 (commit 8): the What's New (also TestFlight's "What to Test"), the store
  screenshots drawn again from the new look, and a last pass over the docs.

**To do by hand**
- After the last commit: merge into `main`, then the staging release, on the operator's go
  (section 4, Releasing).
- On a real iPhone (TestFlight) and an Android phone: the strength of the vibrations (a
  browser cannot feel them), and the opening right after the launch screen (the iPhone's
  should continue it without a jump).

## 1. What the operator asked for (verbatim)

> There should be a period where the emoji buttons are not usable before the next round starts. They should simply be disabled or even be gone simply.
>
> If possible, the user buttons where users should click on who shot the image, they should stay at their position and not be scrambled every new round the users receive an image. This is a very simple change. They should simply be fixed at this point, of course. And when a user is removed or they of course need to change to account for that, but then they should not change anymore as well.
>
> The tricky game mode should say pixelated, not be mixed, also there should be a blurred mode. They should have well fitting emoji icons, as they have now. The custom button should not look like a mode anymore. INstead it should be highlighted more (maybe using the blue highlight color thats centralised in combination with maybe black font in that case?). IT should be smaller (fit content width, height shorter) and attached to the right, below the proposed modes. The functionality should not change. Classic should also be highlighted better, maybe beeing brighter or using some dark version of a highlight color. This is only visual changes.
>
> Das Haptic Feedback soll noch ein bisschen verstärkt werden. Vor allem für zum Beispiel die Streaks and when the next image pops up. IN the start animation (3,2,1 view), it should not be changed. make sure its noticable but not to intence. Prefer short, more intense over longer, less intense ones. Dont change too much. Regarding the streaks, this should get more intense quicker and up to a higher intensity. Make sure to figure out how such tension creating haptic feedback works with such streaks.
>
> Users should not see which users already selected the person they believe shot the image. It should instead simply count up in a nice way, that is subtle and well made. The issue was that user could see which people voted first which potentially reveiled who made the photo.
>
> Users should be able to change more images. Like right now, you can click on a single image and flip it. This should be up to 10 flips possible.
>
> The change button should become a purple background (central color system). Make sure it looks good and makes sense visually. It should not be much bigger. INstead, the ready indicator should get bigger.
>
> There should be a well made animation with the words: WHO / SHOT / IT / ? Popping into the screen alongside a well made other animation that is perfectly fitting here and matches the photo theme, like related to cameras, taking pictures or asking questions in the combination of this. The animation should print in the users heads how the game is called. It should be every time someone opens the app (after really closing it of course, not just the mobile version of a standby). This is a really common thing actually, maybe I just describe this weirdly. It should be well designed, yellow on black.
>
> The background of the app should actually be black. The second highlight color should be a more red tone instead of purple. I say purple everywhere here but instead I mean this. This also means updating the central color scheme so everything that uses the generic purple should then use the red color. The green color usef for the green elements should also be less turquise and more light green. Overall this should resolve in this sort of branding that looks special and really matches. The background should become really dark brown (not really a red brown).

The answers to the questions (three rounds, each with a picture of the proposal):
- Colours, first round: "Except the red, I propose should be an orange instead. Also, there
  should maybe be another orange color, completing the triple of yellow or light orange and
  dark orange. It should not look neon-like, and I generally dislike the gradient background
  and the logo. [...] The start button can be yellow, and the no button can be orange. [...]
  The custom button also looks very ugly. Make sure everything is well made and premium and
  elegant."
- Colours, second round: "Yes, build it like this and also update the logo. [...] there should
  additionally be a red color for everything that is actually red and not amber [...] the
  wrong answer should be red. Also, blocking users should be red, and so on. But the amber
  should still be used if it makes sense." The split into red, orange and dark orange
  (section 3): "Yes, this split".
- The yellow: "The Y2 yellow makes sense. Just make sure the orange is a bit darker and the
  dark orange aswell. The red should be more poppy and less fade/purple-isch."
- Custom: the small pill in an orange tint.
- The logo: the "sticker" (a chunky "?" in a camera viewfinder), the icon on the yellow with
  a cream "?" and a dark edge; "the questionmark on the dark background should have a white
  border and a black inside".
- The answer counter: "The dots are fine. Including text besides it is unnecessary. The dots
  should be replaced by player icons that are really simple in shape."
- Removing a player during a game: "On the leaderboard".
- The emoji pause when the host decides: "Next starts the same pause, just make sure the
  timing is not adapted. I mean this in a sense of the general game rythm."

## 2. How it is today

- **Colours** (`styles/app.css`, `@theme`): a dark blue (`navy` #15121f) with violet and blue
  glows behind every screen (`bg-page`), the yellow, a coral for main buttons, a lilac for
  "No →", a violet for the top streak tier and the reveal's timer, a red for wrong and
  destructive, a turquoise green. The icon (`web/icons/icon.svg`) is a violet gradient behind
  three photo cards; it is the source of every icon, the launch screens, the favicon, the logo
  on the start screen and the store graphics (`scripts/helpers/app-assets.mjs`).
- **The answer cards** come in a new random order every round (`answerOptions` in
  `src/game/rules.js`).
- **Who has answered**: the view sends the ids of the players who answered, in the order they
  did (`round.answered`, `src/game/view.js`), and the app shows them as avatars under the cards
  (`dots` in `web/js/views/game.js`). Whoever answers first is visible to everyone: the owner
  of a photo often answers first, which gives them away. These avatars are also the only place
  during a round where a player can be tapped to remove them.
- **The emoji row** on the leaderboard sits where the answer cards appear next; a finger still
  tapping emojis when the next photo comes can tap a name. When the host decides, Next starts
  the next round at once.
- **New game**: Classic (📸), Tricky (🌀, a random effect each round) and Custom, all three
  as big cards. The lobby's "Change" is a quiet text link under a small "✓ Ready".
- **Swaps**: 3 per set (`LIMITS.swapsPerSet`).
- **Vibrations** (`web/js/phone.js`, through Capacitor's Haptics): `tap` (light), `yes`
  (medium), `no` (two medium), `count` (a 120 ms buzz, the 3-2-1), `land` (heavy). A new photo
  is a light tap; a streak's tower blocks go light for the first 3, medium for 4 and 5, heavy
  from 6 (`FEELS` in `web/js/streak.js`).
- **Opening**: the native launch screen (the icon on dark blue), then straight into the app.

## 3. The design

### Colours (the one theme in `styles/app.css`)

Chosen together with the operator from rendered previews. Flat: no gradient behind any
screen. Every coloured button carries the background colour as its text.

| Token | Colour | Role |
|---|---|---|
| `stage` | #070503 | behind photos, the darkest |
| `dark` (was `navy`) | #100b07 | the background: near-black with a warm brown tint; text on coloured buttons |
| `sheet` | #1c140e | sheets |
| `card` | #221a13 | cards, rows |
| `raised` | #30251d | quiet buttons, fields |
| `line` / `line-strong` | #3b3027 / #63554a | lines, empty states |
| `picked` | #4e3507 | a chosen card: dark gold, with the yellow border |
| `ink` / `muted` / `hint` | #f7f3ea / #b6a898 / #827568 | text, quiet text, placeholders |
| `yellow` | #ffb500 | main colour: Start game, Create game, the code, points, the title |
| `orange` | #ef7f16 | second colour: No →, Join, Change, Custom (tinted) |
| `ember` | #dc5905 | heat and hurry: the end of the answer timer, the 7+ streak tier, warnings |
| `red` / `red-dark` | #ff392d / #4a1a14 | wrong and final: ✗, no answer, Block, Leave, Delete photo, offline, a refused swap |
| `green` / `green-dark` | #91df7f / #20341b | Yes, right ✓, points won |
| `warning` / `warning-ink` | #3f2313 / #f6c6a0 | the banner (connection lost, an old app) |

`coral`, `lilac`, `violet`, `blue`, `glow-violet` and `glow-blue` go. The player colours
(`p0` to `p11`), `white`, `silver` and `bronze` stay. Streak tiers: 2 yellow, 4 orange,
7 ember, 10 `p0`, 15 `p8`. The answer timer runs from ember through yellow to green; the
reveal's timer is quiet (`hint` to `muted`).

### The logo

One file, `web/icons/icon.svg`, one drawing in two colourings:
- **The icon** (app icons, store icons, favicon): the yellow, the four corners of a camera
  viewfinder in the dark colour, and a chunky cream "?" with a dark edge and a hard shadow,
  a little askew, like a sticker.
- **On dark** (the start screen's logo, both launch screens, the opening's first frame): the
  corners in yellow, the "?" black with a white edge. The SVG holds this as a second view
  (`icon.svg#logo`), drawn from the same shapes with other colours, so the shapes exist once.
- No gradients anywhere: the store screenshots' background, the Android banner and the icon
  are flat.

### A fairer round

- **The answer cards keep their places:** the room orders them by when the players joined,
  not at random. A removed player's card disappears and the others close up, then stay. With
  "Only 4", the four names of a round keep that same order.
- **A count, not names:** the view sends how many have answered (`round.answers`), never who
  or in which order. Under the cards, one simple person icon per player who can answer; they
  fill in yellow from the left as answers come in, the newest with a small pop. No text (the
  screen reader hears "2 of 5 have answered").
- **Removing during a game moves to the leaderboard:** its avatars are the tap targets, as in
  the lobby (the host: anyone; everyone else: a player who is offline, shown with the red
  ring). The round itself never waits for an offline player, so nothing is lost by removing
  between photos.

### The emoji pause

The leaderboard's last second (`TIMING.boardEndMs`, 1 s) is quiet: the emoji row fades away
(its space stays, so nothing moves) and takes no taps, and it stays away while the board
waits for slow phones. With automatic rounds this second is part of the board's 5.5 s, so
the rhythm of the game does not change. When the host decides, Next starts this same last
second for everyone, and the next photo comes 1 s after the tap.

### New game and the lobby

- Modes: **Classic** 📸, **Blurred** 👓 ("Photos start blurry, then get sharp.") and
  **Pixelated** 👾 ("Photos start in big pixels, then get sharp."), both with 15 s like Tricky
  had. Zoom and Mix stay in the settings.
- **Custom** is a small pill under the modes, on the right: "⚙️ Custom ›" in orange on an
  orange tint; a yellow ring when the settings match no mode. It opens the settings as before.
- The chosen mode's card turns dark gold with the yellow border.
- **10 swaps** per set.
- **Ready:** "✓ Ready" big in green; "Change" a small orange pill under it.

### Vibrations

Short and stronger, the 3-2-1 untouched (`web/js/phone.js`):

| Kind | Before | After | Used for |
|---|---|---|---|
| `tap` | light | light | a swap, podium ticks, fireworks, the first tower block |
| `firm` | (new) | medium | the second tower block |
| `yes` | medium | heavy | a right guess, third place |
| `no` | two medium, 150 ms apart | two heavy, 110 ms apart | a wrong guess, a refused swap |
| `count` | 120 ms buzz | 120 ms buzz | the 3-2-1, the winner's orb |
| `land` | heavy | heavy | a new photo (was light), podium 2nd and 1st, FINAL ROUND, tower blocks 3 and 4 |
| `peak` | (new) | two heavy, 45 ms apart | tower blocks 5 and up, the streak bonus arriving |

How tension builds (Apple's guidance on haptics and common practice in games): the strength
climbs with the tower and the beats come faster (the tower's gaps already shorten), the
strongest hit is kept for the climax, and every vibration matches what is seen. So a streak
climbs light, medium, heavy within its first three blocks (before: six) and goes above a
single heavy hit with double hits from the fifth block; the bonus arriving is the peak.
Everything stays an impact (a few milliseconds), never a long buzz.

Note (7 December 2026, while building commit 6): three changes to the table above.
- **`peak` is 90 ms apart, not 45:** on Android, Capacitor's Haptics plays an impact as a
  short vibration (a heavy one 60 ms, `HapticsImpactType.java` in the pinned 8.0.2) and a new
  one cuts off the one still running, so two hits 45 ms apart would be one ~105 ms buzz there,
  close to the 3-2-1's. 90 ms leaves a gap on both phones and is still quick.
- **`no` keeps its 150 ms, with heavy hits:** at 110 ms it would feel almost like `peak` on
  Android; 150 ms stays clearly slower, and is what players know already.
- **`yes` is only "my guess was right":** third place and the leaderboard's medal take the new
  `firm` (as before), so the podium still builds (firm, heavy, heavy with the fireworks) and
  each kind keeps one meaning.

### The opening

Every cold start of the app (not the website, not a return from the background): the launch
screen shows the logo on dark, and the opening grows out of it (about 2 s, yellow on black):
the viewfinder's corners spread to frame the screen, a shutter click (a short flash and a
light tap), WHO, SHOT and IT stamp in one after the other (a light tap each), and the sticker
"?" drops in with a heavy tap; then it fades into the app. A tap skips it. With Reduce Motion
the final frame shows for a moment without movement or vibration. It covers the app while it
starts (the app works underneath), so it costs no waiting.

## 4. Things to pay attention to

- **Old apps on the new server:** 1.0.12 reads `round.answered`, which is gone: its avatars
  under the cards all stay dashed (nothing breaks, it only shows nobody answered). The new
  field has a new name (`answers`), so an old app never reads a number where it expects a
  list. The minimum can stay 1.0.12; `--newest ios=1.0.13` offers the update.
- **A new app on an old server** (staging before its deploy): no count (the icons stay
  empty), shuffled cards, an instant Next. Nothing breaks.
- **Saved rooms** need no change: the order of the cards and the board's last second are made
  when a round starts and when Next is tapped.
- **Releasing** (on the operator's go, both critical): the app first
  (`./scripts/release-apps.sh staging ios`, TestFlight), then `./scripts/deploy.sh staging
  --newest ios=1.0.13`.
- **Store page:** the new icon and screenshots reach the App Store only with the next
  production release (they are drawn and committed now).

## 5. Not part of this plan

- Production (its own release, the operator's release-1.13 plan).
- Changing the player colours or the podium's silver and bronze.
- The Android app's system splash on Android 12 and newer (it shows the icon as Android draws
  it; nothing of ours to change).

## 6. Commits

### Commit 1: docs: this plan

Status: done (7 December 2026).

### Commit 2: the warm colours and the sticker logo

`styles/app.css` (the theme above, no gradient), every view and helper that names a colour
(`web/js/`, `web/index.html` and its theme colour, `web/legal.html` if it names one), the
streak tiers, the tower's fills, the fireworks, the timers, `web/icons/icon.svg` (the logo
with its `#logo` view), `scripts/helpers/app-assets.mjs` (launch screens on dark with the
logo; a flat Android banner; then run: the native icons, launch screens and store icons),
`scripts/helpers/store-images.mjs` (a flat background), `drafts/` (the theme names),
`test/unit/config.test.js`, AGENTS.md, README.

Status: done (7 December 2026). `./scripts/test.sh` passes. Its first run failed once on
the phone-speed limit for "No" (one of twenty at 284 ms, the limit is 250 ms, the others
5 to 64 ms); the run after it passed with 114 ms at most. That is the test machine's noise,
not this commit (it only changes colours and drops the page's fixed gradient, which makes
painting cheaper).

### Commit 3: a fairer round: fixed answer cards, a count instead of names, removing on the leaderboard

`src/game/rules.js` (`answerOptions` in join order), `src/game/view.js` (`answers`),
`web/js/views/game.js` (the person icons), `web/js/ui.js` (the icon), `web/js/views/board.js`
(removable avatars with the offline ring), tests (rules, view, e2e), README.

Status: done (7 December 2026). The person is drawn in `views/game.js`, its only screen (not
`ui.js`); the avatar's dashed "waiting" ring went with the old row, its only user. The
unit, integration and game tests pass; the phone-speed test's single "No" over its limit came
back once (351 ms) while the Mac carried a load average of 20 on 8 cores, the cause the
lobby plan already found (`2026-11-25-lobby-and-start.md`, decision log); this commit does
not touch the lobby.

### Commit 4: the emoji pause before the next photo

`web/shared/config.js` (`TIMING.boardEndMs`), `src/game/rules.js` (Next starts the board's
last second), `src/game/state.js` (the board's timer after Next), `web/js/main.js` (the row
fades and takes no taps), `web/js/ui.js`, `web/shared/api.js` (Next's meaning), tests.

Status: done (7 December 2026). The row's wrapper lives in `views/board.js` (not `ui.js`):
the end screen's reactions stay as they are. `./scripts/test.sh` passes; the phone-speed
test measured the automatic leaderboards at 5.5 s as before.

### Commit 5: new game and the lobby: Classic, Blurred, Pixelated, the Custom pill, 10 swaps, a big Ready

`web/shared/config.js` (`PRESETS`, `LIMITS.swapsPerSet`), `web/js/views/newgame.js`,
`web/js/views/lobby.js`, the store texts (`store/android_ios_listing.js`), README,
`scripts/helpers/store-images.mjs` (picks Pixelated), tests.

Status: done (7 December 2026). The small orange button is one component class, `pill` in
`styles/app.css` (Custom and Change share it; AGENTS.md and the README name it). The store's
New game caption no longer names zoom. `./scripts/test.sh` passes.

### Commit 6: stronger, shorter vibrations, and a streak that builds tension

`web/js/phone.js` (`HAPTICS`), `web/js/streak.js` (`FEELS`), `web/js/main.js` (a new photo
lands), `web/js/reveal.js`, `web/js/podium.js`, `web/js/board.js`, `web/js/sparks.js` (the
kinds they use), `drafts/kit` (the names of the vibrations), docs/apps.md, tests.

Status: done (7 December 2026), with the three changes noted under section 3, Vibrations.
The drafts use the kinds with the app's meanings too (a first photo is `land`, third place
and the medal `firm`), so a draft still plays what the app would. The browser tests check
the verdict as the first thing felt after answering, and FINAL ROUND at the moment it lands
(a new photo is a heavy thud now, so "the last thing felt" no longer proves either).
`./scripts/test.sh` passes; nothing native changed, but the strength is only felt on a
real phone (TestFlight).

### Commit 7: the opening: WHO SHOT IT ? in the viewfinder

`web/js/intro.js` (the story), `web/js/views/overlays.js` (its screen), `web/js/main.js` (once
per start, a tap skips), `web/index.html` (its root), `styles/app.css` (its animations),
tests (e2e: plays at start, a tap skips it, never on the website), README.

Status: done (7 December 2026). The story runs on the animation API (like the other stories),
so `styles/app.css` only gains the words' size (`--text-intro`). The opening needs the logo's
pieces alone, so `web/icons/icon.svg` gained two views from the same shapes (`#corner`,
`#sticker`; laid out like the logo they match `#logo` pixel for pixel). The display font is
preloaded, as the words come within a second of a start. The browser tests tap the opening
away (`skipOpening`) except in its own test. The final sequence: the logo held (0.14 s), its
"?" pops away while the corners spread to the screen's edges, the shutter clicks (a soft
flash, a light tap, 0.59 s), WHO, SHOT, IT stamped in (a light tap each), the "?" drops in
after IT (a heavy thud, 1.46 s), a fade at 1.95 s. The unit, integration and game tests pass;
two runs of the phone-speed test failed on machine load (load average 25 to 54 from other
apps), once a leaderboard measured 95 ms short, once the test fell behind the game's own
timers; neither touches the opening, which the test taps away first. The third run passed
in full (leaderboards 5.48 to 5.51 s).

### Commit 8: version 1.0.13 and what is new

`package.json`, `package-lock.json`, `web/shared/config.js` if it names the version,
`store/ios_listing.js` (What's New), the store screenshots drawn again
(`scripts/helpers/store-images.mjs`), README and docs (a last pass over every changed claim),
this plan's handoff.

Status: done (7 December 2026). The version is 1.0.13 in `package.json`, the lock file and
`APP.version`. The legal page and the privacy labels need no change: nothing new is stored,
sent or deleted, and the answer count shows the others less than before (the legal page's
"see your answers" stays true at the reveal). The demo-players guide lets the opening play at
the start of the App Review video.

## 7. Decision log

- **Colours chosen from pictures:** three rounds of rendered previews (screens, palette with
  roles, icons, the opening's frames); the operator's answers are in section 1. Contrast
  checked for every pair that carries text: ink on dark 17.7:1, red on dark 5.5:1, red on a
  card 4.8:1, dark text on yellow 11:1, on orange 7.2:1, on red 5.5:1, quiet text on a card
  7.4:1.
- **`navy` becomes `dark`:** a name that says the role, so it stays true whatever the colour;
  the yellow keeps its name. `ember` is the dark orange (heat and hurry), `red` stays the
  name of the wrong and final colour.
- **The streak's top tiers are player colours** (`p0`, a coral red, and `p8`, a pink), never
  the signal red: a red badge would read as "wrong".
- **The store screenshots and the Android banner are flat yellow with dark text**, like the
  icon itself, so the store page, the icon and the app read as one brand.
- **One logo file, two colourings:** the dark colouring is a second view of `icon.svg`, built
  from the same shapes, so the app, the launch screens and the icons can never drift apart.
- **The count's field is new** (`answers`, a number), not the old `answered` with another
  meaning: an old app would try to read a number as a list.
- **Join order for the cards:** the order everyone already knows from the lobby; it says
  nothing about whose photo it is. A random order fixed per game would do the same but needs
  saving; join order needs nothing.
- **The count fills from the left, not by seat:** a filled person never stands for a
  particular player, so the row says how many and nothing else. An older server sends no
  count, and the people simply stay empty.
- **Next waits the board's last second:** the same quiet second as with automatic rounds, so
  nobody taps a name by accident; nothing else about the timing changes.
- **After Next the board ends like an automatic one** (the same `transition`: the next round
  once every phone holds its photo): one way for a board to end, not two. Next counts from
  the moment the clock stopped when someone holds "Show again" (as an answer does), so the
  second runs in full after they let go. An automatic board ignores Next (no app shows it
  there).
- **`inert` on the row's wrapper is the quiet state:** it stops taps and focus, and Tailwind's
  `inert:` matches the attribute itself, so on iOS 15.4 (the oldest the app supports, before
  `inert` itself) the row still fades and takes no taps. A timer for the second's start,
  renewed with every paint, puts it on the room's clock like the timer bar.
- **One `pill` class for the small orange button:** Custom and Change are the same piece (a
  step aside from the main way), so it is defined once next to `btn` and `link`.
- **Ten swaps need nothing else:** each swap takes the bucket's next preview, and the bucket
  keeps LIMITS.readySets sets ready and refills at once, so ten swaps in a row never wait; the
  tile still shows the swaps left as one digit (9 after the first), pinned by
  `test/unit/config.test.js`.
- **A phone that remembered Tricky** (Mix, 15 s) now shows Custom chosen with those settings:
  nothing is lost, and one tap on a card picks a new way.
- **The opening is a button over everything, painted once per page load:** the page loads
  only on a cold start, so that is the whole rule; a tap anywhere skips it, and while it fades
  it lets taps through. Its first frame is built from the icon's own pieces at the launch
  screen's size, so there is no jump; it measures nothing that depends on the font.
- **Seven vibrations, each one meaning:** `yes` and `land` feel the same (a heavy hit) but
  say different things, so either can change alone. The new photo is heavy, not firm: it is
  the moment to be quick, and the operator asked for it especially.

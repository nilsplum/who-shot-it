# Who Shot It?

> A side project by Nils Plum. HiveDone UG (haftungsbeschränkt) is only its legal publisher (see the
> imprint); the game is not part of HiveDone's products. Contact: whoshotit.info@gmail.com

**The party game that lives in your camera roll.** Everyone at the table opens the app, and
the game deals each player a few random photos from their own phone. Then the fun starts:
one photo after another pops up on every screen, and everybody races to tap *whose phone it
came from*. Was the blurry 2 a.m. kebab Ana's? Is the 400th cat picture Ben's? Right and
fast scores the most, and every reveal is a story.

- **Free, no account.** Install, pick an emoji, play. 2 to 16 players.
- **Your photos, your call.** Don't like what you were dealt? Tap **No →** for new ones.
  Nothing leaves a phone before its owner taps **Yes**, and each photo is deleted right after
  its round.
- **Four ways to start, every option to tune:** Classic, Blurred, Zoomed or Pixelated,
  then photos per player, which photos (screenshots and photos full of text can stay out),
  rounds, time, points, streak bonus and more, each explained by a "?".

An iPhone and an Android app ([Capacitor](https://capacitorjs.com) around the game in
`web/`) and one server on Cloudflare's free plan: a Worker plus one Durable Object per game
room, stored in the EU.

## Quick start

| Command | What it does |
|---|---|
| `./scripts/setup.sh` | Installs the pinned dependencies and the test browser. Run once and after dependency changes. |
| `./scripts/test.sh` | All tests: unit + integration (inside the Workers runtime), then phone-sized browsers playing a full game with a stand-in photo library. `--no-e2e` skips the browsers. |
| `./scripts/dev.sh [android\|ios\|store\|drafts]` | The server locally at `http://localhost:8787`; with a platform also the app on a phone or emulator, loading the game live from this computer. `store`: both store pages as players will see them, at `http://localhost:8788`. `drafts`: pick a draft to try out in the browser, at `http://localhost:8789`. |
| `./scripts/deploy.sh staging\|production` | Checks, asks which app versions may play there (`--min`, `--newest ios=<version>`), runs every test, deploys the server to that environment on Cloudflare. Production only from a clean `main`, after typing "deploy to production". |
| `./scripts/release-apps.sh staging\|production [ios] [android]` | Runs every test, builds the signed apps for that environment's server and uploads them: staging to TestFlight (the only builds there) and Google Play's internal track, production to App Store Connect and Google Play's production track; `--submit` sends the production iPhone version to App Review (`--no-upload`: only build into `dist/`). `status`: which versions each server lets play, and where App Store Connect stands. |

Needs Node.js 22.12 or newer (`package.json`, `engines`); app builds need Android Studio
(Android) or a Mac with Xcode 26+ (iPhone), see [docs/apps.md](docs/apps.md).

## Release

**Three environments:** local (`./scripts/dev.sh`, the tests), **staging** (the test builds
and their own server, rooms and photos) and **production** (the store apps everyone
installs, the website). New work goes to staging first and to production once it is ready;
production keeps understanding every app version its version gate lets play. Every script that
reaches one names it, and production comes only from a clean `main`, after a typed
confirmation (`--confirm "<phrase>"` gives it in advance).

**Server** (one time: `npx wrangler login` on the machine you deploy from):
`./scripts/deploy.sh staging` or `./scripts/deploy.sh production`. It refuses while a
`TODO_OPERATOR:` value is left or the machine is not logged in, and deploys only if every
test passes. Keep Cloudflare's cookie-setting extras (Bot Fight Mode, Web Analytics, Zaraz)
off: the privacy policy promises no cookies and no analytics. Every deploy also sets that
server's **version gate**: the oldest app version that may create or join a game there
(older ones are asked to update) and, per platform, the newest one people can install (older
apps show a small "✨ Update"). It starts from what the live server serves (Enter keeps it),
and lives only there, never in the repo.

**Apps:** raise `"version"` in `package.json` and `APP.version` (a test keeps them equal), then
`./scripts/release-apps.sh staging` for TestFlight, and `./scripts/release-apps.sh
production --submit` for the stores (the same version: its build number says which
environment it is for). Once people can install it, `./scripts/deploy.sh <environment>
--newest ios=<version>`. Store setup and the first release by hand: [docs/apps.md](docs/apps.md);
everything the stores get (texts, images, form answers): `store/`.

**The servers' addresses** are `ENVIRONMENTS` in `web/shared/config.js` (and `wrangler.jsonc`;
a test keeps them in step): production `who-shot-it.<subdomain>.workers.dev`, staging
`who-shot-it-staging.<subdomain>.workers.dev`. A build talks to the one it was made for
(`web/js/environment.js`). The store apps have production's built in, so a move to a domain
needs a new app release, and the old address stays on until no installed app uses it.

## How it works

```
app (web/ inside Capacitor) ── HTTPS ──>  Worker (src/worker.js)  ──>  Room Durable Object (src/room.js)
   │  photos: native plugin              /api/* only; only the apps     one per room code, in the EU;
   │  (Phone), on the phone only         may call it (CORS)             SQLite: room state and photos
   └── WebSocket ────────────────────────────────────────────────────>
```

| Where | What |
|---|---|
| `web/shared/config.js` | **The single source of truth**: brand and app id, the servers' addresses and where their builds update, the version gate's rules, settings with their help and the presets, limits, timings, scoring, terms version. Used by the app and the server. |
| `web/shared/api.js` | Every path, socket message and close code, and the route parser both sides use. |
| `src/game/` | Pure game logic: `rules.js` (state machine and timers), `plan.js` (which photo when), `score.js`, `view.js` (what an app may see), `state.js` (room shape, name filter). No I/O, fully unit-tested. |
| `src/room.js` | The room: turns messages, uploads and its alarm into events, then persists, deletes unreferenced photos, broadcasts views and sets the next alarm. |
| `src/worker.js` | Creates rooms (EU only), checks who may call, forwards room requests. Everything else is the website from `web/`. |
| `styles/app.css` | The design: Tailwind's theme (every colour, with the near-black brown and the yellow as main colours; the type scale, fonts, animations) and the shared `screen`, `btn` and `link`. Built into `web/css/app.css` (git-ignored) by `wrangler dev`/`deploy` and the app release. |
| `web/js/` | The app: `main.js` (controller), `store.js` (what the phone remembers, such as its key for each recent game, and what the app knows while it runs), `views/` (screens and sheets as HTML strings with Tailwind classes; shared pieces in `ui.js`), `render.js` (repaints only changed parts), `connection.js` (socket with reconnect), `api.js` (the calls to the server besides the socket), `clock.js` (the server's clock, which every countdown runs on), `photos.js` (the photos to choose from, with a bucket of previews kept ready), `upcoming.js` (the game's photos, loaded ahead in play order), `loader.js` (the background workers, one per kind of work, for both), `textcheck.js` (counts lines of text on a preview), `environment.js` (which server a build talks to), `intro.js` (the opening on every start of the app: WHO SHOT IT ? growing out of the launch screen's logo), `nudge.js` (the last player the group waits for, and the comic bubble that teases them on the others' phones), `countdown.js` (keeps the 3-2-1's film leader on the room's clock), `effects.js` (the round's Blur, Zoom and Pixel), `reveal.js` (each round's reveal, step by step) and `streak.js` (a streak's tower on it), `board.js` (the leaderboard's entrance: who overtakes whom), `motion.js` (the stories' pauses, easings and frame loop), `podium.js` and `sparks.js` (the end screen's reveal, its sparks and fireworks), `review.js` (when to ask the phone for the store's own rating window), `qr.js` (the invite's QR code), `phone.js` (everything native). |
| `web/legal.html` | Imprint, privacy policy, terms, content reports, licences. |
| `store/` | Everything the stores get, named by who gets it (`android_ios_` both, `ios_`, `android_`): the listings and `images/`. `scripts/helpers/listing.mjs` is the one reader: the iOS upload, the image scripts and the preview (`./scripts/dev.sh store`) all use it, so the preview shows what both stores get. |
| `drafts/` | Screens and animations tried out before they go into the app, on phone-sized screens with the app's real views and theme; never shipped. How they work and how to make one: [drafts/README.md](drafts/README.md). |
| `android/`, `ios/` | The native projects; what is ours there: [docs/apps.md](docs/apps.md). |
| `test/` | `unit/`, `integration/` (Vitest in workerd), `e2e/` (Playwright, with a fake photo plugin and light bots that fill a table of 16; `speed.spec.js` plays a game on a phone slowed to phone speed and prints what players wait for). |

**A game's life.** Every start of the app opens with the name (a tap skips it). A new
player accepts the terms once (16+, only photos everyone in them
would be okay with); an app too old for its server is asked to update when it creates or
joins a game (one button to its store page). "Create game", pick Classic, Blurred, Zoomed or Pixelated (or tune the settings), "Start
game": a 4-letter code (no look-alike letters). Friends join with the code, a shared link
or the QR code. Each phone gets a random secret key for that game, so a closed app lands
back as the same player. The server alone runs phases, timers, scores and the host role:
lobby → start once everyone (at least two) said "Yes" (while one is left, a comic bubble
teases them on the others' phones; their Yes says START, and in a group's first game it asks
"Is everyone here?" on their phone first; only if everyone said Yes without that, every phone
asks, and after a No anyone's "Start now" starts it): the film leader, which first loads
(the photos still on their way come in, the game is dealt, which photos in which random
order, and every phone gets the first photo; its ring fills meanwhile), then counts 3-2-1,
the same on every phone →
per round *load* (every phone holds the photo, at once for round 1) → *show* (the answer
cards in join order, the same every round; a count of how many answered, never who) → *reveal* →
*board* (the leaderboard; holding "Show again" shows the photo to everyone and
stops the clock; in its last second, which the host's Next starts when the host decides,
the reactions rest, so nobody taps a name of the next round; when its time is up it waits
until every phone holds the next round's photo) → *end*. The last photo's reveal goes straight to *end*, and the board before it says
only "FINAL ROUND", so the standings stay secret until the podium. "Play again" is
anyone's: the first tap opens the next game under the same code, the others join it when
they are done looking at the results. From a group's 3rd game on, the end of a close game
asks each phone still on it for the store's own rating window (once per app start). An app
gets a full snapshot whenever what it shows changed (with the photo's owner hidden until the
reveal) and counts every timer down to its end on the server's clock.

**Photos.** With the player's permission, the app picks n random photos on the phone and
shows small previews. A bucket of checked previews (and the big versions of the next set,
from photos on the phone) fills in the background whenever no game runs, in the order a
player needs things (what a finger holds, then the set being dealt, then the set on screen,
then the bucket), so No, a swap and Yes never wait; holding a photo shows it big and
sharpens it in place. The host's "Which photos" decides what may come up: all, little text
(default: photos with 6 or more lines of text, like chats and emails, stay out) or no
screenshots either; the check runs on the phone. Yes makes the player ready at once; the
photos shown (as many as the game can show of this player, shrunk to at most 1080 px JPEG
without location data) upload in the background ("Change" cancels it; if the group waits
for it, the 3-2-1's film leader fills its ring as the photos come in). A photo is deleted
right after its round (its reveal and leaderboard), and also when reported, on "Change",
"Leave", removal, a new photo count and at the game's end.
A room keeps its code for 24 hours after its last activity, even when everyone left, so the
same group can play again the next day; then it is deleted. From the game's deal on (right
before the 3-2-1), every phone loads the game's photos in play order and keeps them in
memory only; a photo's link works only until its round is over.

**Keeping it friendly.** Anyone can flag the photo on screen (⚑): the others stop seeing
it and the round waits; Delete photo deletes it for everyone at once, and after 15 s it goes
by itself. The host can remove a player (in the lobby, or on the leaderboard during a game; they may join again with the code) or block them
(never again in that game: a phone keeps its keys of its last 20 games, so only reinstalling
the app gets around it). A player who is offline shows red on every phone and anyone can
remove them, never block; the room never removes anyone by itself. Nicknames with blocked words become "Player".

**In a browser** the same page is the website: `/<CODE>` is the invite page ("Open in the
app", store links), `/legal` the legal texts.

## Operations

- **Logs:** none are stored. `npx wrangler tail` streams the live Worker logs when needed.
- **Limits:** the free plan allows 100,000 requests per day and 5 GB of Durable Object storage.
  A room stores only small state plus the photos still to come.
- **Updating dependencies:** change the exact version in `package.json`, run `npm install`,
  then `./scripts/setup.sh` and `./scripts/test.sh`; commit `package.json` and `package-lock.json`.
  When raising `wrangler`, also raise `compatibility_date` in `wrangler.jsonc`; for
  Capacitor see [docs/apps.md](docs/apps.md).
- **Legal texts:** `web/legal.html`. If what the app stores, sends or deletes changes, update
  the privacy section in the same change.

## Troubleshooting

- A script says what is missing and how to fix it (`scripts/helpers/preflight.sh`).
- No photos are dealt: the player turned photo access off, or shared only some photos and
  none the game can use; the card names what to tap ("Open settings", or on Android the
  phone's question again).
- "Share all photos ›": the player shared only some photos; the game plays with those, and
  the link explains why all and how ("Why all photos?").

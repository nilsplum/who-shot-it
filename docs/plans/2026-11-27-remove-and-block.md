# Remove or block a player: two clear choices, and a block that holds (plan)

Status: planned on 27 November 2026 on the branch `feat/remove-and-block` (worktree
`.claude/worktrees/staging`, from `main` at 3b7b317, app 1.0.11). Each commit's status line in
section 6 says how far it is.

## Operator handoff

**Done**
- Commits 1 to 4 on the branch (merged into `main` with this note): Remove and Block in one
  sheet, the removed player told what it means, the phone's keys of its last 20 games, the
  legal page (dated 30 November 2026), the review notes, README and the guides. Every test
  green, both sheets checked on a 360 px phone.
- Released on 2 December 2026: version 1.0.12 (build 100120) is in TestFlight, the Team
  group at once, the public link (Friends) after Apple's beta check; then staging was deployed
  (Cloudflare f03ef3f4) and serves the gate "1.0.12 and newer may play, newest iPhone
  1.0.12": 1.0.11 apps send the old removal message, which the new server no longer knows.
  The app went first, because an app is never asked to update before the newer version can
  be installed (`scripts/helpers/gate.mjs`). Production is untouched (1.0.5's server).

**To do by hand**
- Before the next App Review submission: record the screen recording again so it shows
  **Block** (docs/guides/demo-players.md, step 5), then update the recording's sentence in
  the review notes (`store/ios_listing.js`, "removing a player").

## 1. What the operator asked for (verbatim)

> Now I want that the option to kick out a user have two options, one beeing kicking the user out and the other one is banning him from the session (so they can never enter the room with the code again). both should be intuitive for the user and have good UX, following the guidelines in the agentsmd file and making sure everybody exactly understands what each option does practically for him. He doesnt now that a session is perhaps, so make sure they are intuitive.

The answers to the questions:
- Layout: "Two choices (Recommended)": one sheet, two big buttons, each with a small line
  saying what happens, Cancel below.
- Words: "Remove / Block (Recommended)".
- Should a block really hold?
  > A block should really hold. Also evaluate the legal situation, if there is no account, I believe the reinstall could be the legal standard here. Search the web for what makes sense and whether we have to mention this in the privacy policy. Do the necessary adaptions, following the agents.md guidelines.
- Undo a block: "No undo (Recommended)".

## 2. How it is today

- The host taps a player and confirms "Remove?": that always blocks (their game key goes on
  the room's `banned` list, so their phone cannot join that code again). Anyone else may
  remove a player who is offline, which never blocks (`kick` in `src/game/rules.js`).
- A removed player's socket is closed as "stale", so the app reconnects at once; only the
  block's refusal of that hello (`CLOSE.removed`) keeps them out. A removal without a block
  would let them straight back in.
- A phone keeps one game key, for its latest game (`keyFor` in `web/js/store.js`). Joining any
  other game replaces it, and coming back to the blocked code makes a new key: the block ends
  quietly.

**The rules and the law** (researched for the operator's question):
- Apple's guideline 1.2 asks apps with user content for a filter, reports with a timely
  answer, "the ability to block abusive users from the service" and contact details. Google
  Play's user-generated content policy asks for clearly labelled ways to report and block
  users and content. Neither prescribes how an app without accounts identifies a user: a block
  within the game, by the phone's own key, is the accountless form of it. Reinstalling the app
  gets around any block of an app without accounts or device identifiers; that is the normal
  limit of such apps, and the stronger alternatives (a device identifier, the IP address) would
  collect more data (a new data type in both stores' privacy labels; a shared Wi-Fi at a party
  would block everyone) against data minimisation (Art. 5(1)(c) GDPR).
- Keeping the phone's keys of its recent games needs no consent under § 25(2) No. 2 TDDDG:
  the key is the player's identity in a game they asked to play, and the German supervisory
  authorities count user-oriented misuse protection of the requested service as part of it
  (DSK, Orientierungshilfe Digitale Dienste, Rn. 74 and 83). It stays on the phone and goes
  only, as before, to that one game's server in the hello.
- The privacy policy must say what the app keeps on the phone (Art. 13 GDPR): its "Saved on
  your phone" line names the keys of recent games, and "Removed players" becomes "Blocked
  players". Reinstalling is not something the policy has to explain (it describes processing,
  not how a block could be avoided). The terms' line on moderation names both choices. A
  change to the legal page moves its date (`LEGAL.version`), so everyone accepts once more,
  which every app update asks anyway.

## 3. The design

**The sheet** (`views/sheets.js`, the host tapping a player in the lobby or the game):

```
            🐼
        Remove Ben?
  Ben's photos leave the game too.
 [ Remove                       ]   neutral
 [ Can join again with the code ]
 [ Block                        ]   red
 [ Can never join this game     ]
            Cancel
```

Anyone else, tapping a player who is offline, gets the same sheet with Remove only: blocking
stays the host's. The words talk about "this game" and "the code", never a session: the game
behind a code lasts through "Play again" and until it has been unused for a day, exactly as
long as a block.

**What the removed player sees** (a toast, back on the start screen):
- Removed: "The host removed you. You can join again with the code." The code stays in the
  field.
- Blocked: "The host removed you. You can't join this game again." The code is cleared.

**The server:**
- The message becomes `remove {target, block}` (was `kick {target}`); the rule `remove`
  blocks only for the host and only with `block`.
- A player taken out while connected is told so at once, with a final close code:
  `CLOSE.removed` (4008, they may come back by joining) or `CLOSE.blocked` (4006, the number
  the old "removed" had; also the answer to a blocked key's hello). No more "stale" close that
  makes the app rejoin by itself.
- The room's list keeps its name `banned` (the keys of players the host blocked): renaming a
  stored field would break the rooms that exist when it is deployed.

**The phone keeps its keys of its recent games** (`device.keys`, the last
`LIMITS.keptGames` = 20 games, most recent first), instead of one: coming back to a game it
was in makes the same player again, so a block holds until the game is gone or the app is
reinstalled.

## 4. Things to pay attention to

- **1.0.11 apps on the new server:** their removal message (`kick`) is not known any more, so
  the host's Remove would do nothing there. The release raises staging's minimum to 1.0.12.
- **Production** keeps 1.0.5's server until its next release, with the old behaviour.
- **The old single key** (`device.key`) is not carried into the list: the next game a phone
  joins after the update simply makes its key. Nobody plays yet, so nothing is lost.

## 5. Not part of this plan

- Undoing a block (the operator chose none: a new game, a new code).
- Blocking across games, or by device or network.
- Releasing (on the operator's go, section "To do by hand").

## 6. Commits

### Commit 1: docs: this plan

Status: done (27 November 2026).

### Commit 2: server: remove or block, said at once with a final close code

`web/shared/api.js` (`remove {target, block}`, `CLOSE.removed` 4008 and `CLOSE.blocked`
4006), `src/game/rules.js` (`remove`), `src/game/state.js` (`banned`: the blocked keys),
`src/room.js` (the message, the final close in `broadcast`, a blocked hello), tests (rules,
the room, the view).

Status: done (29 November 2026; its decisions in section 7).

### Commit 3: app: the two choices, what the removed player sees, keys of recent games

`web/js/views/sheets.js` (the sheet), `web/js/main.js` (`removenow`, `blocknow`, `onEnd`),
`web/js/connection.js` (both codes final), `web/js/store.js` (`device.keys`, `keyFor`),
`web/shared/config.js` (`LIMITS.keptGames`), `web/js/ui.js` (`canRemove`'s comment), tests
(the keys, e2e: Remove, Block, the guest's Remove, what each removed player sees, coming back
after a Remove, refused after a Block).

Status: done (29 November 2026; its decisions in section 7).

### Commit 4: texts: the legal page, the review notes, README, the guides

`web/legal.html` (Saved on your phone, Blocked players, the terms' moderation line, the date),
`web/shared/config.js` (`LEGAL.version`), `store/ios_listing.js` (Remove and Block in the
review notes), README, `docs/guides/demo-players.md` (the App Review recording shows Block).

Status: done (30 November 2026; its decisions in section 7).

## 7. Decision log

- **Remove and Block in one sheet**, each with its consequence in plain words, the red Block
  below the neutral Remove, Cancel as a quiet link: the operator's choice; it follows the
  report sheet's button with a small line under its label.
- **The message renamed** (`kick` to `remove` with `block`): the old message meant "block"
  when the host sent it; keeping its name with a new meaning would turn an old app's block into
  a plain remove without anyone noticing. With the new name an old app's removal is simply not
  known, and the minimum version keeps old apps out.
- **Commit 2:** the room tells a player taken out by comparing with the room before the
  change (`broadcast(previous)`): their key is on the list now (`CLOSE.blocked`) or not
  (`CLOSE.removed`). Leaving detaches its socket first, so a socket whose player is gone can
  only mean a removal. A non-host's `block` is ignored, so a guest can never block.
- **Commit 3:** the sheet shows the player's avatar on top (with the red offline ring when
  they are offline), so the host sees at once whom it is about; Cancel is a quiet link under
  the two choices, as "Not now" is in "Update to play". The phone's list (`device.keys`) is
  kept in the order games were last used, so a game played again moves to the front, and the
  key is pure (`rememberKey`) so it is unit-tested. Screenshots of both sheets (the host's,
  and a guest's for an offline player) were checked on a 360 px phone.
- **Commit 4:** the privacy policy names what the phone keeps and why ("a random key for
  each of your recent games, so you come back to a game as the same player and a host's block
  holds") under the existing § 25(2) No. 2 TDDDG line, and "Removed players" became "Blocked
  players" (only a block keeps a key on the server). How a block could be avoided
  (reinstalling) is not processing, so the policy does not describe it. The number 20 stays out
  of the legal text ("recent games"), so it is restated nowhere. The review notes' sentence on
  the attached recording still says "removing a player": it describes the recording as it is
  until it is made again (handoff).
- **20 recent games:** enough for a group that plays across days and other groups in
  between; small (a code and a random key each); bounded, so the phone never collects keys
  without end. Not a time limit: a blocked player could otherwise wait it out while the group
  keeps the game alive.
- **Note, 2 December 2026 (before the release):** a check of the repo's structure found the
  player key's shape written twice (the room's and the phone's check), which matters more now
  that the phone drops a saved key failing its copy: it is one `isPlayerKey` in
  `web/shared/config.js`, and the phone makes keys with the one crypto source and id maker
  (`web/shared/random.js`). The button that opens this sheet is built once (`ui.removable`).
  The App Review recording in docs/apps.md shows Block, as the guide already did.
- **Note, 2 December 2026 (the release):** the first TestFlight step stopped at Apple's 409:
  What's New had "✨ Update", and App Store Connect refuses emoji. The listing check now finds
  emoji (so the tests fail first), `testflight` runs that check before it changes anything,
  and a staging release that stopped after its upload is finished by running it again (the
  uploaded build goes into TestFlight's groups as it is). The phone-speed test failed twice
  on a single "No" over its limit while another session's tests loaded this Mac (load
  average up to 86); the same code passed at a normal load, and the deploy ran only after a
  green run.

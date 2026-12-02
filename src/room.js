/**
 * One game room: a Cloudflare Durable Object, addressed by the room code.
 *
 * Mechanisms: the Worker (`src/worker.js`) forwards every request for `/api/rooms/<CODE>/*`
 * here. This class is a thin shell around the pure game logic in `src/game/`: it turns
 * WebSocket messages, uploads and its alarm into events, applies them with
 * `rules.apply`, and then `commit`s: persist the room, delete every photo the room no
 * longer references, send each player their view, and set the one alarm to
 * `rules.nextWake`. The photos of the game live in this object's SQLite storage, which
 * the Worker pins to the EU (`SERVER.jurisdiction`).
 *
 * Only real changes cost anything: an event that changes nothing but the room's activity
 * time (a message repeated or ignored) is neither stored nor sent, and a phone gets its
 * view only when what it shows changed (`sendView`). So a player's message reaches the
 * others only if they see a difference, and no phone's message can make every phone busy.
 *
 * Joining checks the deployment's version gate (`gateOf`, read once per object): a new
 * player whose app is too old for this server is asked to update (`CLOSE.update`) before
 * anything is stored; a player already in the game plays on, so raising the minimum never
 * breaks a running game.
 *
 * Invariants:
 * - A Durable Object handles one event at a time, but an `await` lets the next one in.
 *   So handlers read request bodies first and then read the room, apply and commit
 *   without any `await` in between; the room is never changed across a wait.
 * - Sockets use the Hibernation API: between messages the object may be evicted from
 *   memory, so everything needed later is in storage or in the socket's attachment
 *   (`{ playerId, openedAt, lastReact, lastPeek }`). App pings are answered by the runtime
 *   without waking the object. Only `sent` (what each socket was last sent) lives in memory
 *   alone: losing it costs one extra view per phone, nothing else.
 * - Deleting is declarative: blobs are kept only while `referencedPhotoIds` names them,
 *   so every rule that drops a photo from the state (round over, game over, unready,
 *   leave, removed player, reported photo, settings change) deletes it here.
 * - A closed room deletes all of its storage and closes its sockets at once.
 */

import { DurableObject } from 'cloudflare:workers';
import { CLOSE, matchRoomRoute } from '../web/shared/api.js';
import { LIMITS, REACTIONS, TIMING, isPlayerKey, isVersion, mayPlay } from '../web/shared/config.js';
import { cryptoRandom, makeId } from '../web/shared/random.js';
import { apply, nextWake } from './game/rules.js';
import { cleanName, isServablePhoto, newRoom, playerById, playerByKey, referencedPhotoIds } from './game/state.js';
import { CLOCK_FIELDS, viewFor } from './game/view.js';
import { bearerKey, fail, gateOf, isJpeg, json, tooLarge } from './http.js';

/** App messages that become events, each with exactly the fields the rules read. */
const CLIENT_EVENTS = {
  leave: () => ({}),
  sending: (m) => ({ upload: m.upload, start: m.start === true }),
  unready: () => ({}),
  start: (m) => ({ go: m.go === true }),
  setting: (m) => ({ key: m.key, value: m.value }),
  loaded: (m) => ({ round: m.round }),
  answer: (m) => ({ pick: m.pick }),
  next: () => ({}),
  again: () => ({}),
  flag: (m) => ({ round: m.round, on: m.on === true }),
  report: (m) => ({ round: m.round }),
  remove: (m) => ({ target: m.target, block: m.block === true }),
  peek: (m) => ({ on: m.on === true }),
};

const attachment = (ws) => {
  try {
    return ws.deserializeAttachment() || {};
  } catch {
    return {};
  }
};

/** The room without its activity time: an event that changed nothing else changed nothing. */
const essence = (room) => JSON.stringify({ ...room, touchedAt: 0 });

/** A view as its phone sees it: without the fields that change by themselves with time (`CLOCK_FIELDS`). */
const seen = (view) => JSON.stringify(view, (key, value) => (CLOCK_FIELDS.includes(key) ? undefined : value));

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    // Reading never writes: a code nobody created (a typo, a probe) leaves no storage behind.
    const exists = this.sql.exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'room'").toArray().length > 0;
    const row = exists ? this.sql.exec('SELECT state FROM room WHERE id = 1').toArray()[0] : null;
    this.room = row ? JSON.parse(row.state) : null;
    /**
     * What each socket was last sent, as its phone sees it (`seen`). In memory only: after
     * the object was evicted (hibernation) it starts empty, and the next change simply goes
     * to every phone once.
     */
    this.sent = new WeakMap();
    /** The version gate this deployment was given; it changes only with a new deploy, which starts a new object. */
    this.gate = gateOf(env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  /** Creates the tables; runs only when a room is created. */
  migrate() {
    this.sql.exec('CREATE TABLE IF NOT EXISTS room (id INTEGER PRIMARY KEY CHECK (id = 1), state TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, data BLOB NOT NULL)');
  }

  // ---------- State changes ----------

  dispatch(event) {
    const previous = this.room;
    this.room = apply(previous, event, Date.now(), cryptoRandom);
    this.commit(previous);
  }

  commit(previous) {
    const room = this.room;
    if (!room || room.closed) {
      this.destroy();
      return;
    }
    if (previous && essence(room) === essence(previous)) {
      // Nothing happened (a repeated or ignored message): nothing to store or send, and it
      // is no activity either, so the room keeps its idle time.
      this.room = previous;
    } else {
      this.sql.exec('INSERT OR REPLACE INTO room (id, state) VALUES (1, ?)', JSON.stringify(room));
      this.sql.exec('DELETE FROM photos WHERE id NOT IN (SELECT value FROM json_each(?))', JSON.stringify(referencedPhotoIds(room)));
      this.broadcast(previous);
    }
    this.schedule();
  }

  /** One alarm per room: the next game timer, or a stale-socket check while sockets are open. */
  schedule() {
    const now = Date.now();
    let at = nextWake(this.room);
    if (at === null) return;
    if (this.ctx.getWebSockets().length) at = Math.min(at, now + TIMING.sweepMs);
    // Never schedule into the past: an alarm that fires at once would loop.
    this.ctx.storage.setAlarm(Math.max(at, now + 100));
  }

  destroy() {
    this.room = null;
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.close(CLOSE.gone, 'gone');
      } catch {}
    }
    // Block other events until the storage is wiped (tables included).
    this.ctx.blockConcurrencyWhile(async () => {
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
    });
  }

  /**
   * Every phone gets its view (`sendView`). A socket whose player is no longer in the room was
   * taken out ("Remove" or "Block": leaving detaches its socket first), so it is told at once
   * with a final code and does not come back by itself: `CLOSE.blocked` when their key is now
   * on the room's list (the room before the change still knows it), else `CLOSE.removed`, and
   * the player may join again with the code. A loop over the room's few sockets.
   */
  broadcast(previous) {
    for (const ws of this.ctx.getWebSockets()) {
      const { playerId } = attachment(ws);
      if (!playerId) continue;
      if (!playerById(this.room, playerId)) {
        const was = previous && playerById(previous, playerId);
        ws.serializeAttachment({ ...attachment(ws), playerId: null });
        ws.close(was && this.room.banned.includes(was.key) ? CLOSE.blocked : CLOSE.removed, 'removed');
        continue;
      }
      this.sendView(ws, playerId);
    }
  }

  /**
   * Sends the player their view, unless it shows nothing new since the last one this socket
   * got (another player's readiness, a "Show again" renewal: changes that player does not
   * see). The phone counts every timer down by itself (`web/js/clock.js`), so a view that
   * differs only in its time fields brings nothing. `always` answers a hello.
   */
  sendView(ws, playerId, { always = false } = {}) {
    const view = viewFor(this.room, playerId, Date.now());
    const shown = seen(view);
    if (!always && this.sent.get(ws) === shown) return;
    try {
      ws.send(JSON.stringify({ type: 'state', view }));
      this.sent.set(ws, shown);
    } catch {}
  }

  // ---------- HTTP ----------

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/create' && request.method === 'POST') return this.create(await request.json());
    const route = matchRoomRoute(request.method, url.pathname);
    if (!route) return fail(404, 'not_found');
    if (route.name === 'socket') return this.connect(request);
    if (!this.room) return fail(404, 'no_room');
    if (route.name === 'setPhotos') return this.setPhotos(request);
    if (route.name === 'photo') return this.photo(route.id);
    return fail(404, 'not_found');
  }

  /** Called by the Worker with a fresh random code; 409 tells it to try another one. */
  create({ code, settings }) {
    if (this.room) return fail(409, 'taken');
    this.migrate();
    const previous = this.room;
    this.room = newRoom(code, Date.now(), settings);
    this.commit(previous);
    return json({ code }, 201);
  }

  connect(request) {
    if (request.headers.get('Upgrade') !== 'websocket') return fail(426, 'websocket_only');
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ playerId: null, openedAt: Date.now(), lastReact: 0 });
    // A code without a room still gets a socket, so the app can read the close code
    // (a refused upgrade looks like a network error and would be retried forever).
    if (!this.room) server.close(CLOSE.gone, 'gone');
    else this.schedule();
    return new Response(null, { status: 101, webSocket: client });
  }

  /**
   * The upload after "Yes" in the lobby: the player's chosen JPEGs replace their set and make
   * them ready, if it is the upload they last said "Yes" to (`upload`, the id the app sent
   * with `sending`; `rules.js` `ready`). A refused upload's photos are deleted at once.
   */
  async setPhotos(request) {
    const limit = this.room.settings.photos * LIMITS.photoMaxBytes + 64 * 1024;
    if (tooLarge(request, limit)) return fail(413, 'too_large');
    let files;
    let upload;
    try {
      const form = await request.formData();
      files = form.getAll('photo');
      upload = form.get('upload');
    } catch {
      return fail(400, 'bad_form');
    }
    const blobs = [];
    for (const file of files) {
      if (typeof file === 'string' || file.size > LIMITS.photoMaxBytes) return fail(413, 'bad_photo');
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (!isJpeg(bytes)) return fail(415, 'not_jpeg');
      blobs.push(bytes);
    }
    // From here on no more awaits: read the room, apply, commit.
    if (!this.room) return fail(404, 'no_room');
    const player = playerByKey(this.room, bearerKey(request));
    if (!player) return fail(401, 'unknown_player');
    if (blobs.length > this.room.settings.photos) return fail(400, 'too_many');
    const ids = blobs.map((bytes) => {
      const id = makeId(cryptoRandom, 16);
      this.sql.exec('INSERT INTO photos (id, data) VALUES (?, ?)', id, bytes);
      return id;
    });
    this.dispatch({ type: 'ready', playerId: player.id, photos: ids, upload: typeof upload === 'string' ? upload : null });
    const after = playerByKey(this.room || { players: [] }, player.key);
    if (after && after.ready && JSON.stringify(after.photos) === JSON.stringify(ids)) return new Response(null, { status: 204 });
    // Not taken (no longer in the lobby, or overtaken by "Change" or a newer "Yes"): nothing
    // references these photos, and a refused event changed nothing that would delete them.
    if (ids.length) this.sql.exec('DELETE FROM photos WHERE id IN (SELECT value FROM json_each(?))', JSON.stringify(ids));
    return fail(409, 'not_taken');
  }

  photo(id) {
    if (!isServablePhoto(this.room, id)) return fail(404, 'not_found');
    const row = this.sql.exec('SELECT data FROM photos WHERE id = ?', id).toArray()[0];
    if (!row) return fail(404, 'not_found');
    // Never stored by the phone or anything in between: the apps keep a game's photos in
    // memory only and drop each when its round is over (`web/js/upcoming.js`).
    return new Response(row.data, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' } });
  }

  // ---------- WebSocket ----------

  async webSocketMessage(ws, message) {
    if (!this.room) {
      ws.close(CLOSE.gone, 'gone');
      return;
    }
    if (typeof message !== 'string' || message.length > LIMITS.messageMaxBytes) return;
    let msg;
    try {
      msg = JSON.parse(message);
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;
    if (msg.type === 'hello') {
      this.hello(ws, msg);
      return;
    }
    const att = attachment(ws);
    if (!att.playerId) return;
    if (msg.type === 'react') {
      this.react(ws, att, msg.emoji);
      return;
    }
    const build = CLIENT_EVENTS[msg.type];
    if (!build) return;
    // A held "Show again" is renewed once a second; faster renewals add nothing but work.
    if (msg.type === 'peek' && msg.on === true) {
      const now = Date.now();
      if (now - (att.lastPeek || 0) < 500) return;
      ws.serializeAttachment({ ...att, lastPeek: now });
    }
    // A leaving socket is detached first, so it ends as "left" (no reconnect), not "stale".
    if (msg.type === 'leave') ws.serializeAttachment({ ...att, playerId: null });
    this.dispatch({ type: msg.type, playerId: att.playerId, ...build(msg) });
    if (msg.type === 'leave') ws.close(CLOSE.left, 'left');
  }

  hello(ws, { key, name, avatar, ahead, uploading, asks, version }) {
    if (!isPlayerKey(key) || !cleanName(name)) {
      ws.close(1008, 'bad_hello');
      return;
    }
    // A new player whose app is too old for this server is asked to update. An app that says
    // no version (up to SILENT_VERSION) knows no such answer and would reconnect forever, so
    // it gets "full", which ends its tries. A player already in the game plays on.
    if (!playerByKey(this.room, key) && !mayPlay(version, this.gate)) {
      ws.close(isVersion(version) ? CLOSE.update : CLOSE.full, 'update');
      return;
    }
    this.dispatch({ type: 'join', key, name, avatar, ahead: ahead === true, uploading, asks: asks === true });
    const player = this.room && playerByKey(this.room, key);
    if (!player) {
      if (this.room && this.room.banned.includes(key)) ws.close(CLOSE.blocked, 'blocked');
      else ws.close(CLOSE.full, 'full');
      return;
    }
    // One socket per player: an older tab of the same player hands over to this one.
    for (const other of this.ctx.getWebSockets()) {
      if (other === ws || attachment(other).playerId !== player.id) continue;
      other.serializeAttachment({ ...attachment(other), playerId: null });
      other.close(CLOSE.replaced, 'replaced');
    }
    ws.serializeAttachment({ ...attachment(ws), playerId: player.id });
    this.sendView(ws, player.id, { always: true });
  }

  /** Reactions are not game state: they are passed on to everyone else at once. */
  react(ws, att, emoji) {
    const now = Date.now();
    if (!REACTIONS.includes(emoji) || now - (att.lastReact || 0) < 300) return;
    ws.serializeAttachment({ ...att, lastReact: now });
    const message = JSON.stringify({ type: 'react', emoji, from: att.playerId });
    for (const other of this.ctx.getWebSockets()) {
      if (other === ws || !attachment(other).playerId) continue;
      try {
        other.send(message);
      } catch {}
    }
  }

  async webSocketClose(ws) {
    this.dropSocket(ws);
  }

  async webSocketError(ws) {
    this.dropSocket(ws);
  }

  /** A socket ended: its player counts as offline unless another socket of theirs is open. */
  dropSocket(ws) {
    const { playerId } = attachment(ws);
    if (!playerId || !this.room) return;
    try {
      ws.serializeAttachment({ ...attachment(ws), playerId: null });
    } catch {}
    const stillHere = this.ctx.getWebSockets().some((other) => other !== ws && attachment(other).playerId === playerId);
    if (!stillHere) this.dispatch({ type: 'disconnect', playerId });
  }

  // ---------- Alarm ----------

  async alarm() {
    if (!this.room) return;
    // A phone that vanished without closing its socket stops pinging; treat it as gone.
    const now = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      const att = attachment(ws);
      const lastPing = this.ctx.getWebSocketAutoResponseTimestamp(ws);
      const lastSign = lastPing ? lastPing.getTime() : att.openedAt || 0;
      if (now - lastSign <= TIMING.socketStaleMs) continue;
      this.dropSocket(ws);
      try {
        ws.close(CLOSE.stale, 'stale');
      } catch {}
      if (!this.room) return;
    }
    this.dispatch({ type: 'tick' });
  }
}

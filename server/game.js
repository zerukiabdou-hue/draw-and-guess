import { randomInt, randomUUID } from 'node:crypto';
import { WORDS } from './words.js';
import { Party, PARTY_MODES } from './party.js';

export const AVATARS = ['🦊','🐼','🐯','🐸','🐵','🦄','🐙','🐧','🦁','🐨','👾','🤖'];
export const SETTINGS = { target: [60, 120, 200, 300], drawTime: [30, 60, 90, 120], hints: [true, false], mode: ['normal', 'blind', 'oneline', ...PARTY_MODES],
  category: ['all', 'food', 'animals', 'algeria', 'things'], teams: [false, true], teamCount: [2, 3, 4], steal: [false, true], public: [false, true] };
export const TEAM_COLORS = ['#a855f7', '#22d3ee', '#fbbf24', '#f43f5e', '#22c55e', '#3b82f6', '#f97316', '#ec4899'];
// uploaded profile pictures, kept in memory only and served by /avatar/:id
export const PHOTOS = new Map();
const MAX_PHOTOS = 3000, ROOM_PHOTOS = 40;
const JPEG = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/;
export const REACTIONS = ['😂', '🔥', '👏', '😍', '🤔'];
const MAX_GALLERY = 24;
const FORCED_TARGET = Number(process.env.SCORE_TARGET) || 0; // for the tests only
const MAX_PLAYERS = 12, MAX_BUCKETS = 80, MAX_OPS = 1500, MAX_POINTS = 60000;
const HEX = /^#[0-9a-f]{6}$/i;
const SHAPES = ['line', 'arrow', 'rect', 'ellipse', 'triangle', 'star', 'heart'];
export const TIMES = { choose: 15000, results: 6000, drawerGrace: 10000, playerGrace: 60000 };

export const norm = s => String(s).toLowerCase().normalize('NFKC')
  .replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/(^| )ال/g, '$1');

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// true when exactly one letter is missing, extra or wrong
export const oneOff = (a, b) => {
  const x = [...a], y = [...b];
  if (a === b || Math.abs(x.length - y.length) > 1) return false;
  let i = 0; while (i < x.length && x[i] === y[i]) i++;
  const rest = (arr, n) => arr.slice(n).join('');
  return rest(x, i + 1) === rest(y, i + 1) || rest(x, i) === rest(y, i + 1) || rest(x, i + 1) === rest(y, i);
};
const coord = v => Number.isFinite(v) && v >= -50 && v <= 1650;

export class Room {
  constructor(io, code, settings, onEmpty) {
    Object.assign(this, { io, code, onEmpty, players: new Map(), hostId: null, phase: 'lobby', round: 0, queue: [], drawerId: null,
      word: null, options: [], used: new Set(), ops: [], redo: [], bg: '#ffffff', points: 0, guessed: [], endsAt: 0, timer: null, reveal: null,
      custom: [], photos: new Set(), banned: new Set(), gallery: [], album: null, party: null, awards: null, teamScore: [0, 0, 0, 0], teamInfo: [0, 1, 2, 3].map(i => ({ name: '', color: TEAM_COLORS[i] })), stealTimer: null, stats: new Map(), reacted: new Set(), startedAt: 0 });
    this.settings = { drawTime: 60, hints: true, mode: 'normal', category: 'all', teams: false, teamCount: 2, steal: true, public: false, target: 120 };
    this.configure(settings);
  }
  configure(s = {}) {
    for (const k of Object.keys(SETTINGS)) if (SETTINGS[k].includes(s?.[k])) this.settings[k] = s[k];
    if (PARTY_MODES.includes(this.settings.mode)) this.settings.teams = false;
    // move players out of teams that no longer exist
    for (const p of this.players?.values() ?? []) if (p.team >= this.settings.teamCount) p.team = this.smallerTeam(p);
    if (this.settings.public && this.photos?.size) this.dropPhotos();
  }
  addPhoto(data) {
    const m = typeof data === 'string' && data.length <= 24000 && JPEG.exec(data);
    if (!m || PHOTOS.size >= MAX_PHOTOS || this.photos.size >= ROOM_PHOTOS) return null;
    const bytes = Buffer.from(m[1], 'base64');
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
    const id = randomUUID();
    PHOTOS.set(id, bytes); this.photos.add(id);
    return `/avatar/${id}`;
  }
  dropPhotos() {
    for (const id of this.photos) PHOTOS.delete(id);
    this.photos.clear();
    for (const p of this.players.values()) if (p.cat) p.avatar = p.cat;
  }
  target() { return FORCED_TARGET || this.settings.target; }
  setCustom(list) {
    if (!Array.isArray(list)) return;
    this.custom = [...new Set(list.slice(0, 50).map(w => String(w).replace(/\s+/g, ' ').trim().slice(0, 24)).filter(w => norm(w).length >= 2))];
  }
  teamList() { return Array.from({ length: this.settings.teamCount }, (_, i) => i); }
  smallerTeam(skip) {
    const count = this.teamList().map(() => 0);
    for (const p of this.players.values()) if (p !== skip && p.team < count.length) count[p.team]++;
    return count.indexOf(Math.min(...count));
  }
  // the host decides who plays where
  canEditTeams(p) { return p.id === this.hostId && this.phase === 'lobby' && this.settings.teams; }
  setTeam(host, id, team) {
    const p = this.players.get(id);
    if (!this.canEditTeams(host) || !p || !this.teamList().includes(team)) return;
    p.team = team; this.sync();
  }
  shuffleTeams(host) {
    if (!this.canEditTeams(host)) return;
    shuffle([...this.players.values()]).forEach((p, i) => { p.team = i % this.settings.teamCount; });
    this.sync();
  }
  setTeamInfo(host, team, info) {
    if (!this.canEditTeams(host) || !this.teamList().includes(team)) return;
    if (typeof info?.name === 'string') this.teamInfo[team].name = info.name.replace(/\s+/g, ' ').trim().slice(0, 18);
    if (TEAM_COLORS.includes(info?.color)) {
      // two teams never share a colour: they swap
      const other = this.teamInfo.find(x => x.color === info.color);
      if (other) other.color = this.teamInfo[team].color;
      this.teamInfo[team].color = info.color;
    }
    this.sync();
  }
  canStart() {
    const on = this.online();
    if (PARTY_MODES.includes(this.settings.mode)) return on.length >= 3;
    return on.length >= 2 && (!this.settings.teams || this.teamList().every(t => on.filter(p => p.team === t).length >= 2));
  }
  drawerTeam() { return this.players.get(this.drawerId)?.team; }
  // after half time the other teams may steal the word, as long as the drawer's team has not found it
  stealOpen() {
    return this.settings.teams && this.settings.steal && this.phase === 'drawing' && Date.now() - this.startedAt >= this.settings.drawTime * 500
      && !this.guessed.some(id => this.players.get(id)?.team === this.drawerTeam());
  }
  // who is allowed to guess the current drawing
  guesser(p) { return p.id !== this.drawerId && (!this.settings.teams || p.team === this.drawerTeam() || this.stealOpen()); }

  // ---------- moderation ----------
  eject(p) {
    if (p.cid) this.banned.add(p.cid);
    p.socket?.emit('kicked');
    p.socket?.leave(this.code);
    this.remove(p.id);
  }
  kick(host, id) {
    const p = this.players.get(id);
    if (host.id === this.hostId && p && p !== host) this.eject(p);
  }
  report(by, id) {
    const p = this.players.get(id);
    if (!p || p === by) return;
    (p.reports ??= new Set()).add(by.cid || by.id);
    by.socket?.emit('chat', { system: 'reported', name: p.name });
    const others = this.online().filter(x => x !== p).length;
    if (p.reports.size >= Math.max(2, Math.floor(others / 2) + 1)) { console.warn('removed after reports', this.code, p.name); this.eject(p); }
  }
  react(p, emoji) {
    if (!REACTIONS.includes(emoji) || !['drawing', 'results'].includes(this.phase) || Date.now() - (p.reactedAt ?? 0) < 700) return;
    p.reactedAt = Date.now();
    this.io.to(this.code).emit('react', { emoji, from: p.id });
    if (this.phase === 'drawing' && p.id !== this.drawerId && !this.reacted.has(p.id)) this.reacted.add(p.id);
  }
  stat(p) {
    if (!this.stats.has(p.id)) this.stats.set(p.id, { name: p.name, avatar: p.avatar, art: 0, loved: 0, fastest: null });
    return this.stats.get(p.id);
  }
  online() { return [...this.players.values()].filter(p => p.online); }

  // ---------- players ----------
  join({ name, avatar, token, cid, photo }, socket) {
    cid = typeof cid === 'string' ? cid.slice(0, 40) : '';
    if (cid && this.banned.has(cid)) return { error: 'banned' };
    let p = token && [...this.players.values()].find(x => x.token === token);
    if (!p) {
      if (this.players.size >= MAX_PLAYERS) return { error: 'full' };
      const base = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 16);
      if (!base) return { error: 'name' };
      let unique = base, i = 2;
      while ([...this.players.values()].some(x => x.name === unique)) unique = `${base} ${i++}`;
      p = { id: randomUUID(), token: randomUUID(), name: unique, avatar: AVATARS.includes(avatar) ? avatar : AVATARS[0], score: 0, cid, team: this.smallerTeam() };
      // strangers in public rooms only see the built-in cats
      const url = !this.settings.public && this.addPhoto(photo);
      if (url) { p.cat = p.avatar; p.avatar = url; }
      this.players.set(p.id, p);
      if (this.phase !== 'lobby' && this.phase !== 'final') this.queue.push(p.id); // late joiners draw too
      this.system('joined', p.name);
    } else if (p.socket && p.socket !== socket) p.socket.disconnect(true); // same player, new connection
    clearTimeout(p.graceTimer);
    p.socket = socket; p.online = true;
    if (!this.players.get(this.hostId)?.online) this.hostId = p.id;
    clearTimeout(this.emptyTimer);
    if (p.id === this.drawerId) clearTimeout(this.drawerTimer);
    socket.join(this.code);
    return { player: p };
  }
  disconnect(p, socket) {
    if (p.socket !== socket) return;
    p.online = false; p.socket = null;
    this.passHost();
    p.graceTimer = setTimeout(() => this.remove(p.id), TIMES.playerGrace);
    if (p.id === this.drawerId && (this.phase === 'choosing' || this.phase === 'drawing'))
      this.drawerTimer = setTimeout(() => this.endTurn('drawerLeft'), TIMES.drawerGrace);
    if (!this.online().length) this.emptyTimer = setTimeout(() => this.destroy(), TIMES.playerGrace);
    this.checkAllGuessed();
    this.party?.check();
    this.sync();
  }
  passHost() { if (!this.players.get(this.hostId)?.online) this.hostId = this.online()[0]?.id ?? this.hostId; }
  remove(id) {
    const p = this.players.get(id);
    if (!p) return;
    clearTimeout(p.graceTimer);
    this.players.delete(id);
    this.queue = this.queue.filter(x => x !== id);
    this.guessed = this.guessed.filter(x => x !== id);
    this.system('left', p.name);
    if (!this.players.size) return this.destroy();
    this.passHost();
    const playing = this.phase !== 'lobby' && this.phase !== 'final';
    if (playing && this.party) { this.party.leave(id, p.name); return this.sync(); }
    if (playing && this.players.size < 2) return this.finish();
    if (id === this.drawerId && (this.phase === 'choosing' || this.phase === 'drawing')) return this.endTurn('drawerLeft');
    this.checkAllGuessed();
    this.sync();
  }
  destroy() {
    this.dropPhotos();
    clearTimeout(this.timer); clearTimeout(this.drawerTimer); clearTimeout(this.emptyTimer); clearTimeout(this.stealTimer); this.clearHints();
    for (const p of this.players.values()) clearTimeout(p.graceTimer);
    this.onEmpty();
  }

  // ---------- flow ----------
  wait(ms, fn) { clearTimeout(this.timer); this.endsAt = Date.now() + ms; this.timer = setTimeout(fn, ms); }
  start(p) {
    if (p.id !== this.hostId || !['lobby', 'final'].includes(this.phase) || !this.canStart()) return;
    for (const x of this.players.values()) x.score = 0;
    this.round = 0; this.queue = []; this.used.clear(); this.gallery = []; this.awards = null; this.teamScore = [0, 0, 0, 0]; this.stats.clear(); this.album = null; this.party = null; this.drawerId = null; this.reveal = null;
    if (PARTY_MODES.includes(this.settings.mode)) { this.party = new Party(this); this.party.start(); }
    else this.nextTurn();
  }
  toLobby(p) {
    if (p.id !== this.hostId || this.phase !== 'final') return;
    this.phase = 'lobby'; this.party = null; this.album = null; for (const x of this.players.values()) x.score = 0; this.sync();
  }
  nextTurn() {
    clearTimeout(this.drawerTimer); this.clearHints();
    const reached = this.settings.teams ? this.teamScore.some(s => s >= this.target()) : [...this.players.values()].some(p => p.score >= this.target());
    if (reached) return this.finish();
    if (this.online().length < 2) return this.finish();
    // in team play the drawer needs a team-mate to guess
    const ready = p => p?.online && (!this.settings.teams || this.online().some(x => x !== p && x.team === p.team));
    if (!this.online().some(ready)) return this.finish();
    let next;
    while (!next) {
      if (!this.queue.length) {
        this.round++;
        let order = shuffle(this.online().map(p => p.id));
        if (this.settings.teams) { // the teams take turns
          const groups = this.teamList().map(t => order.filter(id => this.players.get(id).team === t));
          order = Array.from({ length: Math.max(...groups.map(g => g.length)) }, (_, i) => groups.map(g => g[i])).flat().filter(Boolean);
        }
        this.queue = order;
      }
      const id = this.queue.shift();
      if (ready(this.players.get(id))) next = id;
    }
    this.drawerId = next; this.phase = 'choosing'; this.word = null; this.reveal = null;
    this.guessed = []; this.gains = {}; this.ops = []; this.redo = []; this.points = 0; this.bg = '#ffffff';
    const bank = this.settings.category === 'all' ? WORDS : WORDS.filter(w => w.cat === this.settings.category);
    // three choices: easy, medium, hard (harder words are worth more)
    this.options = [];
    for (const lvl of [1, 2, 3]) {
      const taken = w => this.options.includes(w);
      let free = bank.filter(w => w.level === lvl && !this.used.has(w.en) && !taken(w));
      if (!free.length) free = bank.filter(w => !this.used.has(w.en) && !taken(w));
      if (!free.length) { this.used.clear(); free = bank.filter(w => !taken(w)); }
      this.options.push(free[randomInt(free.length)]);
    }
    // one of the choices comes from the friends' own words, if they added any
    const own = this.settings.public ? [] : this.custom.filter(w => !this.used.has(w));
    if (own.length) { const w = own[randomInt(own.length)]; this.options[randomInt(3)] = { emoji: '⭐', ar: w, en: w, cat: 'custom', level: 2 }; }
    this.reacted = new Set();
    this.wait(TIMES.choose, () => this.choose(this.players.get(this.drawerId), randomInt(3)));
    this.syncCanvas();
    this.sync();
  }
  choose(p, index) {
    if (this.phase !== 'choosing' || !p || p.id !== this.drawerId || !this.options[index]) return;
    this.word = this.options[index]; this.used.add(this.word.en); this.phase = 'drawing'; this.startedAt = Date.now();
    this.wait(this.settings.drawTime * 1000, () => this.endTurn('time'));
    this.startHints();
    // tell everyone when stealing opens
    clearTimeout(this.stealTimer);
    if (this.settings.teams && this.settings.steal) this.stealTimer = setTimeout(() => {
      if (this.stealOpen()) { this.system('stealOpen'); this.sync(); }
    }, this.settings.drawTime * 500 + 50);
    this.sync();
  }
  // hints: blanks first, then one more letter at half time and at three quarters
  startHints() {
    this.clearHints();
    if (!this.settings.hints) return;
    const spots = {};
    this.hint = {};
    for (const lang of ['ar', 'en']) {
      const letters = [...this.word[lang]];
      this.hint[lang] = letters.map(c => (c === ' ' ? ' ' : '_'));
      spots[lang] = shuffle(letters.map((c, i) => (c === ' ' ? -1 : i)).filter(i => i >= 0));
    }
    this.hintTimers = [0.5, 0.75].map((at, n) => setTimeout(() => {
      for (const lang of ['ar', 'en']) {
        // never give away more than half of the word
        const i = spots[lang][n];
        if (n < Math.floor(spots[lang].length / 2)) this.hint[lang][i] = [...this.word[lang]][i];
      }
      this.sync();
    }, this.settings.drawTime * 1000 * at));
  }
  clearHints() { this.hintTimers?.forEach(clearTimeout); this.hintTimers = null; this.hint = null; }
  endTurn(reason) {
    if (this.party || (this.phase !== 'choosing' && this.phase !== 'drawing')) return;
    clearTimeout(this.drawerTimer);
    this.clearHints(); clearTimeout(this.stealTimer);
    const drawer = this.players.get(this.drawerId);
    if (this.word && drawer) {
      const s = this.stat(drawer);
      s.art += this.guessed.length * 2 + this.reacted.size; s.loved += this.reacted.size;
      if (this.ops.length) {
        this.gallery.push({ id: randomUUID(), name: drawer.name, word: this.word, ops: this.ops, bg: this.bg });
        if (this.gallery.length > MAX_GALLERY) this.gallery.shift();
      }
    }
    this.phase = 'results';
    this.reveal = { word: this.word, reason, gains: this.gains };
    this.wait(TIMES.results, () => this.nextTurn());
    this.sync();
  }
  finish() {
    clearTimeout(this.timer); clearTimeout(this.drawerTimer);
    this.clearHints(); clearTimeout(this.stealTimer); this.phase = 'final'; this.drawerId = null; this.endsAt = 0;
    const all = [...this.stats.values()];
    const best = (list, score) => list.length ? list.reduce((a, b) => (score(b) > score(a) ? b : a)) : null;
    this.awards = {
      artist: best(all.filter(s => s.art > 0), s => s.art),
      fastest: best(all.filter(s => s.fastest !== null), s => -s.fastest),
      loved: best(all.filter(s => s.loved > 0), s => s.loved)
    };
    this.io.to(this.code).emit('gallery', this.gallery);
    if (this.album) this.io.to(this.code).emit('album', this.album);
    this.sync();
  }

  // ---------- chat & scoring ----------
  checkAllGuessed() {
    if (this.party || this.phase !== 'drawing') return;
    const waiting = this.online().filter(p => this.guesser(p) && !this.guessed.includes(p.id));
    if (!waiting.length && this.guessed.length) this.endTurn('allGuessed');
  }
  chat(p, raw) {
    const text = String(raw ?? '').trim().slice(0, 60);
    if (!text) return;
    const msg = { id: randomUUID(), from: p.id, name: p.name, avatar: p.avatar, text };
    if (this.party) { // never let the secret word slip into the chat
      const secret = this.phase !== 'results' && this.party.word;
      const said = norm(text).replace(/ /g, '');
      if (secret && [secret.ar, secret.en].some(a => said.includes(norm(a).replace(/ /g, '')))) return p.socket?.emit('chat', { system: 'tooClose' });
      return this.io.to(this.code).emit('chat', msg);
    }
    if (this.phase === 'drawing') {
      if (p.id === this.drawerId) return p.socket?.emit('chat', { system: 'drawerMuted' });
      // people who already know the answer can only talk among themselves
      if (this.guessed.includes(p.id)) {
        for (const id of [...this.guessed, this.drawerId]) this.players.get(id)?.socket?.emit('chat', { ...msg, secret: true });
        return;
      }
      const said = norm(text), answers = [norm(this.word.ar), norm(this.word.en)];
      if (answers.includes(said) && this.guesser(p)) return this.correct(p);
      const squash = s => s.replace(/ /g, '');
      if (answers.some(a => squash(said).includes(squash(a)))) return p.socket?.emit('chat', { system: 'tooClose' });
      // a near miss stays private so it does not help the others
      if (this.guesser(p) && answers.some(a => a.length >= 3 && oneOff(said, a))) return p.socket?.emit('chat', { system: 'close', name: text });
    }
    this.io.to(this.code).emit('chat', msg);
  }
  correct(p) {
    // Gartic-style scoring: the first guess is worth 10, each later one a point less (at least 1),
    // and every revealed hint letter takes a point off
    const hints = this.hint ? this.hint.ar.filter(c => c !== '_' && c !== ' ').length : 0;
    const points = Math.max(1, 10 - this.guessed.length - hints) + ((this.word.level ?? 1) - 1) * 3;
    const drawer = this.players.get(this.drawerId);
    // the drawer gets one more than the first guesser, then 2 for every other guesser
    const stolen = this.settings.teams && p.team !== drawer?.team;
    const bonus = drawer && !stolen ? (this.guessed.length ? 2 : points + 1) : 0;
    if (drawer) { drawer.score += bonus; this.gains[drawer.id] = (this.gains[drawer.id] ?? 0) + bonus; }
    this.guessed.push(p.id); p.score += points; this.gains[p.id] = points;
    this.teamScore[p.team] += points + bonus;
    const s = this.stat(p), seconds = Math.max(1, Math.round((Date.now() - this.startedAt) / 1000));
    if (s.fastest === null || seconds < s.fastest) s.fastest = seconds;
    this.io.to(this.code).emit('chat', { system: 'guessed', name: p.name, points, playerId: p.id });
    if (stolen) return this.endTurn('stolen'); // the word is out, the turn is over
    this.checkAllGuessed();
    this.sync();
  }
  system(key, name) { this.io.to(this.code).emit('chat', { system: key, name }); }

  // ---------- drawing ----------
  draw(p, m) {
    if (!m) return;
    if (this.party) return this.party.draw(p, m);
    if (this.phase !== 'drawing' || p.id !== this.drawerId) return;
    if (this.settings.mode === 'oneline') { // a single pen stroke, no corrections
      if (m.type === 'start' && (this.ops.length || m.shape || m.bucket || m.erase)) return;
      if (!['start', 'points', 'bg'].includes(m.type)) return;
    }
    this.paint(this, m, data => p.socket.to(this.code).emit('draw', data), () => this.syncCanvas());
  }
  // apply one drawing message to a board (the shared one, or a player's own in group modes)
  paint(board, m, relay, resync) {
    if (m.type === 'start') {
      if (board.ops.length >= MAX_OPS || board.points >= MAX_POINTS) return;
      if (!HEX.test(m.color) || !(m.size >= 1 && m.size <= 80) || !coord(m.x) || !coord(m.y)) return;
      const op = { color: m.color, size: m.size, erase: !!m.erase, pts: [[m.x, m.y]] };
      if (SHAPES.includes(m.shape)) Object.assign(op, { shape: m.shape, fill: !!m.fill, erase: false, pts: [[m.x, m.y], [m.x, m.y]] });
      if (m.bucket) {
        if (board.ops.filter(o => o.bucket).length >= MAX_BUCKETS) return;
        Object.assign(op, { bucket: true, erase: false });
        delete op.shape; delete op.fill; op.pts = [[m.x, m.y]];
      }
      board.ops.push(op); board.redo = []; board.points++;
      relay({ type: 'start', op: board.ops.at(-1) });
    } else if (m.type === 'points') {
      const op = board.ops.at(-1);
      if (!op || op.clear || op.bucket || !Array.isArray(m.pts)) return;
      const pts = m.pts.slice(0, 100).filter(q => Array.isArray(q) && coord(q[0]) && coord(q[1])).map(q => [q[0], q[1]]);
      if (op.shape) { if (!pts.length) return; op.pts[1] = pts.at(-1); } // a shape only keeps its two corners
      else {
        if (board.points + pts.length > MAX_POINTS) return;
        board.points += pts.length; op.pts.push(...pts);
      }
      relay({ type: 'points', pts });
    } else {
      if (m.type === 'undo' && board.ops.length) board.redo.push(board.ops.pop());
      else if (m.type === 'redo' && board.redo.length) board.ops.push(board.redo.pop());
      else if (m.type === 'clear' && board.ops.length < MAX_OPS) { board.ops.push({ clear: true }); board.redo = []; }
      else if (m.type === 'bg' && HEX.test(m.color)) board.bg = m.color;
      else return;
      resync();
    }
  }
  syncCanvas(socket) { (socket ?? this.io.to(this.code)).emit('canvas', { ops: this.ops, bg: this.bg }); }

  // ---------- state: built per player so the answer never reaches guessers ----------
  stateFor(p) {
    const drawer = p.id === this.drawerId;
    return {
      code: this.code, phase: this.phase, me: p.id, hostId: this.hostId, drawerId: this.drawerId, settings: this.settings,
      teamScore: this.teamScore.slice(0, this.settings.teamCount), teamInfo: this.teamInfo.slice(0, this.settings.teamCount), stealing: this.stealOpen(), canStart: this.canStart(), awards: this.phase === 'final' ? this.awards : null,
      custom: p.id === this.hostId ? this.custom : null, customCount: this.custom.length, guesser: this.phase === 'drawing' && this.guesser(p),
      round: this.round, target: this.target(), hint: this.phase === 'drawing' ? this.hint ?? null : null, msLeft: Math.max(0, this.endsAt - Date.now()),
      players: [...this.players.values()].map(x => ({ id: x.id, name: x.name, avatar: x.avatar, score: x.score, team: x.team, online: x.online, guessed: this.guessed.includes(x.id) })),
      options: drawer && this.phase === 'choosing' ? this.options : null,
      word: (drawer || this.guessed.includes(p.id)) && this.phase === 'drawing' ? this.word : null,
      reveal: this.phase === 'results' && !this.party ? this.reveal : null,
      party: this.party && this.phase !== 'lobby' && this.phase !== 'final' ? this.party.state(p) : null,
      partyKind: this.party?.kind ?? null
    };
  }
  sync() { for (const p of this.players.values()) p.socket?.emit('state', this.stateFor(p)); }
}

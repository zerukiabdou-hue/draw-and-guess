import { randomInt, randomUUID } from 'node:crypto';
import { WORDS } from './words.js';

export const AVATARS = ['🦊','🐼','🐯','🐸','🐵','🦄','🐙','🐧','🦁','🐨','👾','🤖'];
export const SETTINGS = { drawTime: [30, 60, 90, 120], hints: [true, false] };
export const TARGET = Number(process.env.SCORE_TARGET) || 1000; // first to reach it wins
const MAX_PLAYERS = 12, MAX_BUCKETS = 80, MAX_OPS = 1500, MAX_POINTS = 60000;
const HEX = /^#[0-9a-f]{6}$/i;
const SHAPES = ['line', 'arrow', 'rect', 'ellipse', 'triangle', 'star', 'heart'];
export const TIMES = { choose: 15000, results: 6000, drawerGrace: 10000, playerGrace: 60000 };

export const norm = s => String(s).toLowerCase().normalize('NFKC')
  .replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/(^| )ال/g, '$1');

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const coord = v => Number.isFinite(v) && v >= -50 && v <= 1650;

export class Room {
  constructor(io, code, settings, onEmpty) {
    Object.assign(this, { io, code, onEmpty, players: new Map(), hostId: null, phase: 'lobby', round: 0, queue: [], drawerId: null,
      word: null, options: [], used: new Set(), ops: [], redo: [], bg: '#ffffff', points: 0, guessed: [], endsAt: 0, timer: null, reveal: null });
    this.settings = { drawTime: 60, hints: true };
    this.configure(settings);
  }
  configure(s = {}) {
    for (const k of ['drawTime', 'hints']) if (SETTINGS[k].includes(s?.[k])) this.settings[k] = s[k];
  }
  online() { return [...this.players.values()].filter(p => p.online); }

  // ---------- players ----------
  join({ name, avatar, token }, socket) {
    let p = token && [...this.players.values()].find(x => x.token === token);
    if (!p) {
      if (this.players.size >= MAX_PLAYERS) return { error: 'full' };
      const base = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 16);
      if (!base) return { error: 'name' };
      let unique = base, i = 2;
      while ([...this.players.values()].some(x => x.name === unique)) unique = `${base} ${i++}`;
      p = { id: randomUUID(), token: randomUUID(), name: unique, avatar: AVATARS.includes(avatar) ? avatar : AVATARS[0], score: 0 };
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
    if (playing && this.players.size < 2) return this.finish();
    if (id === this.drawerId && (this.phase === 'choosing' || this.phase === 'drawing')) return this.endTurn('drawerLeft');
    this.checkAllGuessed();
    this.sync();
  }
  destroy() {
    clearTimeout(this.timer); clearTimeout(this.drawerTimer); clearTimeout(this.emptyTimer); this.clearHints();
    for (const p of this.players.values()) clearTimeout(p.graceTimer);
    this.onEmpty();
  }

  // ---------- flow ----------
  wait(ms, fn) { clearTimeout(this.timer); this.endsAt = Date.now() + ms; this.timer = setTimeout(fn, ms); }
  start(p) {
    if (p.id !== this.hostId || !['lobby', 'final'].includes(this.phase) || this.online().length < 2) return;
    for (const x of this.players.values()) x.score = 0;
    this.round = 0; this.queue = []; this.used.clear();
    this.nextTurn();
  }
  toLobby(p) {
    if (p.id !== this.hostId || this.phase !== 'final') return;
    this.phase = 'lobby'; for (const x of this.players.values()) x.score = 0; this.sync();
  }
  nextTurn() {
    clearTimeout(this.drawerTimer); this.clearHints();
    if ([...this.players.values()].some(p => p.score >= TARGET)) return this.finish();
    if (this.online().length < 2) return this.finish();
    let next;
    while (!next) {
      if (!this.queue.length) {
        this.round++;
        this.queue = shuffle(this.online().map(p => p.id));
      }
      const id = this.queue.shift();
      if (this.players.get(id)?.online) next = id;
    }
    this.drawerId = next; this.phase = 'choosing'; this.word = null; this.reveal = null;
    this.guessed = []; this.gains = {}; this.ops = []; this.redo = []; this.points = 0; this.bg = '#ffffff';
    let free = WORDS.filter(w => !this.used.has(w));
    if (free.length < 2) { this.used.clear(); free = [...WORDS]; }
    this.options = shuffle(free).slice(0, 2);
    this.wait(TIMES.choose, () => this.choose(this.players.get(this.drawerId), randomInt(2)));
    this.syncCanvas();
    this.sync();
  }
  choose(p, index) {
    if (this.phase !== 'choosing' || !p || p.id !== this.drawerId || !this.options[index]) return;
    this.word = this.options[index]; this.used.add(this.word); this.phase = 'drawing';
    this.wait(this.settings.drawTime * 1000, () => this.endTurn('time'));
    this.startHints();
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
    if (this.phase !== 'choosing' && this.phase !== 'drawing') return;
    clearTimeout(this.drawerTimer);
    this.clearHints();
    this.phase = 'results';
    this.reveal = { word: this.word, reason, gains: this.gains };
    this.wait(TIMES.results, () => this.nextTurn());
    this.sync();
  }
  finish() {
    clearTimeout(this.timer); clearTimeout(this.drawerTimer);
    this.clearHints(); this.phase = 'final'; this.drawerId = null; this.endsAt = 0;
    this.sync();
  }

  // ---------- chat & scoring ----------
  checkAllGuessed() {
    if (this.phase !== 'drawing') return;
    const waiting = this.online().filter(p => p.id !== this.drawerId && !this.guessed.includes(p.id));
    if (!waiting.length && this.guessed.length) this.endTurn('allGuessed');
  }
  chat(p, raw) {
    const text = String(raw ?? '').trim().slice(0, 60);
    if (!text) return;
    const msg = { id: randomUUID(), name: p.name, avatar: p.avatar, text };
    if (this.phase === 'drawing') {
      if (p.id === this.drawerId) return p.socket?.emit('chat', { system: 'drawerMuted' });
      // people who already know the answer can only talk among themselves
      if (this.guessed.includes(p.id)) {
        for (const id of [...this.guessed, this.drawerId]) this.players.get(id)?.socket?.emit('chat', { ...msg, secret: true });
        return;
      }
      const said = norm(text), answers = [norm(this.word.ar), norm(this.word.en)];
      if (answers.includes(said)) return this.correct(p);
      const squash = s => s.replace(/ /g, '');
      if (answers.some(a => squash(said).includes(squash(a)))) return p.socket?.emit('chat', { system: 'tooClose' });
    }
    this.io.to(this.code).emit('chat', msg);
  }
  correct(p) {
    const points = [100, 70, 50][this.guessed.length] ?? 30;
    const drawer = this.players.get(this.drawerId);
    if (!this.guessed.length && drawer) { drawer.score += 50; this.gains[drawer.id] = 50; }
    this.guessed.push(p.id); p.score += points; this.gains[p.id] = points;
    this.io.to(this.code).emit('chat', { system: 'guessed', name: p.name, points, playerId: p.id });
    this.checkAllGuessed();
    this.sync();
  }
  system(key, name) { this.io.to(this.code).emit('chat', { system: key, name }); }

  // ---------- drawing ----------
  draw(p, m) {
    if (this.phase !== 'drawing' || p.id !== this.drawerId || !m) return;
    const relay = data => p.socket.to(this.code).emit('draw', data);
    if (m.type === 'start') {
      if (this.ops.length >= MAX_OPS || this.points >= MAX_POINTS) return;
      if (!HEX.test(m.color) || !(m.size >= 1 && m.size <= 80) || !coord(m.x) || !coord(m.y)) return;
      const op = { color: m.color, size: m.size, erase: !!m.erase, pts: [[m.x, m.y]] };
      if (SHAPES.includes(m.shape)) Object.assign(op, { shape: m.shape, fill: !!m.fill, erase: false, pts: [[m.x, m.y], [m.x, m.y]] });
      if (m.bucket) {
        if (this.ops.filter(o => o.bucket).length >= MAX_BUCKETS) return;
        Object.assign(op, { bucket: true, erase: false });
        delete op.shape; delete op.fill; op.pts = [[m.x, m.y]];
      }
      this.ops.push(op); this.redo = []; this.points++;
      relay({ type: 'start', op: this.ops.at(-1) });
    } else if (m.type === 'points') {
      const op = this.ops.at(-1);
      if (!op || op.clear || op.bucket || !Array.isArray(m.pts)) return;
      const pts = m.pts.slice(0, 100).filter(q => Array.isArray(q) && coord(q[0]) && coord(q[1])).map(q => [q[0], q[1]]);
      if (op.shape) { if (!pts.length) return; op.pts[1] = pts.at(-1); } // a shape only keeps its two corners
      else {
        if (this.points + pts.length > MAX_POINTS) return;
        this.points += pts.length; op.pts.push(...pts);
      }
      relay({ type: 'points', pts });
    } else {
      if (m.type === 'undo' && this.ops.length) this.redo.push(this.ops.pop());
      else if (m.type === 'redo' && this.redo.length) this.ops.push(this.redo.pop());
      else if (m.type === 'clear' && this.ops.length < MAX_OPS) { this.ops.push({ clear: true }); this.redo = []; }
      else if (m.type === 'bg' && HEX.test(m.color)) this.bg = m.color;
      else return;
      this.syncCanvas();
    }
  }
  syncCanvas(socket) { (socket ?? this.io.to(this.code)).emit('canvas', { ops: this.ops, bg: this.bg }); }

  // ---------- state: built per player so the answer never reaches guessers ----------
  stateFor(p) {
    const drawer = p.id === this.drawerId;
    return {
      code: this.code, phase: this.phase, me: p.id, hostId: this.hostId, drawerId: this.drawerId, settings: this.settings,
      round: this.round, target: TARGET, hint: this.phase === 'drawing' ? this.hint ?? null : null, msLeft: Math.max(0, this.endsAt - Date.now()),
      players: [...this.players.values()].map(x => ({ id: x.id, name: x.name, avatar: x.avatar, score: x.score, online: x.online, guessed: this.guessed.includes(x.id) })),
      options: drawer && this.phase === 'choosing' ? this.options : null,
      word: (drawer || this.guessed.includes(p.id)) && this.phase === 'drawing' ? this.word : null,
      reveal: this.phase === 'results' ? this.reveal : null
    };
  }
  sync() { for (const p of this.players.values()) p.socket?.emit('state', this.stateFor(p)); }
}

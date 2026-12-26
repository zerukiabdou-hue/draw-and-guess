// The three group modes: broken telephone, everyone draws + vote, and the faker.
import { randomInt, randomUUID } from 'node:crypto';
import { WORDS } from './words.js';

export const PARTY_MODES = ['phone', 'everyone', 'faker'];
const ROUNDS = 3, VOTE_POINTS = 10, ESCAPE_POINTS = 20, WRITE = 45000, VOTE = 30000, GUESS = 20000, TURN = 20000, SHOW = 9000, MAX_STEPS = 8;
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const blank = () => ({ ops: [], redo: [], points: 0, bg: '#ffffff' });

export class Party {
  constructor(room) {
    this.room = room;
    this.kind = room.settings.mode;
    this.ids = shuffle(room.online().map(p => p.id));
    this.boards = new Map(); this.done = new Set(); this.votes = new Map();
    this.used = new Set(); this.round = 0; this.result = null;
  }
  // called once the room knows about this game, so the first state it sends is complete
  start() {
    if (this.kind === 'phone') {
      this.total = Math.min(this.ids.length, MAX_STEPS); this.step = 0;
      this.chains = this.ids.map(id => ({ owner: this.name(id), items: [] }));
      this.begin('write', WRITE);
    } else this.nextRound();
  }
  name(id) { return this.room.players.get(id)?.name ?? this.names?.get(id) ?? '?'; }
  active() { return this.ids.filter(id => this.room.players.get(id)?.online); }
  drawTime() { return this.room.settings.drawTime * 1000; }
  pickWord() {
    const { category } = this.room.settings;
    const bank = category === 'all' ? WORDS : WORDS.filter(w => w.cat === category);
    const free = bank.filter(w => !this.used.has(w.en));
    const w = (free.length ? free : bank)[randomInt((free.length ? free : bank).length)];
    this.used.add(w.en);
    return w;
  }
  begin(phase, ms) {
    const room = this.room;
    room.phase = phase; this.done = new Set(); this.votes = new Map();
    room.wait(ms, () => this.advance());
    if (phase === 'pdraw') {
      this.boards = new Map(this.ids.map(id => [id, blank()]));
      for (const p of room.players.values()) p.socket?.emit('canvas', { ops: [], bg: '#ffffff' });
    }
    this.sendData();
    room.sync();
  }
  // which chain this player works on in the current step
  chainOf(id) {
    const n = this.ids.length, i = this.ids.indexOf(id);
    return i < 0 ? null : this.chains[((i - this.step) % n + n) % n];
  }
  data(p) {
    if (this.kind === 'phone' && this.step > 0 && ['pdraw', 'describe'].includes(this.room.phase)) return { prompt: this.chainOf(p.id)?.items.at(-1) ?? null };
    if (this.kind === 'everyone' && ['vote', 'results'].includes(this.room.phase)) return { entries: this.entries.map(({ key, ops, bg }) => ({ key, ops, bg })) };
    return {};
  }
  sendData(only) { for (const p of only ? [only] : this.room.players.values()) p.socket?.emit('party-data', this.data(p)); }

  nextRound() {
    const room = this.room;
    if (this.round >= ROUNDS || this.active().length < 3) return this.end();
    this.round++; this.word = this.pickWord(); this.result = null; this.entries = [];
    if (this.kind === 'everyone') return this.begin('pdraw', this.drawTime());
    const players = this.active();
    this.faker = players[randomInt(players.length)];
    const order = shuffle(players);
    this.turns = [...order, ...order]; this.turn = -1;
    Object.assign(room, blank());
    room.syncCanvas();
    this.nextStroke();
  }
  nextStroke() {
    const room = this.room;
    do this.turn++; while (this.turn < this.turns.length && !room.players.get(this.turns[this.turn])?.online);
    if (this.turn >= this.turns.length) { room.drawerId = null; return this.begin('vote', VOTE); }
    room.drawerId = this.turns[this.turn]; this.stroked = false;
    room.phase = 'drawing';
    room.wait(TURN, () => this.advance());
    room.sync();
  }

  // ---------- what players send ----------
  draw(p, m) {
    const room = this.room;
    if (this.kind === 'faker') {
      // one pen stroke per turn on the shared picture
      if (room.phase !== 'drawing' || p.id !== room.drawerId) return;
      if (m.type === 'start') { if (this.stroked || m.shape || m.bucket || m.erase) return; }
      else if (m.type !== 'points' || !this.stroked) return;
      const before = room.ops.length;
      room.paint(room, m, data => p.socket.to(room.code).emit('draw', data));
      if (m.type === 'start' && room.ops.length > before) this.stroked = true;
      return;
    }
    const board = this.boards.get(p.id);
    if (room.phase !== 'pdraw' || !board || this.done.has(p.id)) return;
    room.paint(board, m, () => {}, () => p.socket?.emit('canvas', { ops: board.ops, bg: board.bg }));
  }
  canvas(p) { // picture to restore after a reconnect
    const board = this.kind === 'faker' ? this.room : this.boards.get(p.id) ?? blank();
    p.socket?.emit('canvas', { ops: board.ops, bg: board.bg });
  }
  submit(p, data) {
    const { phase, drawerId } = this.room;
    if (!this.ids.includes(p.id)) return;
    if (phase === 'drawing') { if (p.id === drawerId) this.advance(); return; }
    if (!['write', 'describe', 'pdraw'].includes(phase) || this.done.has(p.id)) return;
    if (phase !== 'pdraw') {
      const text = String(data?.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
      if (!text) return;
      this.chainOf(p.id).items.push({ by: p.name, step: this.step, text });
    }
    this.done.add(p.id);
    this.check(true);
  }
  vote(p, choice) {
    const room = this.room;
    if (room.phase === 'guess') {
      if (p.id !== this.faker || !this.options.some(w => w.en === choice)) return;
      return this.reveal(true, choice === this.word.en);
    }
    if (room.phase !== 'vote' || !this.ids.includes(p.id) || this.votes.has(p.id)) return;
    if (this.kind === 'everyone') {
      const entry = this.entries.find(e => e.key === choice);
      if (!entry || entry.by === p.id) return;
    } else if (!this.ids.includes(choice) || choice === p.id) return;
    this.votes.set(p.id, choice);
    this.check(true);
  }
  // move on as soon as everyone still connected has answered
  check(sync) {
    const { phase } = this.room;
    let waiting = null;
    if (['write', 'describe', 'pdraw'].includes(phase)) waiting = this.active().filter(id => !this.done.has(id));
    if (phase === 'vote') waiting = this.active().filter(id => !this.votes.has(id) && !(this.kind === 'everyone' && this.entries.every(e => e.by === id)));
    if (waiting && !waiting.length) return this.advance();
    if (sync) this.room.sync();
  }

  advance() {
    const room = this.room, phase = room.phase;
    if (this.kind === 'phone') {
      // fill in for anyone who did not answer in time
      for (const id of this.ids) {
        if (phase === 'pdraw') { const b = this.boards.get(id); this.chainOf(id).items.push({ by: this.name(id), step: this.step, ops: b.ops, bg: b.bg }); }
        else if (!this.done.has(id)) this.chainOf(id).items.push({ by: this.name(id), step: this.step, text: '…' });
      }
      this.step++;
      if (this.step >= this.total) return this.end();
      return this.step % 2 ? this.begin('pdraw', Math.max(60000, this.drawTime())) : this.begin('describe', WRITE);
    }
    if (this.kind === 'everyone') {
      if (phase === 'pdraw') {
        this.entries = shuffle(this.ids.filter(id => this.boards.get(id).ops.length)).map(id => ({ key: randomUUID(), by: id, name: this.name(id), ops: this.boards.get(id).ops, bg: this.boards.get(id).bg }));
        return this.entries.length ? this.begin('vote', VOTE) : this.nextRound();
      }
      if (phase === 'vote') {
        const count = key => [...this.votes.values()].filter(v => v === key).length;
        this.result = this.entries.map(e => {
          const votes = count(e.key), author = room.players.get(e.by);
          if (author) author.score += votes * VOTE_POINTS;
          room.gallery.push({ id: e.key, name: e.name, word: this.word, ops: e.ops, bg: e.bg });
          return { key: e.key, name: e.name, votes };
        }).sort((a, b) => b.votes - a.votes);
        room.gallery = room.gallery.slice(-24);
        return this.begin('results', SHOW);
      }
      return this.nextRound();
    }
    // faker
    if (phase === 'drawing') return this.nextStroke();
    if (phase === 'vote') {
      const tally = new Map();
      for (const v of this.votes.values()) tally.set(v, (tally.get(v) ?? 0) + 1);
      const mine = tally.get(this.faker) ?? 0;
      const caught = mine > 0 && [...tally].every(([id, n]) => id === this.faker || n < mine);
      this.voters = [...this.votes].filter(([, v]) => v === this.faker).map(([id]) => id);
      if (!caught || !room.players.get(this.faker)?.online) return this.reveal(caught, false);
      const others = shuffle(WORDS.filter(w => w.cat === this.word.cat && w.en !== this.word.en)).slice(0, 5);
      this.options = shuffle([this.word, ...others]);
      return this.begin('guess', GUESS);
    }
    if (phase === 'guess') return this.reveal(true, false);
    return this.nextRound();
  }
  reveal(caught, guessed) {
    const room = this.room;
    const give = (id, n) => { const p = room.players.get(id); if (p) p.score += n; };
    if (!caught) give(this.faker, ESCAPE_POINTS);
    else { this.voters.forEach(id => give(id, VOTE_POINTS)); if (guessed) give(this.faker, VOTE_POINTS); }
    this.result = { faker: this.name(this.faker), caught, guessed, word: this.word };
    if (room.ops.length) room.gallery = [...room.gallery, { id: randomUUID(), name: `🕵️ ${this.result.faker}`, word: this.word, ops: room.ops, bg: room.bg }].slice(-24);
    this.begin('results', SHOW);
  }
  leave(id, name) {
    (this.names ??= new Map()).set(id, name);
    // in the telephone game the seat stays so the chains keep their order
    if (this.kind !== 'phone') { this.ids = this.ids.filter(x => x !== id); this.votes.delete(id); }
    if (this.active().length < 3) return this.end();
    if (this.kind === 'faker' && id === this.faker && this.room.phase !== 'results') return this.nextRound();
    if (this.kind === 'faker' && this.room.phase === 'drawing' && this.room.drawerId === id) return this.nextStroke();
    this.check(true);
  }
  end() {
    if (this.kind === 'phone') this.room.album = this.chains.filter(c => c.items.length);
    this.room.finish();
  }
  state(p) {
    const room = this.room, faker = this.kind === 'faker', isFaker = faker && p.id === this.faker;
    return {
      kind: this.kind, round: this.round, rounds: ROUNDS, step: this.step, total: this.total,
      playing: this.ids.includes(p.id), done: this.done.has(p.id), doneCount: room.phase === 'vote' ? this.votes.size : this.done.size, count: this.active().length,
      word: this.kind === 'phone' || (isFaker && room.phase !== 'results') ? null : this.word,
      isFaker, voted: this.votes.get(p.id) ?? null, turn: faker ? this.turn : null,
      myKey: this.entries?.find(e => e.by === p.id)?.key ?? null,
      options: isFaker && room.phase === 'guess' ? this.options : null,
      result: room.phase === 'results' ? this.result : null
    };
  }
}

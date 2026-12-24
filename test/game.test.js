// Starts the real server and plays a full game with three socket clients.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { io } from 'socket.io-client';
import { WORDS } from '../server/words.js';

const PORT = 3457, url = `http://localhost:${PORT}`;
const server = spawn('node', ['server/index.js'], { env: { ...process.env, PORT }, stdio: 'inherit' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (fn, ms = 15000) => { const end = Date.now() + ms; while (!fn()) { assert(Date.now() < end, 'timeout'); await sleep(20); } };

function client() {
  const c = { s: io(url, { transports: ['websocket'], forceNew: true }), state: null, chat: [], draws: 0, canvas: null };
  c.s.on('state', x => (c.state = x)).on('chat', m => c.chat.push(m)).on('draw', () => c.draws++).on('canvas', x => (c.canvas = x));
  c.ask = (e, d) => new Promise(r => c.s.emit(e, d, r));
  return c;
}

try {
  await sleep(700);
  const [a, b, d] = [client(), client(), client()];
  const { code, token } = await a.ask('create', { name: 'A', avatar: '🦊', settings: { rounds: 1, drawTime: 30 } });
  const seatB = await b.ask('join', { code, name: 'B' });
  await d.ask('join', { code, name: 'C' });
  assert.equal((await client().ask('join', { code: 'ZZZZZZ', name: 'x' })).error, 'noRoom');
  b.s.emit('start'); await sleep(200);
  assert.equal(a.state.phase, 'lobby', 'only the host may start');
  a.s.emit('start');

  const all = [a, b, d], drawers = new Set();
  for (let turn = 0; turn < 3; turn++) {
    await until(() => all.every(c => c.state?.phase === 'choosing'));
    const drawer = all.find(c => c.state.me === c.state.drawerId), [g1, g2] = all.filter(c => c !== drawer);
    drawers.add(drawer.state.drawerId);
    assert.equal(drawer.state.options.length, 2);
    assert(!g1.state.options && !g2.state.options, 'guessers must not see options');
    g1.s.emit('choose', 0); await sleep(100);
    assert.equal(g1.state.phase, 'choosing');
    drawer.s.emit('choose', 0);
    await until(() => all.every(c => c.state.phase === 'drawing'));
    const word = drawer.state.word;
    assert(WORDS.some(w => w.en === word.en));
    assert(!g1.state.word && !g2.state.word, 'answer leaked');

    g1.draws = 0;
    drawer.s.emit('draw', { type: 'start', color: '#111111', size: 12, x: 10, y: 10 });
    drawer.s.emit('draw', { type: 'points', pts: [[20, 20], [30, 30]] });
    await until(() => g1.draws === 2);
    drawer.s.emit('draw', { type: 'undo' }); await until(() => g1.canvas.ops.length === 0);
    drawer.s.emit('draw', { type: 'redo' }); await until(() => g1.canvas.ops.length === 1);
    g1.s.emit('draw', { type: 'clear' }); await sleep(100);
    assert.equal(g2.canvas.ops.length, 1, 'only the drawer may draw');

    const before = { g1: g1.chat.length, g2: g2.chat.length };
    drawer.s.emit('chat', word.en); g1.s.emit('chat', `it is ${word.en} !`); await sleep(150);
    assert(!g2.chat.slice(before.g2).some(m => m.text?.includes(word.en)), 'answer leaked in chat');

    const score = c => c.state.players.find(p => p.id === c.state.me).score;
    const s1 = score(g1), s2 = score(g2), sd = score(drawer);
    g1.s.emit('chat', word.ar);
    await until(() => score(g1) === s1 + 100);
    g1.s.emit('chat', word.ar); await sleep(150);
    assert.equal(score(g1), s1 + 100, 'scored twice');
    g2.s.emit('chat', word.en);
    await until(() => all.every(c => c.state.phase === 'results'));
    assert.equal(score(g2), s2 + 70);
    assert.equal(score(drawer), sd + 50);
  }
  assert.equal(drawers.size, 3, 'everyone draws once per round');
  await until(() => all.every(c => c.state.phase === 'final'));

  // reconnect keeps the same seat and score
  const old = b.state.players.find(p => p.name === 'B').score;
  b.s.close();
  const b2 = client();
  await b2.ask('join', { code, token: seatB.token });
  await until(() => b2.state);
  assert.equal(b2.state.players.length, 3);
  assert.equal(b2.state.players.find(p => p.name === 'B').score, old);

  // drawer leaving must not stall the game
  a.s.emit('start');
  const live = [a, b2, d];
  await until(() => live.every(c => c.state.phase === 'choosing'));
  const gone = live.find(c => c.state.me === c.state.drawerId);
  gone.s.emit('leave');
  const rest = live.filter(c => c !== gone);
  await until(() => rest.every(c => c.state.phase === 'results'));
  await until(() => rest.every(c => c.state.phase === 'choosing'));
  console.log('ALL TESTS PASSED');
  process.exitCode = 0;
} catch (e) {
  console.error(e); process.exitCode = 1;
} finally {
  server.kill(); setTimeout(() => process.exit(), 100);
}

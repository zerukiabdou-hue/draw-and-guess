// Starts the real server and plays a full game with three socket clients.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { io } from 'socket.io-client';
import { WORDS } from '../server/words.js';

const PORT = 3457, url = `http://localhost:${PORT}`;
const server = spawn('node', ['server/index.js'], { env: { ...process.env, PORT, SCORE_TARGET: 30 }, stdio: 'inherit' });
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
  const { code, token } = await a.ask('create', { name: 'A', avatar: '🦊', settings: { drawTime: 30, hints: true } });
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
    assert(g1.state.hint.en.every(c => c === '_' || c === ' '), 'hint must start blank');
    assert.equal(g1.state.hint.ar.length, [...word.ar].length);

    g1.draws = 0;
    drawer.s.emit('draw', { type: 'start', color: '#111111', size: 12, x: 10, y: 10 });
    drawer.s.emit('draw', { type: 'points', pts: [[20, 20], [30, 30]] });
    await until(() => g1.draws === 2);
    drawer.s.emit('draw', { type: 'undo' }); await until(() => g1.canvas.ops.length === 0);
    drawer.s.emit('draw', { type: 'redo' }); await until(() => g1.canvas.ops.length === 1);
    drawer.s.emit('draw', { type: 'start', shape: 'triangle', fill: true, color: '#111111', size: 12, x: 100, y: 100 });
    drawer.s.emit('draw', { type: 'points', pts: [[200, 200]] });
    drawer.s.emit('draw', { type: 'points', pts: [[300, 300]] });
    drawer.s.emit('draw', { type: 'undo' }); drawer.s.emit('draw', { type: 'redo' });
    await until(() => g1.canvas.ops.at(-1)?.shape === 'triangle');
    assert.deepEqual(g1.canvas.ops.at(-1).pts, [[100, 100], [300, 300]]);
    drawer.s.emit('draw', { type: 'undo' }); await until(() => g1.canvas.ops.length === 1);
    drawer.s.emit('draw', { type: 'start', bucket: true, color: '#ef4444', size: 1, x: 50, y: 50 });
    await until(() => g1.draws > 0 && (drawer.s.emit('draw', { type: 'bg', color: '#ffffff' }), g1.canvas.ops.at(-1)?.bucket));
    drawer.s.emit('draw', { type: 'undo' }); await until(() => g1.canvas.ops.length === 1);
    g1.s.emit('draw', { type: 'clear' }); await sleep(100);
    assert.equal(g2.canvas.ops.length, 1, 'only the drawer may draw');

    const before = { g1: g1.chat.length, g2: g2.chat.length };
    drawer.s.emit('chat', word.en); g1.s.emit('chat', `it is ${word.en} !`); await sleep(150);
    assert(!g2.chat.slice(before.g2).some(m => m.text?.includes(word.en)), 'answer leaked in chat');

    const score = c => c.state.players.find(p => p.id === c.state.me).score;
    const s1 = score(g1), s2 = score(g2), sd = score(drawer);
    g1.s.emit('chat', word.ar);
    await until(() => score(g1) === s1 + 10);
    g1.s.emit('chat', word.ar); await sleep(150);
    assert.equal(score(g1), s1 + 10, 'scored twice');
    g2.s.emit('chat', word.en);
    await until(() => all.every(c => c.state.phase === 'results'));
    assert.equal(score(g2), s2 + 9);
    assert.equal(score(drawer), sd + 13);
  }
  assert.equal(drawers.size, 3, 'everyone draws once before anyone draws twice');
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
  // ---------- new features ----------
  const [h, p2, p3, p4] = [client(), client(), client(), client()];
  const room = await h.ask('create', { name: 'H', cid: 'h', settings: { drawTime: 30, teams: true, mode: 'oneline', public: true, category: 'algeria' } });
  for (const [c, n] of [[p2, 'P2'], [p3, 'P3']]) await c.ask('join', { code: room.code, name: n, cid: n });
  const listed = await new Promise(r => h.s.emit('rooms', r));
  assert(listed.some(x => x.code === room.code), 'public room listed');
  h.s.emit('start'); await sleep(150);
  assert.equal(h.state.phase, 'lobby', 'teams need two players each');
  await p4.ask('join', { code: room.code, name: 'P4', cid: 'P4' });
  h.s.emit('start');
  const four = [h, p2, p3, p4];
  await until(() => four.every(c => c.state?.phase === 'choosing'));
  const art = four.find(c => c.state.me === c.state.drawerId);
  art.s.emit('choose', 0);
  await until(() => four.every(c => c.state.phase === 'drawing'));
  const team = c => c.state.players.find(p => p.id === c.state.me).team;
  const mate = four.find(c => c !== art && team(c) === team(art)), rivals = four.filter(c => team(c) !== team(art));
  const w = art.state.word;
  assert(WORDS.find(x => x.en === w.en).cat === 'algeria', 'category respected');
  art.s.emit('draw', { type: 'start', color: '#111111', size: 12, x: 1, y: 1 });
  art.s.emit('draw', { type: 'start', color: '#111111', size: 12, x: 5, y: 5 });
  art.s.emit('draw', { type: 'undo' });
  art.s.emit('draw', { type: 'bg', color: '#ffffff' }); await sleep(200);
  assert.equal(mate.canvas.ops.length, 1, 'one line only');
  rivals[0].s.emit('chat', w.ar); await sleep(150);
  assert(!rivals[0].state.players.find(p => p.id === rivals[0].state.me).score, 'other team cannot score');
  assert(!mate.chat.some(m => m.text === w.ar), 'rival answer hidden');
  mate.chat.length = 0;
  mate.s.emit('chat', w.ar.slice(0, -1)); await sleep(150);
  if ([...w.ar].length >= 4) assert(mate.chat.some(m => m.system === 'close'), 'near miss notice');
  let reaction; art.s.once('react', r => (reaction = r.emoji));
  mate.s.emit('react', '🔥'); await until(() => reaction === '🔥');
  let album; h.s.on('gallery', g => (album = g));
  mate.s.emit('chat', w.ar);
  await until(() => four.every(c => c.state.phase === 'results'));
  assert.equal(h.state.teamScore[team(art)], 21);
  // both teams sit at 150 of 220, so a third turn decides the game
  for (let turn = 2; turn <= 3; turn++) {
    await until(() => four.every(c => c.state.phase === 'choosing'));
    const d2 = four.find(c => c.state.me === c.state.drawerId); d2.s.emit('choose', 0);
    await until(() => four.every(c => c.state.phase === 'drawing'));
    four.find(c => c !== d2 && team(c) === team(d2)).s.emit('chat', d2.state.word.ar);
    await until(() => four.every(c => c.state.phase === 'results'));
  }
  await until(() => h.state.phase === 'final');
  assert(album.length >= 1, 'album sent at the end');
  assert(h.state.awards.artist && h.state.awards.fastest);

  // custom words, kick, ban and reports
  const [k, v, u] = [client(), client(), client()];
  const r2 = await k.ask('create', { name: 'K', cid: 'k', settings: { drawTime: 30 } });
  await v.ask('join', { code: r2.code, name: 'V', cid: 'v' });
  await u.ask('join', { code: r2.code, name: 'U', cid: 'u' });
  await until(() => k.state.players.length === 3);
  const idOf = n => k.state.players.find(p => p.name === n).id;
  v.s.emit('kick', idOf('U')); await sleep(150);
  assert.equal(k.state.players.length, 3, 'only the host kicks');
  k.s.emit('report', idOf('U')); v.s.emit('report', idOf('U'));
  await until(() => k.state.players.length === 2);
  assert.equal((await u.ask('join', { code: r2.code, name: 'U', cid: 'u' })).error, 'banned');
  k.s.emit('kick', idOf('V')); await until(() => k.state.players.length === 1);
  const r3 = await v.ask('create', { name: 'V', cid: 'v', settings: {} });
  assert(r3.code, 'a kicked player can use another room');
  await k.ask('join', { code: r3.code, name: 'K', cid: 'k' }).then(x => assert.equal(x.error, 'joined'));
  const m = client(); await m.ask('join', { code: r3.code, name: 'M', cid: 'm' });
  v.s.emit('custom', ['قعدة الخميس', 'أستاذ الرياضيات']);
  await until(() => v.state.customCount === 2);
  assert.equal(m.state.custom, null, 'guests do not see own words');
  v.s.emit('start');
  await until(() => v.state.phase === 'choosing' && m.state.phase === 'choosing');
  const chooser = [v, m].find(c => c.state.options);
  assert(chooser.state.options.some(o => o.cat === 'custom'), 'own word offered');
  // profile photos
  const pic = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64');
  const [e, f] = [client(), client()];
  const r4 = await e.ask('create', { name: 'E', cid: 'e', photo: pic, settings: {} });
  await f.ask('join', { code: r4.code, name: 'F', cid: 'f', photo: 'data:text/html;base64,PHNjcmlwdD4=' });
  await until(() => e.state?.players.length === 2);
  const [pe, pf] = e.state.players;
  assert(pe.avatar.startsWith('/avatar/') && !pf.avatar.startsWith('/'), 'only real JPEG data accepted');
  assert.equal((await fetch(url + pe.avatar)).headers.get('content-type'), 'image/jpeg');
  e.s.emit('settings', { public: true });
  await until(() => !e.state.players[0].avatar.startsWith('/'));
  assert.equal((await fetch(url + pe.avatar)).status, 404, 'photo removed when the room goes public');
  // the host chooses the winning score
  const [m1, m2] = [client(), client()];
  const r5 = await m1.ask('create', { name: 'M1', cid: 'm1', settings: { target: 200 } });
  await m2.ask('join', { code: r5.code, name: 'M2', cid: 'm2' });
  m1.s.emit('settings', { target: -5 });
  m1.s.emit('start');
  await until(() => m1.state?.phase === 'choosing' && m2.state?.phase === 'choosing');
  const dr = [m1, m2].find(c => c.state.options), gu = dr === m1 ? m2 : m1;
  assert.equal(dr.state.settings.target, 200, 'invalid values ignored');
  dr.s.emit('choose', 0);
  await until(() => gu.state.phase === 'drawing');
  gu.s.emit('chat', dr.state.word.ar);
  await until(() => gu.state.phase === 'results');
  assert.deepEqual(gu.state.players.map(p => p.score).sort((a, b) => a - b), [10, 11]);
  console.log('ALL TESTS PASSED');
  process.exitCode = 0;
} catch (e) {
  console.error(e); process.exitCode = 1;
} finally {
  server.kill(); setTimeout(() => process.exit(), 100);
}

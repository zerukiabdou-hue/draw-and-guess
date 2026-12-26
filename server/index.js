import express from 'express';
import { createServer } from 'node:http';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Server } from 'socket.io';
import { Room, PHOTOS } from './game.js';

const app = express();
const http = createServer(app);
const io = new Server(http, { maxHttpBufferSize: 32768 }); // same-origin only; Vite proxies in dev
const rooms = new Map();
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
app.disable('x-powered-by');
app.get('/health', (_req, res) => res.send('ok'));
app.get('/avatar/:id', (req, res) => {
  const bytes = PHOTOS.get(req.params.id);
  if (!bytes) return res.sendStatus(404);
  res.set({ 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=3600' }).send(bytes);
});
app.use('/.well-known', express.static(path.join(dist, '.well-known'))); // links the Android app to the site
app.use(express.static(dist));
app.use((_req, res) => res.sendFile(path.join(dist, 'index.html')));

const newCode = () => {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let c; do c = Array.from({ length: 6 }, () => A[randomInt(A.length)]).join(''); while (rooms.has(c));
  return c;
};

// live visitor counter (connected browser tabs)
const announce = () => io.emit('online', io.engine.clientsCount);

io.on('connection', socket => {
  announce();
  socket.on('online?', ack => typeof ack === 'function' && ack(io.engine.clientsCount));
  socket.on('disconnect', () => setImmediate(announce));
  let room = null, player = null;
  // flood protection: fixed one-second window per socket
  let windowStart = 0, count = 0;
  socket.use((_packet, next) => {
    const now = Date.now();
    if (now - windowStart > 1000) { windowStart = now; count = 0; }
    if (++count <= 150) next();
  });
  let chats = [];

  const enter = (target, data, ack) => {
    if (room?.players.has(player.id)) return ack({ error: 'joined' });
    room = player = null; // kicked or removed earlier
    const res = target.join(data, socket);
    if (res.error) return ack(res);
    room = target; player = res.player;
    ack({ code: room.code, token: player.token });
    room.sync();
    if (room.party && room.phase !== 'final') { room.party.canvas(player); room.party.sendData(player); }
    else room.syncCanvas(socket);
    if (room.phase === 'final') { socket.emit('gallery', room.gallery); if (room.album) socket.emit('album', room.album); }
  };
  const on = (event, fn) => socket.on(event, (...args) => { try { fn(...args); } catch (e) { console.error(event, e); } });
  const reply = f => (typeof f === 'function' ? f : () => {});

  on('create', (data, ack) => {
    if (room?.players.has(player.id) || rooms.size >= 500) return reply(ack)({ error: 'busy' });
    const code = newCode();
    const r = new Room(io, code, data?.settings, () => rooms.delete(code));
    rooms.set(code, r);
    enter(r, { name: data?.name, avatar: data?.avatar, cid: data?.cid, photo: data?.photo }, reply(ack));
    if (!r.players.size) rooms.delete(code);
  });
  on('join', (data, ack) => {
    const r = rooms.get(String(data?.code ?? '').toUpperCase());
    if (!r) return reply(ack)({ error: 'noRoom' });
    enter(r, data, reply(ack));
  });
  on('rooms', ack => reply(ack)([...rooms.values()]
    .filter(r => r.settings.public && r.online().length > 0 && r.players.size < 12).slice(0, 30)
    .map(r => ({ code: r.code, host: r.players.get(r.hostId)?.name ?? '', players: r.online().length, playing: r.phase !== 'lobby', category: r.settings.category }))));
  const inRoom = fn => (...a) => { if (room && room.players.has(player.id)) fn(...a); };
  on('settings', inRoom(s => { if (player.id === room.hostId && room.phase === 'lobby') { room.configure(s); room.sync(); } }));
  on('start', inRoom(() => room.start(player)));
  on('custom', inRoom(list => { if (player.id === room.hostId && room.phase === 'lobby') { room.setCustom(list); room.sync(); } }));
  on('team', inRoom(d => room.setTeam(player, d?.id, d?.team)));
  on('shuffle-teams', inRoom(() => room.shuffleTeams(player)));
  on('team-info', inRoom(d => room.setTeamInfo(player, d?.team, d)));
  on('kick', inRoom(id => room.kick(player, id)));
  on('report', inRoom(id => room.report(player, id)));
  on('submit', inRoom(data => room.party?.submit(player, data)));
  on('vote', inRoom(choice => room.party?.vote(player, choice)));
  on('react', inRoom(emoji => room.react(player, emoji)));
  on('lobby', inRoom(() => room.toLobby(player)));
  on('choose', inRoom(i => room.choose(player, i)));
  on('draw', inRoom(m => room.draw(player, m)));
  on('chat', inRoom(text => {
    const now = Date.now();
    chats = chats.filter(t => now - t < 3000);
    if (chats.length >= 6) return socket.emit('chat', { system: 'slow' });
    chats.push(now);
    room.chat(player, text);
  }));
  on('leave', inRoom(() => { socket.leave(room.code); room.remove(player.id); room = player = null; }));
  on('disconnect', () => { if (room && room.players.has(player.id)) room.disconnect(player, socket); });
});

const port = process.env.PORT || 3000;
http.listen(port, () => console.log(`Doodlio on http://localhost:${port}`));

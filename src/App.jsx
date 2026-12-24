import { useEffect, useRef, useState } from 'react';
import { socket } from './socket.js';
import { T } from './i18n.js';
import { beep } from './fx.js';
import Canvas from './Canvas.jsx';

const AVATARS = ['🦊','🐼','🐯','🐸','🐵','🦄','🐙','🐧','🦁','🐨','👾','🤖'];
const store = {
  get: (s, k) => { try { return s().getItem(k); } catch { return null; } },
  set: (s, k, v) => { try { v == null ? s().removeItem(k) : s().setItem(k, v); } catch { /* private mode */ } }
};
const DOODLES = ['🎨','✏️','🚀','🐈','🍕','⭐','🎈','🦄','🍉','🎸','🐙','👑'];
const Confetti = () => (
  <div className="confetti" aria-hidden="true">{Array.from({ length: 60 }, (_, i) =>
    <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 20) / 8}s`, background: `hsl(${(i * 47) % 360} 95% 58%)` }} />)}</div>
);
const Title = () => (
  <h1 className="title" dir="ltr" aria-label="Draw & Guess">
    {[...'Draw & Guess'].map((c, i) => <span key={i} aria-hidden="true" style={{ animationDelay: `${i * 0.09}s` }}>{c === ' ' ? '\u00a0' : c}</span>)}
  </h1>
);
const session = () => sessionStorage, local = () => localStorage;
const invite = () => new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '';

export default function App() {
  const [lang, setLang] = useState(store.get(local, 'lang') || 'ar');
  const [state, setState] = useState(null);
  const [chat, setChat] = useState([]);
  const [connected, setConnected] = useState(socket.connected);
  const [screen, setScreen] = useState(invite() ? 'join' : 'home');
  const [error, setError] = useState('');
  const canvasData = useRef({ ops: [], bg: '#ffffff' });
  const t = T[lang];

  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; store.set(local, 'lang', lang); }, [lang]);

  useEffect(() => {
    const rejoin = () => {
      setConnected(true);
      const saved = JSON.parse(store.get(session, 'seat') || 'null');
      if (saved) socket.emit('join', saved, res => {
        if (res.error) { store.set(session, 'seat', null); setState(null); setError(res.error); setScreen('home'); }
      });
    };
    const onState = s => setState(s);
    const onChat = m => {
      setChat(c => [...c.slice(-80), { ...m, key: crypto.randomUUID?.() ?? Math.random() }]);
      if (m.system === 'guessed') beep([660, 880, 1175]);
    };
    const onCanvas = d => { canvasData.current = d; window.dispatchEvent(new Event('canvas-sync')); };
    const off = () => setConnected(false);
    socket.on('connect', rejoin).on('disconnect', off).on('state', onState).on('chat', onChat).on('canvas', onCanvas);
    if (socket.connected) rejoin();
    return () => { socket.off('connect', rejoin).off('disconnect', off).off('state', onState).off('chat', onChat).off('canvas', onCanvas); };
  }, []);

  useEffect(() => { if (state?.phase === 'final') beep([523, 659, 784, 1047, 784, 1047]); if (state?.phase === 'drawing') beep([440, 660]); }, [state?.phase]);

  const enter = (event, data) => {
    setError('');
    socket.timeout(10000).emit(event, data, (err, res) => {
      if (err) return setError('busy');
      if (res.error) return setError(res.error);
      store.set(session, 'seat', JSON.stringify({ code: res.code, token: res.token }));
      history.replaceState(null, '', `?room=${res.code}`);
      setChat([]);
    });
  };
  const leave = () => {
    socket.emit('leave'); store.set(session, 'seat', null); history.replaceState(null, '', location.pathname);
    setState(null); setScreen('home');
  };

  return (
    <div className="app">
      <div className="doodles" aria-hidden="true">{DOODLES.map((d, i) =>
        <span key={d} style={{ left: `${(i * 29 + 4) % 96}%`, animationDelay: `${-i * 1.7}s`, animationDuration: `${14 + (i % 5) * 3}s` }}>{d}</span>)}</div>
      <header>
        <b className="logo">Draw <span>&amp;</span> Guess</b>
        <div>
          <button className="chip" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>🌐 {lang === 'ar' ? 'English' : 'العربية'}</button>
          {state && <button className="chip" onClick={leave}>{t.leave}</button>}
        </div>
      </header>
      {!connected && <div className="banner" role="status">{t.reconnecting}</div>}
      {error && <div className="banner" role="alert">{t.errors[error] ?? error}</div>}
      <main key={state ? (state.phase === 'final' || state.phase === 'lobby' ? state.phase : 'game') : screen}>
        {!state && screen === 'home' && (
          <section className="hero">
            <div className="art">🎨</div><Title /><p>{t.tagline}</p>
            <button className="btn" onClick={() => setScreen('create')}>✨ {t.create}</button>
            <button className="btn alt" onClick={() => setScreen('join')}>🔗 {t.join}</button>
          </section>
        )}
        {!state && screen !== 'home' && <Entry mode={screen} t={t} onBack={() => { setScreen('home'); setError(''); history.replaceState(null, '', location.pathname); }} onSubmit={enter} />}
        {state?.phase === 'lobby' && <Lobby state={state} t={t} />}
        {state && !['lobby', 'final'].includes(state.phase) && <Game state={state} t={t} lang={lang} chat={chat} canvasData={canvasData} />}
        {state?.phase === 'final' && <Final state={state} t={t} />}
      </main>
    </div>
  );
}

function Entry({ mode, t, onBack, onSubmit }) {
  const [name, setName] = useState(store.get(local, 'name') || '');
  const [avatar, setAvatar] = useState(() => AVATARS[Math.floor(Math.random() * AVATARS.length)]);
  const [code, setCode] = useState(invite());
  const [settings, setSettings] = useState({ rounds: 3, drawTime: 60 });
  const submit = e => {
    e.preventDefault(); store.set(local, 'name', name);
    onSubmit(mode === 'create' ? 'create' : 'join', { name, avatar, code, settings });
  };
  return (
    <form className="card narrow" onSubmit={submit}>
      <h2>{mode === 'create' ? t.create : t.join}</h2>
      <label>{t.name}<input required maxLength={16} value={name} onChange={e => setName(e.target.value)} autoFocus /></label>
      <span>{t.avatar}</span>
      <div className="avatars">{AVATARS.map(a => <button type="button" key={a} className={a === avatar ? 'av on' : 'av'} onClick={() => setAvatar(a)}>{a}</button>)}</div>
      {mode === 'join' && <label>{t.code}<input required maxLength={6} dir="ltr" value={code} onChange={e => setCode(e.target.value.toUpperCase())} /></label>}
      {mode === 'create' && <Settings t={t} value={settings} onChange={setSettings} />}
      <button className="btn">{mode === 'create' ? t.create : t.joinBtn}</button>
      <button type="button" className="chip" onClick={onBack}>{t.back}</button>
    </form>
  );
}

function Settings({ t, value, onChange, disabled }) {
  const field = (key, label, options) => (
    <label>{label}<select disabled={disabled} value={value[key]} onChange={e => onChange({ ...value, [key]: +e.target.value })}>
      {options.map(o => <option key={o}>{o}</option>)}</select></label>
  );
  return <div className="two">{field('rounds', t.rounds, [1, 2, 3, 4, 5])}{field('drawTime', t.time, [30, 60, 90, 120])}</div>;
}

function Players({ state, t, ranked }) {
  const list = ranked ? [...state.players].sort((a, b) => b.score - a.score) : state.players;
  return (
    <ul className="players">
      {list.map((p, i) => (
        <li key={p.id} className={`${p.guessed ? 'got' : ''} ${p.online ? '' : 'off'}`}>
          {ranked && <b className="rank">{i + 1}</b>}<span className="face">{p.avatar}</span>
          <span className="pname">{p.name}{p.id === state.hostId && <small title={t.host}> 👑</small>}{p.id === state.drawerId && ' ✏️'}{p.guessed && ' ✅'}</span>
          {ranked && <b key={p.score} className="score">{p.score}</b>}
        </li>
      ))}
    </ul>
  );
}

function Lobby({ state, t }) {
  const [copied, setCopied] = useState(false);
  const host = state.me === state.hostId;
  const link = `${location.origin}${location.pathname}?room=${state.code}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { window.prompt(t.copy, link); }
  };
  const enough = state.players.filter(p => p.online).length >= 2;
  return (
    <section className="card narrow">
      <h2>{t.lobby}</h2>
      <div className="code" dir="ltr">{state.code}</div>
      <button className="btn alt" onClick={copy}>{copied ? t.copied : `📋 ${t.copy}`}</button>
      <h3>{t.players} ({state.players.length})</h3>
      <Players state={state} t={t} />
      <Settings t={t} value={state.settings} disabled={!host} onChange={s => socket.emit('settings', s)} />
      {host ? <button className="btn" disabled={!enough} onClick={() => socket.emit('start')}>🚀 {enough ? t.start : t.need2}</button> : <p>{t.waitHost}</p>}
    </section>
  );
}

function Countdown({ state }) {
  const [left, setLeft] = useState(Math.ceil(state.msLeft / 1000));
  useEffect(() => {
    const end = Date.now() + state.msLeft;
    const tick = () => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    tick(); const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [state]);
  return <b className={left <= 10 ? 'timer low' : 'timer'}>{left}</b>;
}

function Game({ state, t, lang, chat, canvasData }) {
  const drawer = state.players.find(p => p.id === state.drawerId);
  const me = state.players.find(p => p.id === state.me);
  const mine = state.me === state.drawerId;
  const [text, setText] = useState('');
  const log = useRef(null);
  useEffect(() => { log.current.scrollTop = log.current.scrollHeight; }, [chat]);
  const send = e => { e.preventDefault(); if (text.trim()) socket.emit('chat', text); setText(''); };
  const word = w => w && `${w.emoji} ${w[lang]}`;
  const gains = state.reveal ? state.players.filter(p => state.reveal.gains[p.id]).sort((a, b) => state.reveal.gains[b.id] - state.reveal.gains[a.id]) : [];

  return (
    <div className="game">
      {state.phase === 'drawing' && me?.guessed && <Confetti />}
      <div className="status card">
        <span>{t.round} {state.round}/{state.settings.rounds}</span>
        <strong>{state.word ? `${mine ? t.yourWord + ': ' : ''}${word(state.word)}` : `${drawer?.avatar ?? ''} ${drawer?.name ?? ''} ${state.phase === 'choosing' ? t.choosing : t.isDrawing}`}</strong>
        <Countdown state={state} />
      </div>
      <aside className="card side"><h3>{t.leaderboard}</h3><Players state={state} t={t} ranked /></aside>
      <div className="stage">
        <Canvas canDraw={mine && state.phase === 'drawing'} t={t} canvasData={canvasData} />
        {state.phase === 'choosing' && (
          <div className="overlay">
            {state.options ? (<><h2>{t.choose}</h2><div className="two">
              {state.options.map((w, i) => <button key={w.en} className="option" onClick={() => socket.emit('choose', i)}><span>{w.emoji}</span>{w[lang]}</button>)}
            </div></>) : <h2>{drawer?.avatar} {drawer?.name} {t.choosing}</h2>}
          </div>
        )}
        {state.phase === 'results' && state.reveal && (
          <div className="overlay">
            <h3>{{ time: t.time_, allGuessed: t.allGuessed, drawerLeft: t.drawerLeft }[state.reveal.reason]}</h3>
            {state.reveal.word && <><p>{t.theWord}</p><h2 className="pop">{word(state.reveal.word)}</h2></>}
            {gains.length ? gains.map(p => <div key={p.id} className="gain">{p.avatar} {p.name} <b>+{state.reveal.gains[p.id]}</b></div>) : <p>{t.nobody}</p>}
          </div>
        )}
      </div>
      <div className="card chat">
        <div className="log" ref={log} aria-live="polite">
          {chat.map(m => m.system
            ? <div key={m.key} className={`sys ${m.system}`}>{typeof t[m.system] === 'function' ? t[m.system](m.name, m.points) : t[m.system]}</div>
            : <div key={m.key} className={m.secret ? 'secret' : ''}>{m.avatar} <b>{m.name}:</b> <bdi>{m.text}</bdi></div>)}
        </div>
        <form onSubmit={send}>
          <input value={text} maxLength={60} disabled={mine && state.phase === 'drawing'} placeholder={mine && state.phase === 'drawing' ? t.youDraw : t.type}
            onChange={e => setText(e.target.value)} aria-label={t.chat} />
          <button className="btn small" disabled={mine && state.phase === 'drawing'}>{t.send}</button>
        </form>
        {me?.guessed && <small>✅</small>}
      </div>
    </div>
  );
}

function Final({ state, t }) {
  const ranked = [...state.players].sort((a, b) => b.score - a.score);
  const winners = ranked.filter(p => p.score === ranked[0].score);
  const host = state.me === state.hostId;
  return (
    <section className="card narrow final">
      <Confetti />
      <h2>🏆 {t.final}</h2>
      <div className="winner pop">{winners.map(w => w.avatar).join(' ')}</div>
      <h3>{t.winner}: {winners.map(w => w.name).join('، ')}</h3>
      <Players state={state} t={t} ranked />
      {host ? <><button className="btn" onClick={() => socket.emit('start')}>🔁 {t.again}</button>
        <button className="btn alt" onClick={() => socket.emit('lobby')}>{t.toLobby}</button></> : <p>{t.waitHost}</p>}
    </section>
  );
}

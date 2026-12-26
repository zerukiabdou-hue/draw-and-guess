import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';
import logo from '../assets/logo.svg';
import emptyChat from '../assets/empty-chat.svg';

export const AVATARS = ['🦊','🐼','🐯','🐸','🐵','🦄','🐙','🐧','🦁','🐨','👾','🤖'];
const FUR = ['#fb923c','#e2e8f0','#facc15','#4ade80','#c08457','#f9a8d4','#f87171','#64748b','#fbbf24','#94a3b8','#a78bfa','#22d3ee'];

// original cat avatars, one look per server avatar id
export function Face({ id, size = 40 }) {
  if (id?.startsWith('/avatar/') || id?.startsWith('data:')) return <img className="face photo" src={id} width={size} height={size} alt="" />;
  const i = Math.max(0, AVATARS.indexOf(id));
  const eyes = i % 3;
  return (
    <svg className="face" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <circle cx="32" cy="32" r="32" fill={`hsl(${(i * 67 + 250) % 360} 55% 28%)`} />
      <path d="M13 30L12 9l16 11zM51 30l1-21-16 11z" fill={FUR[i]} />
      <ellipse cx="32" cy="37" rx="21" ry="19" fill={FUR[i]} />
      {eyes === 0 && <g fill="#1b1140"><circle cx="24" cy="35" r="3.8" /><circle cx="40" cy="35" r="3.8" /></g>}
      {eyes === 1 && <path d="M20 36q4-6 8 0M36 36q4-6 8 0" fill="none" stroke="#1b1140" strokeWidth="3" strokeLinecap="round" />}
      {eyes === 2 && <g fill="#1b1140"><rect x="16" y="31" width="14" height="8" rx="3" /><rect x="34" y="31" width="14" height="8" rx="3" /><path d="M29 33h6v2h-6z" /></g>}
      <path d="M29 42h6l-3 3.500zM32 45q-2 5-6 2M32 45q2 5 6 2" stroke="#1b1140" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

const ICONS = {
  plus: 'M12 5v14M5 12h14', link: 'M10 14a4 4 0 006 0l4-4a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-4 4a4 4 0 006 6l1-1', copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  play: 'M7 4l13 8-13 8z', send: 'M4 12l16-8-6 16-3-6zM11 14l9-10', exit: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9', globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18',
  clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 3', crown: 'M3 8l4 4 5-7 5 7 4-4-2 11H5z', bolt: 'M13 2L4 14h7l-1 8 10-13h-7z', trophy: 'M8 4h8v5a4 4 0 01-8 0zM8 6H4c0 3 2 5 4 5M16 6h4c0 3-2 5-4 5M12 13v4M8 21h8M10 17h4v4h-4z',
  users: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 3a4 4 0 010 8M18 15c3 1 4 3 4 6', home: 'M3 11l9-8 9 8M5 10v11h14V10'
};
export const Icon = ({ name, size = 20 }) => (
  <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>
);

export const Logo = ({ big }) => (
  <span className={big ? 'brand big' : 'brand'} dir="ltr">
    <img src={logo} alt="" />
    <span className="word" aria-label="Doodlio">{[...'Doodlio'].map((c, i) => <b key={i} aria-hidden="true">{c}</b>)}
      <svg viewBox="0 0 200 16" preserveAspectRatio="none" aria-hidden="true"><path d="M4 11Q28 2 52 9T100 9T148 8T196 5" /></svg>
    </span>
  </span>
);

export const Confetti = () => (
  <div className="confetti" aria-hidden="true">{Array.from({ length: 70 }, (_, i) =>
    <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 20) / 9}s`, background: ['#a855f7', '#22d3ee', '#ffd166', '#f472b6'][i % 4] }} />)}</div>
);

export const Spinner = ({ label }) => <div className="spinner" role="status"><i /><i /><i /><span>{label}</span></div>;

export function Players({ state, t, ranked, slots, blocked, onBlock }) {
  const list = ranked ? [...state.players].sort((a, b) => b.score - a.score) : state.players;
  return (
    <ul className="players">
      {list.map((p, i) => (
        <li key={p.id} className={[p.guessed && 'got', !p.online && 'off', p.id === state.drawerId && 'drawing', p.id === state.me && 'me'].filter(Boolean).join(' ')}>
          {ranked && <b className="rank">{i + 1}</b>}<Face id={p.avatar} />
          <span className="pname">{p.name}{p.id === state.hostId && <span className="gold" title={t.host}> <Icon name="crown" size={14} /></span>}
            {p.id === state.drawerId && <small>✏️ {t.drawerTag}</small>}{p.guessed && <small className="ok">✓ {t.gotIt}</small>}</span>
          {ranked && <b key={p.score} className="score">{p.score}</b>}
          {state.settings.teams && state.teamInfo[p.team] && <i className="team" style={{ background: state.teamInfo[p.team].color }} title={state.teamInfo[p.team].name || t.teamNames[p.team]} />}
          {onBlock && p.id !== state.me && <span className="acts">
            <button title={t.block} aria-label={`${t.block} ${p.name}`} aria-pressed={blocked.includes(p.id)} className={blocked.includes(p.id) ? 'on' : ''} onClick={() => onBlock(p.id)}>🚫</button>
            <button title={t.report} aria-label={`${t.report} ${p.name}`} onClick={() => window.confirm(`${t.report} ${p.name}?`) && socket.emit('report', p.id)}>🚩</button>
            {state.me === state.hostId && <button title={t.kick} aria-label={`${t.kick} ${p.name}`} onClick={() => window.confirm(`${t.kick} ${p.name}?`) && socket.emit('kick', p.id)}>✖</button>}
          </span>}
        </li>
      ))}
      {Array.from({ length: slots ?? 0 }, (_, i) => <li key={i} className="slot"><i>…</i><span className="pname">{t.waitingPlayer}</span></li>)}
    </ul>
  );
}

export function Chat({ t, chat, muted }) {
  const [text, setText] = useState('');
  const log = useRef(null);
  useEffect(() => { log.current.scrollTop = log.current.scrollHeight; }, [chat]);
  const send = e => { e.preventDefault(); if (text.trim()) socket.emit('chat', text); setText(''); };
  return (
    <div className="panel chat">
      <h3>{t.chat}</h3>
      <div className="log" ref={log} aria-live="polite">
        {!chat.length && <div className="empty"><img src={emptyChat} alt="" /><p>{t.emptyChat}</p></div>}
        {chat.map(m => m.system
          ? <div key={m.key} className={`sys ${m.system}`}>{typeof t[m.system] === 'function' ? t[m.system](m.name, m.points) : t[m.system]}</div>
          : <div key={m.key} className={m.secret ? 'msg secret' : 'msg'}><Face id={m.avatar} size={30} /><div><b>{m.name}</b><bdi>{m.text}</bdi></div></div>)}
      </div>
      <form onSubmit={send}>
        <input value={text} maxLength={60} disabled={muted} placeholder={muted ? t.youDraw : t.type} onChange={e => setText(e.target.value)} aria-label={t.chat} />
        <button className="btn square" disabled={muted} aria-label={t.send}><Icon name="send" /></button>
      </form>
    </div>
  );
}

export function Countdown({ state }) {
  const [left, setLeft] = useState(Math.ceil(state.msLeft / 1000));
  useEffect(() => {
    const end = Date.now() + state.msLeft;
    const tick = () => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    tick(); const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [state]);
  return <b className={left <= 10 ? 'timer low' : 'timer'}><Icon name="clock" />{String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}</b>;
}

export function Podium({ entries, t }) {
  return (
    <div className="podium">
      {entries.slice(0, 3).map((e, i) => (
        <div key={e.id} className={`place p${i + 1}`}>
          {i === 0 && <span className="gold"><Icon name="crown" size={28} /></span>}
          <Face id={e.avatar} size={i === 0 ? 64 : 52} />
          <div className="block"><b>{e.name}</b><strong>{e.value}</strong><small>{t.pts}</small></div>
        </div>
      ))}
    </div>
  );
}

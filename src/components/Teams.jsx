import { useEffect, useState } from 'react';
import { socket } from '../socket.js';
import { Face } from './ui.jsx';

const COLORS = ['#a855f7', '#22d3ee', '#fbbf24', '#f43f5e', '#22c55e', '#3b82f6', '#f97316', '#ec4899'];
export const teamName = (state, t, i) => state.teamInfo[i]?.name || t.teamNames[i];

export function TeamScore({ state, t }) {
  return <div className="teamscore">{state.teamScore.map((score, i) => <span key={i} style={{ borderColor: state.teamInfo[i].color }}>{teamName(state, t, i)}<b>{score}</b></span>)}</div>;
}

function TeamName({ state, t, i }) {
  const saved = state.teamInfo[i].name;
  const [text, setText] = useState(saved);
  useEffect(() => setText(saved), [saved]);
  const save = () => text !== saved && socket.emit('team-info', { team: i, name: text });
  return <input className="tname" maxLength={18} value={text} placeholder={t.teamNames[i]} aria-label={t.teamName}
    onChange={e => setText(e.target.value)} onBlur={save} onKeyDown={e => e.key === 'Enter' && save()} />;
}

export default function TeamBoard({ state, t }) {
  const host = state.me === state.hostId;
  return (
    <div className="teamboard">
      {host && <button type="button" className="chip" onClick={() => socket.emit('shuffle-teams')}>🎲 {t.shuffle}</button>}
      <div className="cols">{state.teamInfo.map((team, i) => (
        <section key={i} style={{ borderColor: team.color }}>
          {host ? <TeamName state={state} t={t} i={i} /> : <b>{teamName(state, t, i)}</b>}
          {host && <div className="dotsrow">{COLORS.map(c => <button type="button" key={c} aria-label={c} aria-pressed={team.color === c} style={{ background: c }} onClick={() => socket.emit('team-info', { team: i, color: c })} />)}</div>}
          {state.players.filter(p => p.team === i).map(p => (
            <div key={p.id} className="member"><Face id={p.avatar} size={28} /><span>{p.name}</span>
              {host && <select aria-label={`${t.moveTo} ${p.name}`} value={i} onChange={e => socket.emit('team', { id: p.id, team: Number(e.target.value) })}>
                {state.teamInfo.map((_, k) => <option key={k} value={k}>{teamName(state, t, k)}</option>)}
              </select>}
            </div>))}
        </section>))}
      </div>
    </div>
  );
}

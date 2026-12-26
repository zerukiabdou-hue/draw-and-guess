import { useState } from 'react';
import { socket } from '../socket.js';
import waiting from '../assets/waiting.svg';
import { Players, Chat, Icon } from '../components/ui.jsx';
import TeamBoard from '../components/Teams.jsx';
import { Settings } from './Entry.jsx';

function OwnWords({ state, t }) {
  const [text, setText] = useState(state.custom.join('، '));
  const save = () => socket.emit('custom', text.split(/[,،\n]/));
  return (
    <label className="own">{t.ownWords} ({state.customCount})
      <textarea rows={3} value={text} placeholder={t.ownHint} onChange={e => setText(e.target.value)} onBlur={save} />
      <button type="button" className="chip" onClick={save}>{t.save}</button>
    </label>
  );
}

export default function Lobby({ state, t, chat, blocked, onBlock }) {
  const [copied, setCopied] = useState(false);
  const host = state.me === state.hostId;
  const link = `${location.origin}${location.pathname}?room=${state.code}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { window.prompt(t.copy, link); }
  };
  const enough = state.canStart;
  return (
    <div className="lobby">
      <div className="panel">
        <h3><Icon name="users" /> {t.players} ({state.players.length}/12)</h3>
        <Players state={state} t={t} slots={Math.max(0, 4 - state.players.length)} blocked={blocked} onBlock={onBlock} />
      </div>
      <div className="panel center">
        <div className="code" dir="ltr">#{state.code}</div>
        <div className="invite"><input readOnly dir="ltr" value={link} aria-label={t.copy} onFocus={e => e.target.select()} />
          <button className="btn" onClick={copy}><Icon name="copy" />{copied ? t.copied : t.copyShort}</button></div>
        <img className="illus big" src={waiting} alt="" />
        <h2>{t.lobby}<span className="dots"><i>.</i><i>.</i><i>.</i></span></h2>
        <Settings t={t} value={state.settings} disabled={!host} onChange={s => socket.emit('settings', s)} />
        {state.settings.teams && <TeamBoard state={state} t={t} />}
        {!state.settings.public && (host ? <OwnWords state={state} t={t} /> : state.customCount > 0 && <p>⭐ {t.ownWords}: {state.customCount}</p>)}
        {host ? <button className="btn wide" disabled={!enough} onClick={() => socket.emit('start')}><Icon name="play" />{enough ? t.start : state.settings.teams ? t.needTeams(state.settings.teamCount * 2) : ['phone', 'everyone', 'faker'].includes(state.settings.mode) ? t.need3 : t.need2}</button> : <p>{t.waitHost}</p>}
      </div>
      <Chat t={t} chat={chat} />
    </div>
  );
}

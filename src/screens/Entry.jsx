import { useState } from 'react';
import room from '../assets/room.svg';
import { AVATARS, Face, Icon, Spinner } from '../components/ui.jsx';
import { store, local, invite } from '../store.js';

export function Stepper({ label, value, options, onChange, disabled }) {
  const i = options.indexOf(value);
  return (
    <div className="stepper"><span>{label}</span>
      <div dir="ltr">
        <button type="button" aria-label={`${label} −`} disabled={disabled || i <= 0} onClick={() => onChange(options[i - 1])}>−</button>
        <output>{value}</output>
        <button type="button" aria-label={`${label} +`} disabled={disabled || i >= options.length - 1} onClick={() => onChange(options[i + 1])}>+</button>
      </div>
    </div>
  );
}

export function Settings({ t, value, onChange, disabled }) {
  const pick = (key, label, names) => (
    <label className="pick">{label}
      <select disabled={disabled} value={value[key]} onChange={e => onChange({ ...value, [key]: e.target.value })}>
        {Object.entries(names).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
    </label>
  );
  const toggle = (key, label) => (
    <div className="stepper"><span>{label}</span>
      <button type="button" role="switch" aria-label={label} aria-checked={value[key]} disabled={disabled} className={value[key] ? 'switch on' : 'switch'}
        onClick={() => onChange({ ...value, [key]: !value[key] })}>{value[key] ? t.on : t.off}</button>
    </div>
  );
  return (
    <div className="settings">
      <p className="goal">🏆 {value.teams ? t.teamGoal : t.goal}</p>
      <Stepper label={t.time} value={value.drawTime} options={[30, 60, 90, 120]} disabled={disabled} onChange={drawTime => onChange({ ...value, drawTime })} />
      {pick('mode', t.mode, t.modes)}
      {pick('category', t.category, t.categories)}
      {toggle('hints', t.hints)}
      {toggle('teams', t.teams)}
      {toggle('public', t.publicRoom)}
      {value.public && <p className="note">{t.publicNote}</p>}
    </div>
  );
}

export default function Entry({ mode, t, busy, onBack, onSubmit }) {
  const [name, setName] = useState(store.get(local, 'name') || '');
  const [avatar, setAvatar] = useState(() => AVATARS[Math.floor(Math.random() * AVATARS.length)]);
  const [code, setCode] = useState(invite());
  const [settings, setSettings] = useState({ drawTime: 60, hints: true, mode: 'normal', category: 'all', teams: false, public: false });
  const create = mode === 'create';
  const submit = e => {
    e.preventDefault(); store.set(local, 'name', name);
    onSubmit(mode, { name, avatar, code, settings });
  };
  return (
    <form className="panel narrow" onSubmit={submit}>
      <img className="illus" src={room} alt="" />
      <h2>{create ? t.create : t.join}</h2>
      <label>{t.name}<input required maxLength={16} value={name} onChange={e => setName(e.target.value)} autoFocus /></label>
      <span className="muted">{t.avatar}</span>
      <div className="avatars">{AVATARS.map(a => <button type="button" key={a} aria-label={`${t.avatar} ${AVATARS.indexOf(a) + 1}`} aria-pressed={a === avatar}
        className={a === avatar ? 'av on' : 'av'} onClick={() => setAvatar(a)}><Face id={a} size={44} /></button>)}</div>
      {!create && <label>{t.code}<input className="codein" required maxLength={6} dir="ltr" value={code} onChange={e => setCode(e.target.value.toUpperCase())} /></label>}
      {create && <Settings t={t} value={settings} onChange={setSettings} />}
      {busy ? <Spinner label={t.connecting} /> : <button className="btn">{create ? t.create : t.joinBtn}</button>}
      <button type="button" className="chip" onClick={onBack}>{t.back}</button>
    </form>
  );
}

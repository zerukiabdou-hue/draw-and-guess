import { useState } from 'react';
import { AVATARS, Face, Icon, Spinner } from '../components/ui.jsx';
import { store, local, invite } from '../store.js';
import { shrinkPhoto } from '../photo.js';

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

const PARTY = ['phone', 'everyone', 'faker'];

export function Settings({ t, value, onChange, disabled, compact }) {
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
      <p className="goal">🏆 {value.teams ? t.teamGoal(value.target) : t.goal(value.target)}</p>
      <Stepper label={t.targetLabel} value={value.target} options={[60, 120, 200, 300]} disabled={disabled} onChange={target => onChange({ ...value, target })} />
      <Stepper label={t.time} value={value.drawTime} options={[30, 60, 90, 120]} disabled={disabled} onChange={drawTime => onChange({ ...value, drawTime })} />
      {!compact && pick('mode', t.mode, t.modes)}
      {!compact && pick('category', t.category, t.categories)}
      {toggle('hints', t.hints)}
      {!PARTY.includes(value.mode) && toggle('teams', t.teams)}
      {value.teams && <Stepper label={t.teamCount} value={value.teamCount} options={[2, 3, 4]} disabled={disabled} onChange={teamCount => onChange({ ...value, teamCount })} />}
      {value.teams && toggle('steal', t.steal)}
      {t.modeHelp[value.mode] && <p className="note">{t.modeHelp[value.mode]}</p>}
      {toggle('public', t.publicRoom)}
      {value.public && <p className="note">{t.publicNote}</p>}
    </div>
  );
}

const EMOJI = { normal: '🎨', blind: '🙈', oneline: '➰', phone: '📞', everyone: '👥', faker: '🕵️', all: '🌍', food: '🍕', animals: '🐪', algeria: '🇩🇿', things: '🏠' };
function Tiles({ label, names, value, onPick }) {
  return (
    <div className="tiles"><span className="muted">{label}</span>
      <div>{Object.entries(names).map(([k, v]) => (
        <button type="button" key={k} aria-pressed={value === k} className={value === k ? 'tile on' : 'tile'} onClick={() => onPick(k)}>
          <b>{EMOJI[k]}</b>{v.replace(/\p{Extended_Pictographic}|\p{Regional_Indicator}/gu, '').trim()}
        </button>))}
      </div>
    </div>
  );
}

export default function Entry({ mode, t, busy, onBack, onSubmit }) {
  const [name, setName] = useState(store.get(local, 'name') || '');
  const [avatar, setAvatar] = useState(() => AVATARS[Math.floor(Math.random() * AVATARS.length)]);
  const [photo, setPhoto] = useState(() => store.get(local, 'photo') || '');
  const [photoError, setPhotoError] = useState(false);
  const [code, setCode] = useState(invite());
  const [settings, setSettings] = useState({ drawTime: 60, hints: true, mode: 'normal', category: 'all', teams: false, teamCount: 2, steal: true, public: false, target: 120 });
  const create = mode === 'create';
  const choosePhoto = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try { const data = await shrinkPhoto(file); setPhoto(data); store.set(local, 'photo', data); setPhotoError(false); }
    catch { setPhotoError(true); }
  };
  const submit = e => {
    e.preventDefault(); store.set(local, 'name', name);
    onSubmit(mode, { name, avatar, photo, code, settings });
  };

  const profile = (
    <div className="col profile">
      <div className="preview">
        <Face id={photo || avatar} size={108} />
        <label className="upload">📷 {t.upload}<input type="file" accept="image/*" onChange={choosePhoto} /></label>
        {photo && <button type="button" className="chip" onClick={() => { setPhoto(''); store.set(local, 'photo', null); }}>{t.removePhoto}</button>}
        {photoError && <p className="note">{t.badPhoto}</p>}
        {photo && settings.public && create && <p className="note">{t.photoPublic}</p>}
      </div>
      <label>{t.name}<input required maxLength={16} value={name} onChange={e => setName(e.target.value)} /></label>
      <span className="muted">{t.avatar}</span>
      <div className="avatars">{AVATARS.map((a, i) => <button type="button" key={a} aria-label={`${t.avatar} ${i + 1}`} aria-pressed={!photo && a === avatar}
        className={!photo && a === avatar ? 'av on' : 'av'} onClick={() => { setAvatar(a); setPhoto(''); store.set(local, 'photo', null); }}><Face id={a} size={44} /></button>)}</div>
      {!create && <label>{t.code}<input className="codein" required maxLength={6} dir="ltr" value={code} onChange={e => setCode(e.target.value.toUpperCase())} /></label>}
    </div>
  );

  const options = (
    <div className="col">
      <Tiles label={t.mode} names={t.modes} value={settings.mode} onPick={v => setSettings({ ...settings, mode: v, teams: PARTY.includes(v) ? false : settings.teams })} />
      <Tiles label={t.category} names={t.categories} value={settings.category} onPick={v => setSettings({ ...settings, category: v })} />
      <Settings t={t} value={settings} onChange={setSettings} compact />
    </div>
  );

  return (
    <form className={`panel entry ${create ? 'd3' : 'narrow'}`} onSubmit={submit}>
      <h2>{create ? t.create : t.join}</h2>
      <div className="cols">
        {profile}
        {create && options}
      </div>
      {busy ? <Spinner label={t.connecting} /> : <button className="btn">{create ? t.create : t.joinBtn}</button>}
      <button type="button" className="chip" onClick={onBack}>{t.back}</button>
    </form>
  );
}

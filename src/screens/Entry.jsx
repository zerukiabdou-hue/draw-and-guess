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
      <Stepper label="نقاط الفوز" value={value.winTarget ?? 120} options={[60, 120, 200, 300]} disabled={disabled} onChange={winTarget => onChange({ ...value, winTarget })} />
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
  const [avatar, setAvatar] = useState(() => store.get(local, 'avatar') || AVATARS[Math.floor(Math.random() * AVATARS.length)]);
  const [photoError, setPhotoError] = useState('');
  const [code, setCode] = useState(invite());
  const [settings, setSettings] = useState({ drawTime: 60, winTarget: 120, hints: true, mode: 'normal', category: 'all', teams: false, public: false });
  const create = mode === 'create';
  const submit = e => {
    e.preventDefault(); store.set(local, 'name', name); store.set(local, 'avatar', avatar);
    onSubmit(mode, { name, avatar, code, settings });
  };
  return (
    <form className="panel narrow" onSubmit={submit}>
      <div className="entry-heading"><img className="illus" src={room} alt="" /><div><span className="eyebrow">DOODLIO • PLAY WITH FRIENDS</span><h2>{create ? t.create : t.join}</h2><p>جهّز شخصيتك واضبط غرفتك قبل الانطلاق</p></div></div>
      <section className="profile-card"><div className="profile-preview"><Face id={avatar} size={76} /><span>معاينة الشخصية</span></div><div className="profile-fields"><label>{t.name}<input required maxLength={16} value={name} onChange={e => setName(e.target.value)} autoFocus /></label><label className="upload-photo">📷 اختر صورة من جهازك<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e => { const file=e.target.files?.[0]; if(!file)return; if(file.size>8*1024*1024){setPhotoError('حجم الصورة كبير، اختر صورة أقل من 8MB');return;} try { const img=new Image(); const url=URL.createObjectURL(file); img.onload=()=>{const c=document.createElement('canvas');c.width=128;c.height=128;const x=c.getContext('2d');const scale=Math.max(128/img.width,128/img.height);const w=img.width*scale,h=img.height*scale;x.drawImage(img,(128-w)/2,(128-h)/2,w,h);const data=c.toDataURL('image/jpeg',.72);setAvatar(data);setPhotoError('');URL.revokeObjectURL(url);};img.onerror=()=>{setPhotoError('تعذر قراءة الصورة');URL.revokeObjectURL(url);};img.src=url;}catch{setPhotoError('تعذر تحميل الصورة');} }} /></label>{photoError&&<small className="photo-error">{photoError}</small>}</div></section>
      <details className="avatar-picks"><summary>أو اختر شخصية جاهزة</summary><div className="avatars">{AVATARS.map(a => <button type="button" key={a} aria-label={`${t.avatar} ${AVATARS.indexOf(a) + 1}`} aria-pressed={a === avatar} className={a === avatar ? 'av on' : 'av'} onClick={() => setAvatar(a)}><Face id={a} size={38} /></button>)}</div></details>
      {!create && <label>{t.code}<input className="codein" required maxLength={6} dir="ltr" value={code} onChange={e => setCode(e.target.value.toUpperCase())} /></label>}
      {create && <section className="room-settings-card"><h3>⚙️ إعدادات الغرفة</h3><Settings t={t} value={settings} onChange={setSettings} /></section>}
      {busy ? <Spinner label={t.connecting} /> : <button className="btn">{create ? t.create : t.joinBtn}</button>}
      <button type="button" className="chip" onClick={onBack}>{t.back}</button>
    </form>
  );
}

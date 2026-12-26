import { useEffect, useState } from 'react';
import { socket } from '../socket.js';
import mascot from '../assets/mascot.svg';
import { Icon, Logo } from '../components/ui.jsx';

function PublicRooms({ t, onPick }) {
  const [rooms, setRooms] = useState([]);
  useEffect(() => {
    const load = () => socket.emit('rooms', setRooms);
    load(); const id = setInterval(load, 4000);
    return () => clearInterval(id);
  }, []);
  return (
    <section className="panel public">
      <h3><Icon name="globe" /> {t.publicRooms}</h3>
      {!rooms.length && <p>{t.noPublic}</p>}
      {rooms.map(r => (
        <button key={r.code} className="room" onClick={() => onPick(r.code)}>
          <b>{r.host}</b><span>{t.categories[r.category]}</span><span>👥 {r.players}/12</span><em>{r.playing ? t.playing : t.waiting}</em>
        </button>
      ))}
    </section>
  );
}

function Android({ t }) {
  // hidden inside the Android app itself or an installed web app
  if (navigator.userAgent.includes('DoodlioApp') || matchMedia('(display-mode: standalone)').matches) return null;
  return (
    <div className="android">
      <a className="btn ghost" href="/doodlio.apk" download="Doodlio.apk">📱 {t.android}</a>
      <small>{t.androidHelp}</small>
    </div>
  );
}

export default function Home({ t, online, onCreate, onJoin, onPick }) {
  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <span className="live"><i />{online === null ? t.connecting : <><b>{online}</b> {t.onlineNow}</>}</span>
          <Logo big />
          <h1>{t.headline}</h1>
          <p className="lead">{t.lead}</p>
          <div className="cta">
            <button className="btn" onClick={onCreate}><Icon name="plus" />{t.create}</button>
            <button className="btn ghost" onClick={onJoin}><Icon name="link" />{t.join}</button>
          </div>
          <Android t={t} />
        </div>
        <div className="hero-art">
          <img src={mascot} alt={t.mascotAlt} />
          {['✏️', '🎨', '⭐', '🖌️', '💡'].map((d, i) => <span key={d} aria-hidden="true" className={`float f${i}`}>{d}</span>)}
        </div>
      </section>
      <PublicRooms t={t} onPick={onPick} />
      <ul className="features">
        {t.features.map(([icon, title, text]) => <li key={title} className="panel"><Icon name={icon} size={28} /><h3>{title}</h3><p>{text}</p></li>)}
      </ul>
    </>
  );
}

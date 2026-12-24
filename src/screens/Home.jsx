import mascot from '../assets/mascot.svg';
import { Icon, Logo } from '../components/ui.jsx';

export default function Home({ t, online, onCreate, onJoin }) {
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
        </div>
        <div className="hero-art">
          <img src={mascot} alt={t.mascotAlt} />
          {['✏️', '🎨', '⭐', '🖌️', '💡'].map((d, i) => <span key={d} aria-hidden="true" className={`float f${i}`}>{d}</span>)}
        </div>
      </section>
      <ul className="features">
        {t.features.map(([icon, title, text]) => <li key={title} className="panel"><Icon name={icon} size={28} /><h3>{title}</h3><p>{text}</p></li>)}
      </ul>
    </>
  );
}

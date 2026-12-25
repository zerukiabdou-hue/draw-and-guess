import { useMemo } from 'react';
import { socket } from '../socket.js';
import winner from '../assets/winner.svg';
import { Players, Podium, Confetti, Icon, Face } from '../components/ui.jsx';
import { toPicture } from '../components/Canvas.jsx';

function Gallery({ t, lang, gallery }) {
  const pictures = useMemo(() => gallery.map(d => ({ ...d, url: toPicture(d) })), [gallery]);
  if (!pictures.length) return null;
  return (
    <>
      <h3 className="mid">🖼️ {t.album}</h3>
      <div className="gallery">{pictures.map(d => (
        <figure key={d.id}>
          <img src={d.url} alt={d.word[lang]} />
          <figcaption><b>{d.word.emoji} {d.word[lang]}</b><small>{d.name}</small></figcaption>
          <a className="chip" href={d.url} download={`doodlio-${d.word.en}.png`}>⬇️ {t.download}</a>
        </figure>
      ))}</div>
    </>
  );
}

export default function Final({ state, t, lang, gallery }) {
  const ranked = [...state.players].sort((a, b) => b.score - a.score);
  const winners = ranked.filter(p => p.score === ranked[0].score);
  const host = state.me === state.hostId;
  const { teams } = state.settings, [a, b] = state.teamScore;
  const title = !teams ? winners.map(w => w.name).join(' · ') : a === b ? t.draw : t.teamNames[a > b ? 0 : 1];
  const awards = [['artist', '🎨'], ['fastest', '⚡'], ['loved', '😍']].filter(([k]) => state.awards?.[k]);
  return (
    <section className="panel narrow final">
      <Confetti />
      <span className="bigcrown gold"><Icon name="crown" size={56} /></span>
      <img className="illus big pop" src={winner} alt="" />
      <div className="ribbon">{t.winner}</div>
      <h2>{title}</h2>
      {teams && <div className="teamscore">{[0, 1].map(i => <span key={i} className={`t${i}`}>{t.teamNames[i]}<b>{state.teamScore[i]}</b></span>)}</div>}
      <Podium t={t} entries={ranked.map(p => ({ id: p.id, name: p.name, avatar: p.avatar, value: p.score }))} />
      {ranked.length > 3 && <Players state={state} t={t} ranked />}
      {awards.length > 0 && <div className="awards">{awards.map(([k, icon]) => {
        const w = state.awards[k];
        return <div key={k}><span>{icon} {t.awards[k]}</span><Face id={w.avatar} size={44} /><b>{w.name}</b>{k === 'fastest' && <small>{w.fastest} {t.sec}</small>}</div>;
      })}</div>}
      <Gallery t={t} lang={lang} gallery={gallery} />
      {host ? <><button className="btn wide" onClick={() => socket.emit('start')}>{t.again}</button>
        <button className="btn ghost wide" onClick={() => socket.emit('lobby')}><Icon name="home" />{t.toLobby}</button></> : <p>{t.waitHost}</p>}
    </section>
  );
}

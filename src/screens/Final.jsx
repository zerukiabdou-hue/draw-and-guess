import { useMemo } from 'react';
import { socket } from '../socket.js';
import winner from '../assets/winner.svg';
import { Players, Podium, Confetti, Icon, Face } from '../components/ui.jsx';
import { TeamScore, teamName } from '../components/Teams.jsx';
import { toPicture } from '../components/Canvas.jsx';

function Album({ t, album }) {
  const chains = useMemo(() => album.map(c => ({ owner: c.owner, items: c.items.map(i => (i.ops ? { by: i.by, url: toPicture(i) } : i)) })), [album]);
  return (
    <div className="album">{chains.map((c, n) => (
      <section key={n}>
        <h3>📞 {t.chainOf(c.owner)}</h3>
        {c.items.map((i, k) => <div key={k} className="link"><small>{i.by}</small>{i.url ? <img src={i.url} alt="" /> : <p>{i.text}</p>}</div>)}
      </section>
    ))}</div>
  );
}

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

export default function Final({ state, t, lang, gallery, album }) {
  const ranked = [...state.players].sort((a, b) => b.score - a.score);
  const winners = ranked.filter(p => p.score === ranked[0].score);
  const host = state.me === state.hostId;
  const { teams } = state.settings, best = Math.max(...state.teamScore);
  const top = state.teamScore.map((score, i) => (score === best ? i : -1)).filter(i => i >= 0);
  const title = !teams ? winners.map(w => w.name).join(' · ') : top.length > 1 ? t.draw : teamName(state, t, top[0]);
  const awards = [['artist', '🎨'], ['fastest', '⚡'], ['loved', '😍']].filter(([k]) => state.awards?.[k]);
  if (album) return (
    <div className="panel final">
      <h2>{t.album}</h2>
      <Album t={t} album={album} />
      {host ? <><button className="btn wide" disabled={!state.canStart} onClick={() => socket.emit('start')}>{t.again}</button>
        <button className="btn ghost wide" onClick={() => socket.emit('lobby')}>{t.toLobby}</button></> : <p>{t.waitHost}</p>}
    </div>
  );
  return (
    <section className="panel narrow final">
      <Confetti />
      <span className="bigcrown gold"><Icon name="crown" size={56} /></span>
      <img className="illus big pop" src={winner} alt="" />
      <div className="ribbon">{t.winner}</div>
      <h2>{title}</h2>
      {teams && <TeamScore state={state} t={t} />}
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

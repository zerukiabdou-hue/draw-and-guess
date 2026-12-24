import { socket } from '../socket.js';
import winner from '../assets/winner.svg';
import { Players, Podium, Confetti, Icon } from '../components/ui.jsx';

export default function Final({ state, t }) {
  const ranked = [...state.players].sort((a, b) => b.score - a.score);
  const winners = ranked.filter(p => p.score === ranked[0].score);
  const host = state.me === state.hostId;
  return (
    <section className="panel narrow final">
      <Confetti />
      <span className="bigcrown gold"><Icon name="crown" size={56} /></span>
      <img className="illus big pop" src={winner} alt="" />
      <div className="ribbon">{t.winner}</div>
      <h2>{winners.map(w => w.name).join(' · ')}</h2>
      <Podium t={t} entries={ranked.map(p => ({ id: p.id, name: p.name, avatar: p.avatar, value: p.score }))} />
      {ranked.length > 3 && <Players state={state} t={t} ranked />}
      {host ? <><button className="btn wide" onClick={() => socket.emit('start')}>{t.again}</button>
        <button className="btn ghost wide" onClick={() => socket.emit('lobby')}><Icon name="home" />{t.toLobby}</button></> : <p>{t.waitHost}</p>}
    </section>
  );
}

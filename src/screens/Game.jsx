import { useEffect, useState } from 'react';
import { socket } from '../socket.js';
import Canvas from '../components/Canvas.jsx';
import { TeamScore } from '../components/Teams.jsx';
import { Players, Chat, Countdown, Confetti, Face, Podium } from '../components/ui.jsx';

const REACTIONS = ['😂', '🔥', '👏', '😍', '🤔'];

function Reactions({ t, blocked, show }) {
  const [flying, setFlying] = useState([]);
  useEffect(() => {
    let n = 0;
    const onReact = ({ emoji, from }) => {
      if (blocked.includes(from)) return;
      const key = `${Date.now()}-${n++}`;
      setFlying(f => [...f.slice(-20), { key, emoji, left: 10 + Math.random() * 80 }]);
      setTimeout(() => setFlying(f => f.filter(x => x.key !== key)), 2200);
    };
    socket.on('react', onReact);
    return () => socket.off('react', onReact);
  }, [blocked]);
  return (
    <>
      <div className="flying" aria-hidden="true">{flying.map(f => <span key={f.key} style={{ left: `${f.left}%` }}>{f.emoji}</span>)}</div>
      {show && <div className="reactions">{REACTIONS.map(e => <button key={e} aria-label={`${t.react} ${e}`} onClick={() => socket.emit('react', e)}>{e}</button>)}</div>}
    </>
  );
}

export default function Game({ state, t, lang, chat, canvasData, blocked, onBlock }) {
  const myTurnToGuess = state.guesser;
  const drawer = state.players.find(p => p.id === state.drawerId);
  const me = state.players.find(p => p.id === state.me);
  const mine = state.me === state.drawerId;
  const word = w => w && `${w.emoji} ${w[lang]}`;
  const last = chat.at(-1);
  const gains = state.reveal ? state.players.filter(p => state.reveal.gains[p.id])
    .map(p => ({ id: p.id, name: p.name, avatar: p.avatar, points: state.reveal.gains[p.id] }))
    .sort((a, b) => b.points - a.points) : [];

  return (
    <div className={`game ${mine ? 'is-drawer' : 'is-guesser'}`}>
      {state.phase === 'drawing' && me?.guessed && <Confetti />}
      {state.phase === 'drawing' && last?.system === 'guessed' && <div key={last.key} className="toast" role="status">🎉 {t.guessed(last.name, last.points)}</div>}
      <div className="panel status">
        <span className="round">{t.round} {state.round}<br />🏆 {state.target}</span>
        <div className="role">
          <small>{mine ? t.youAreDrawer : me?.guessed ? t.youGotIt : state.stealing && myTurnToGuess && me?.team !== drawer?.team ? t.stealNow : state.phase !== 'drawing' || myTurnToGuess ? t.youGuess : t.otherTeam}</small>
          <strong>{state.word ? word(state.word) : <>{drawer?.name} {state.phase === 'choosing' ? t.choosing : t.isDrawing}</>}</strong>
          {!state.word && state.hint && <div className="hint" aria-label={t.hints} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
            {state.hint[lang].map((c, i) => <span key={i} className={c === ' ' ? 'gap' : c === '_' ? '' : 'shown'}>{c === '_' || c === ' ' ? '' : c}</span>)}
            <small>({state.hint[lang].filter(c => c !== ' ').length})</small>
          </div>}
        </div>
        <Countdown state={state} />
      </div>
      <aside className="panel side"><h3>{t.leaderboard}</h3>
        {state.settings.teams && <TeamScore state={state} t={t} />}
        <Players state={state} t={t} ranked blocked={blocked} onBlock={onBlock} /></aside>
      <div className="stage">
        <Canvas canDraw={mine && state.phase === 'drawing'} t={t} canvasData={canvasData} mode={state.settings.mode} />
        <Reactions t={t} blocked={blocked} show={state.phase === 'drawing' && !mine} />
      </div>
      <Chat t={t} chat={chat} muted={mine && state.phase === 'drawing'} />

      {state.phase === 'choosing' && (
        <div className="modal">
          <div className="panel sheet">
            <Countdown state={state} />
            {state.options ? (<><h2>{t.choose}</h2><p>{t.secretHint}</p><div className="options">
              {state.options.map((w, i) => <button key={w.en} className="option" onClick={() => socket.emit('choose', i)}><span>{w.emoji}</span>{w[lang]}<small>{t.levels[(w.level ?? 1) - 1]}</small></button>)}
            </div></>) : <><Face id={drawer?.avatar} size={96} /><h2>{drawer?.name} {t.choosing}</h2><p>{t.getReady}</p></>}
          </div>
        </div>
      )}
      {state.phase === 'results' && state.reveal && (
        <div className="modal">
          <Confetti />
          <div className="panel sheet">
            <h2>{t.roundResults}</h2>
            <p>{{ time: t.time_, allGuessed: t.allGuessed, drawerLeft: t.drawerLeft, stolen: t.stolen }[state.reveal.reason]}</p>
            {state.reveal.word && <div className="answer pop"><small>{t.theWord}</small>{word(state.reveal.word)}</div>}
            {gains.length ? <Podium t={t} entries={gains.map(g => ({ ...g, value: `+${g.points}` }))} /> : <p>{t.nobody}</p>}
            {gains.slice(3).map(g => <div key={g.id} className="gain">{g.name} <b>+{g.points}</b></div>)}
          </div>
        </div>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import { socket } from '../socket.js';
import Canvas, { toPicture } from '../components/Canvas.jsx';
import { Players, Chat, Countdown } from '../components/ui.jsx';

function TextTurn({ t, state, prompt }) {
  const [text, setText] = useState('');
  const picture = useMemo(() => prompt?.ops && toPicture(prompt), [prompt]);
  const send = e => { e.preventDefault(); if (text.trim()) socket.emit('submit', { text }); };
  return (
    <div className="panel turn">
      {picture && <img className="shot" src={picture} alt="" />}
      <h2>{state.phase === 'write' ? t.writeSentence : t.describe}</h2>
      {state.party.done ? <p>{t.waitOthers} ({state.party.doneCount}/{state.party.count})</p> : (
        <form className="say" onSubmit={send}><input autoFocus maxLength={80} value={text} onChange={e => setText(e.target.value)} placeholder={t.sentenceHint} />
          <button className="btn">{t.send}</button></form>)}
    </div>
  );
}

function Entries({ t, state, data }) {
  const pictures = useMemo(() => (data.entries ?? []).map(e => ({ key: e.key, url: toPicture(e) })), [data.entries]);
  const results = state.phase === 'results' ? state.party.result : null;
  const order = results ? results.map(r => ({ ...r, url: pictures.find(p => p.key === r.key)?.url })) : pictures;
  return (
    <div className="panel turn">
      <h2>{results ? t.roundResults : t.voteBest}</h2>
      <div className="gallery">{order.map(e => {
        const own = e.key === state.party.myKey;
        return (
          <figure key={e.key} className={state.party.voted === e.key ? 'chosen' : ''}>
            {e.url && <img src={e.url} alt="" />}
            {results ? <figcaption><b>{e.name}</b><small>{t.votes(e.votes)}</small></figcaption>
              : <button className="chip" disabled={own || !!state.party.voted || !state.party.playing} onClick={() => socket.emit('vote', e.key)}>{own ? t.yours : t.voteThis}</button>}
          </figure>);
      })}</div>
    </div>
  );
}

export default function Party({ state, t, lang, chat, canvasData, data, blocked, onBlock }) {
  const { party, phase } = state;
  const drawer = state.players.find(p => p.id === state.drawerId);
  const word = party.word && `${party.word.emoji} ${party.word[lang]}`;
  const faker = party.kind === 'faker';
  const mine = state.drawerId === state.me;
  const title = party.kind === 'phone' ? `${t.step} ${party.step + 1}/${party.total}` : `${t.round} ${party.round}/${party.rounds}`;
  let head = word;
  if (faker && party.isFaker && phase !== 'results') head = t.youFaker;
  if (party.kind === 'phone') head = phase === 'pdraw' ? `✏️ ${data.prompt?.text ?? '…'}` : t.modes.phone;

  let main;
  if (!party.playing) main = <div className="panel turn"><h2>{t.nextGame}</h2></div>;
  else if (phase === 'write' || phase === 'describe') main = <TextTurn key={party.step} t={t} state={state} prompt={data.prompt} />;
  else if (phase === 'pdraw') main = (
    <div className="stage">
      <Canvas canDraw={!party.done} t={t} canvasData={canvasData} mode="normal" />
      {party.done ? <p className="mid">{t.waitOthers} ({party.doneCount}/{party.count})</p> : <button className="btn wide" onClick={() => socket.emit('submit', {})}>✅ {t.finished}</button>}
    </div>);
  else if (!faker) main = <Entries t={t} state={state} data={data} />;
  else main = (
    <div className="stage">
      {phase === 'drawing' && <p className="mid turnname">{mine ? t.yourStroke : t.strokeOf(drawer?.name)}</p>}
      {phase === 'vote' && <div className="panel turn"><h2>{t.whoFaker}</h2><div className="picks">
        {state.players.filter(p => p.id !== state.me && p.online).map(p => <button key={p.id} className={party.voted === p.id ? 'btn' : 'btn ghost'} disabled={!!party.voted} onClick={() => socket.emit('vote', p.id)}>{p.name}</button>)}
      </div></div>}
      {phase === 'guess' && <div className="panel turn"><h2>{party.isFaker ? t.fakerGuess : t.fakerGuessing}</h2>
        {party.options && <div className="picks">{party.options.map(w => <button key={w.en} className="btn ghost" onClick={() => socket.emit('vote', w.en)}>{w.emoji} {w[lang]}</button>)}</div>}</div>}
      {phase === 'results' && party.result && <div className="panel turn"><h2>{t.fakerWas(party.result.faker)}</h2>
        <p>{!party.result.caught ? t.escaped : party.result.guessed ? t.caughtGuessed : t.caught}</p></div>}
      <Canvas canDraw={phase === 'drawing' && mine} t={t} canvasData={canvasData} mode="turn" turn={`${party.round}-${party.turn}`} onStroke={() => socket.emit('submit', {})} />
    </div>);

  return (
    <div className="party">
      <div className="panel status">
        <span className="round">{title}</span>
        <div className="role"><small>{t.modes[party.kind]}</small><strong>{head}</strong></div>
        <Countdown state={state} />
      </div>
      <aside className="panel side"><h3>{t.players}</h3><Players state={state} t={t} ranked={party.kind !== 'phone'} blocked={blocked} onBlock={onBlock} /></aside>
      <div className="main">{main}</div>
      <Chat t={t} chat={chat} />
    </div>
  );
}

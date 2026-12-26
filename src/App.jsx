import { useEffect, useRef, useState } from 'react';
import { socket } from './socket.js';
import { T } from './i18n.js';
import { beep, setMuted } from './fx.js';
import { setMusic, TRACKS } from './music.js';
import { store, session, local, invite, clientId } from './store.js';
import { Logo, Icon, Spinner } from './components/ui.jsx';
import Home from './screens/Home.jsx';
import Entry from './screens/Entry.jsx';
import Lobby from './screens/Lobby.jsx';
import Party from './screens/Party.jsx';
import Game from './screens/Game.jsx';
import Final from './screens/Final.jsx';

export default function App() {
  const [lang, setLang] = useState(store.get(local, 'lang') || 'ar');
  const [state, setState] = useState(null);
  const [chat, setChat] = useState([]);
  const [connected, setConnected] = useState(socket.connected);
  const [screen, setScreen] = useState(invite() ? 'join' : 'home');
  const [error, setError] = useState('');
  const canvasData = useRef({ ops: [], bg: '#ffffff' });
  const t = T[lang];
  const [online, setOnline] = useState(null);
  const [busy, setBusy] = useState(false);
  const [mute, setMute] = useState(store.get(local, 'mute') === '1');
  // 'calm', 'jazz', 'rock' or 'off'
  const [music, setMusicChoice] = useState(() => { const v = store.get(local, 'music'); return v === 'off' || v === '0' ? 'off' : TRACKS.includes(v) ? v : 'calm'; });
  useEffect(() => { setMusic(music !== 'off' && !mute, music); store.set(local, 'music', music); }, [music, mute]);
  const [blocked, setBlocked] = useState([]);
  const [gallery, setGallery] = useState([]);
  const [partyData, setPartyData] = useState({});
  const [album, setAlbum] = useState(null);
  useEffect(() => { setMuted(mute); store.set(local, 'mute', mute ? '1' : '0'); }, [mute]);

  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; document.title = T[lang].docTitle; store.set(local, 'lang', lang); }, [lang]);

  useEffect(() => {
    const rejoin = () => {
      setConnected(true);
      const saved = JSON.parse(store.get(session, 'seat') || 'null');
      if (saved) socket.emit('join', { ...saved, cid: clientId() }, res => {
        if (res.error) { store.set(session, 'seat', null); setState(null); setError(res.error); setScreen('home'); }
      });
    };
    const onState = s => setState(s);
    const onChat = m => {
      setChat(c => [...c.slice(-80), { ...m, key: crypto.randomUUID?.() ?? Math.random() }]);
      if (m.system === 'guessed') beep([660, 880, 1175]);
    };
    const onCanvas = d => { canvasData.current = d; window.dispatchEvent(new Event('canvas-sync')); };
    const off = () => setConnected(false);
    const onKicked = () => { store.set(session, 'seat', null); history.replaceState(null, '', location.pathname); setState(null); setScreen('home'); setError('kicked'); };
    socket.on('kicked', onKicked).on('gallery', setGallery).on('party-data', setPartyData).on('album', setAlbum);
    socket.on('online', setOnline);
    socket.emit('online?', setOnline);
    socket.on('connect', rejoin).on('disconnect', off).on('state', onState).on('chat', onChat).on('canvas', onCanvas);
    if (socket.connected) rejoin();
    return () => { socket.off('kicked', onKicked).off('gallery', setGallery).off('party-data', setPartyData).off('album', setAlbum); socket.off('online', setOnline); socket.off('connect', rejoin).off('disconnect', off).off('state', onState).off('chat', onChat).off('canvas', onCanvas); };
  }, []);

  useEffect(() => { if (state?.phase === 'final') beep([523, 659, 784, 1047, 784, 1047]); if (state?.phase === 'drawing') beep([440, 660]); }, [state?.phase]);
  // phone vibration: when it is your turn to draw, and when you guess the word
  const myTurn = state?.phase === 'choosing' && state.drawerId === state.me;
  const gotIt = ['drawing', 'results'].includes(state?.phase) && !!state.players.find(p => p.id === state.me)?.guessed;
  useEffect(() => { if (myTurn) navigator.vibrate?.([200, 100, 200]); }, [myTurn]);
  useEffect(() => { if (gotIt) navigator.vibrate?.(150); }, [gotIt]);

  const enter = (event, data) => {
    setError(''); setBusy(true);
    socket.timeout(10000).emit(event, { ...data, cid: clientId() }, (err, res) => {
      setBusy(false);
      if (err) return setError('busy');
      if (res.error) return setError(res.error);
      store.set(session, 'seat', JSON.stringify({ code: res.code, token: res.token }));
      history.replaceState(null, '', `?room=${res.code}`);
      setChat([]); setBlocked([]); setGallery([]); setAlbum(null); setPartyData({});
    });
  };
  const leave = () => {
    socket.emit('leave'); store.set(session, 'seat', null); history.replaceState(null, '', location.pathname);
    setState(null); setScreen('home');
  };

  const toggleBlock = id => setBlocked(list => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]));
  const visible = chat.filter(m => !m.from || !blocked.includes(m.from));

  return (
    <div className="app">
      <header>
        <Logo />
        <div>
          <button className="chip" aria-pressed={mute} aria-label={mute ? t.unmute : t.mute} title={mute ? t.unmute : t.mute} onClick={() => setMute(!mute)}>{mute ? '🔇' : '🔊'}</button>
          <select className="chip music" aria-label={t.music} title={t.music} value={music} onChange={e => { setMusicChoice(e.target.value); if (e.target.value !== 'off') setMute(false); }}>
            {[...TRACKS, 'off'].map(k => <option key={k} value={k}>{t.tracks[k]}</option>)}
          </select>
          <button className="chip" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}><Icon name="globe" size={16} />{lang === 'ar' ? 'English' : 'العربية'}</button>
          {state && <button className="chip danger" onClick={leave}><Icon name="exit" size={16} />{t.leave}</button>}
        </div>
      </header>
      {!connected && <div className="banner" role="status"><Spinner label={t.reconnecting} /></div>}
      {error && <div className="banner" role="alert">{t.errors[error] ?? error}</div>}
      <main key={state ? (state.phase === 'final' || state.phase === 'lobby' ? state.phase : 'game') : screen}>
        {!state && screen === 'home' && <Home t={t} online={online} onCreate={() => setScreen('create')} onJoin={() => setScreen('join')}
          onPick={code => { history.replaceState(null, '', `?room=${code}`); setError(''); setScreen('join'); }} />}
        {!state && screen !== 'home' && <Entry mode={screen} t={t} busy={busy} onBack={() => { setScreen('home'); setError(''); history.replaceState(null, '', location.pathname); }} onSubmit={enter} />}
        {state?.phase === 'lobby' && <Lobby state={state} t={t} chat={visible} blocked={blocked} onBlock={toggleBlock} />}
        {state && !['lobby', 'final'].includes(state.phase) && (state.party ? <Party state={state} t={t} lang={lang} chat={visible} canvasData={canvasData} data={partyData} blocked={blocked} onBlock={toggleBlock} />
          : <Game state={state} t={t} lang={lang} chat={visible} canvasData={canvasData} blocked={blocked} onBlock={toggleBlock} />)}
        {state?.phase === 'final' && <Final state={state} t={t} lang={lang} gallery={gallery} album={state.partyKind === 'phone' ? album : null} />}
      </main>
    </div>
  );
}

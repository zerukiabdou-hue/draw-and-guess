import { useEffect, useRef, useState } from 'react';
import { socket } from './socket.js';
import { T } from './i18n.js';
import { beep } from './fx.js';
import { store, session, local, invite } from './store.js';
import { Logo, Icon, Spinner } from './components/ui.jsx';
import Home from './screens/Home.jsx';
import Entry from './screens/Entry.jsx';
import Lobby from './screens/Lobby.jsx';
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

  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; document.title = T[lang].docTitle; store.set(local, 'lang', lang); }, [lang]);

  useEffect(() => {
    const rejoin = () => {
      setConnected(true);
      const saved = JSON.parse(store.get(session, 'seat') || 'null');
      if (saved) socket.emit('join', saved, res => {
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
    socket.on('online', setOnline);
    socket.emit('online?', setOnline);
    socket.on('connect', rejoin).on('disconnect', off).on('state', onState).on('chat', onChat).on('canvas', onCanvas);
    if (socket.connected) rejoin();
    return () => { socket.off('online', setOnline); socket.off('connect', rejoin).off('disconnect', off).off('state', onState).off('chat', onChat).off('canvas', onCanvas); };
  }, []);

  useEffect(() => { if (state?.phase === 'final') beep([523, 659, 784, 1047, 784, 1047]); if (state?.phase === 'drawing') beep([440, 660]); }, [state?.phase]);

  const enter = (event, data) => {
    setError(''); setBusy(true);
    socket.timeout(10000).emit(event, data, (err, res) => {
      setBusy(false);
      if (err) return setError('busy');
      if (res.error) return setError(res.error);
      store.set(session, 'seat', JSON.stringify({ code: res.code, token: res.token }));
      history.replaceState(null, '', `?room=${res.code}`);
      setChat([]);
    });
  };
  const leave = () => {
    socket.emit('leave'); store.set(session, 'seat', null); history.replaceState(null, '', location.pathname);
    setState(null); setScreen('home');
  };

  return (
    <div className="app">
      <header>
        <Logo />
        <div>
          <button className="chip" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}><Icon name="globe" size={16} />{lang === 'ar' ? 'English' : 'العربية'}</button>
          {state && <button className="chip danger" onClick={leave}><Icon name="exit" size={16} />{t.leave}</button>}
        </div>
      </header>
      {!connected && <div className="banner" role="status"><Spinner label={t.reconnecting} /></div>}
      {error && <div className="banner" role="alert">{t.errors[error] ?? error}</div>}
      <main key={state ? (state.phase === 'final' || state.phase === 'lobby' ? state.phase : 'game') : screen}>
        {!state && screen === 'home' && <Home t={t} online={online} onCreate={() => setScreen('create')} onJoin={() => setScreen('join')} />}
        {!state && screen !== 'home' && <Entry mode={screen} t={t} busy={busy} onBack={() => { setScreen('home'); setError(''); history.replaceState(null, '', location.pathname); }} onSubmit={enter} />}
        {state?.phase === 'lobby' && <Lobby state={state} t={t} chat={chat} />}
        {state && !['lobby', 'final'].includes(state.phase) && <Game state={state} t={t} lang={lang} chat={chat} canvasData={canvasData} />}
        {state?.phase === 'final' && <Final state={state} t={t} />}
      </main>
    </div>
  );
}

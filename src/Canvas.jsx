import { useEffect, useRef, useState } from 'react';
import { socket } from './socket.js';

const W = 1600, H = 1200;
const COLORS = ['#111111', '#ffffff', '#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#92400e', '#9ca3af'];
const BGS = ['#ffffff', '#fef3c7', '#dbeafe', '#dcfce7', '#fce7f3', '#1e1b4b'];

function segment(g, op, from) {
  g.globalCompositeOperation = op.erase ? 'destination-out' : 'source-over';
  g.strokeStyle = g.fillStyle = op.color; g.lineWidth = op.size; g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  if (op.pts.length === 1) { g.arc(...op.pts[0], op.size / 2, 0, Math.PI * 2); g.fill(); return; }
  g.moveTo(...op.pts[from]);
  for (let i = from + 1; i < op.pts.length; i++) g.lineTo(...op.pts[i]);
  g.stroke();
}

export default function Canvas({ canDraw, t, canvasData }) {
  const ref = useRef(null), pointer = useRef(null), pending = useRef([]), frame = useRef(0);
  const [tool, setTool] = useState({ color: COLORS[0], size: 12, erase: false });
  const [bg, setBg] = useState(canvasData.current.bg);
  const g = () => ref.current.getContext('2d');
  const redraw = () => {
    g().clearRect(0, 0, W, H);
    for (const op of canvasData.current.ops) op.clear ? g().clearRect(0, 0, W, H) : segment(g(), op, 0);
  };

  useEffect(() => {
    redraw(); setBg(canvasData.current.bg);
    const onDraw = m => {
      const ops = canvasData.current.ops;
      if (m.type === 'start') { ops.push(m.op); segment(g(), m.op, 0); }
      else { const op = ops.at(-1); if (!op || op.clear) return; const from = op.pts.length - 1; op.pts.push(...m.pts); segment(g(), op, from); }
    };
    const onCanvas = () => { setBg(canvasData.current.bg); redraw(); };
    socket.on('draw', onDraw);
    window.addEventListener('canvas-sync', onCanvas);
    return () => { socket.off('draw', onDraw); window.removeEventListener('canvas-sync', onCanvas); cancelAnimationFrame(frame.current); };
  }, []);

  const flush = () => {
    cancelAnimationFrame(frame.current); frame.current = 0;
    while (pending.current.length) socket.emit('draw', { type: 'points', pts: pending.current.splice(0, 100) });
  };
  const at = e => {
    const r = ref.current.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) * W / r.width), Math.round((e.clientY - r.top) * H / r.height)];
  };
  const down = e => {
    if (!canDraw || pointer.current !== null) return;
    pointer.current = e.pointerId; e.target.setPointerCapture(e.pointerId);
    const [x, y] = at(e), op = { ...tool, size: tool.erase ? tool.size * 2.5 : tool.size, pts: [[x, y]] };
    canvasData.current.ops.push(op); segment(g(), op, 0);
    socket.emit('draw', { type: 'start', color: op.color, size: op.size, erase: op.erase, x, y });
  };
  const move = e => {
    if (e.pointerId !== pointer.current) return;
    const op = canvasData.current.ops.at(-1);
    if (!op || op.clear) return;
    const p = at(e); op.pts.push(p); segment(g(), op, op.pts.length - 2); pending.current.push(p);
    frame.current ||= requestAnimationFrame(flush);
  };
  const up = e => { if (e.pointerId === pointer.current) { flush(); pointer.current = null; } };
  const act = type => { flush(); socket.emit('draw', { type }); };

  return (
    <div className="board">
      <canvas ref={ref} width={W} height={H} style={{ background: bg, cursor: canDraw ? 'crosshair' : 'default' }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      {canDraw && (
        <div className="tools card">
          <div className="swatches">
            {COLORS.map(c => <button key={c} aria-label={c} style={{ background: c }} className={!tool.erase && tool.color === c ? 'sw on' : 'sw'}
              onClick={() => setTool({ ...tool, color: c, erase: false })} />)}
            <input type="color" aria-label={t.pen} value={tool.color} onChange={e => setTool({ ...tool, color: e.target.value, erase: false })} />
          </div>
          <div className="toolrow">
            <button className={tool.erase ? 'chip' : 'chip on'} onClick={() => setTool({ ...tool, erase: false })}>✏️ {t.pen}</button>
            <button className={tool.erase ? 'chip on' : 'chip'} onClick={() => setTool({ ...tool, erase: true })}>🧽 {t.eraser}</button>
            {[4, 12, 24, 48].map((s, i) => <button key={s} aria-label={`${t.size} ${s}`} className={tool.size === s ? 'chip on' : 'chip'}
              onClick={() => setTool({ ...tool, size: s })}><i className="dot" style={{ width: 5 + i * 5, height: 5 + i * 5 }} /></button>)}
            <button className="chip" onClick={() => act('undo')}>↩️ {t.undo}</button>
            <button className="chip" onClick={() => act('redo')}>↪️ {t.redo}</button>
            <button className="chip" onClick={() => act('clear')}>🗑️ {t.clear}</button>
          </div>
          <div className="toolrow"><span>{t.bg}</span>
            {BGS.map(c => <button key={c} aria-label={`${t.bg} ${c}`} style={{ background: c }} className={bg === c ? 'sw on' : 'sw'}
              onClick={() => socket.emit('draw', { type: 'bg', color: c })} />)}
          </div>
        </div>
      )}
    </div>
  );
}

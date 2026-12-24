import { useEffect, useRef, useState } from 'react';
import { socket } from './socket.js';

const W = 1600, H = 1200;
const COLORS = ['#111111', '#ffffff', '#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#92400e', '#9ca3af'];
const BGS = ['#ffffff', '#fef3c7', '#dbeafe', '#dcfce7', '#fce7f3', '#1e1b4b'];

const SHAPES = ['line', 'arrow', 'rect', 'ellipse', 'triangle', 'star', 'heart'];
const NAMES = {
  ar: { line: 'خط', arrow: 'سهم', rect: 'مستطيل', ellipse: 'دائرة', triangle: 'مثلث', star: 'نجمة', heart: 'قلب', fill: 'ملوّن من الداخل' },
  en: { line: 'Line', arrow: 'Arrow', rect: 'Rectangle', ellipse: 'Circle', triangle: 'Triangle', star: 'Star', heart: 'Heart', fill: 'Filled' }
};
const ICONS = {
  line: 'M4 20 20 4', arrow: 'M4 20 20 4M11 4h9v9', rect: 'M3 5h18v14H3z', ellipse: 'M12 3a9 9 0 1 0 .01 0z',
  triangle: 'M12 3 22 20H2z', star: 'M12 2l3 6.500 7 .8-5 4.700 1.500 7L12 17.500 5.500 21 7 14 2 9.300l7-.8z',
  heart: 'M12 21C-4 11 5-1 12 7c7-8 16 4 0 14z'
};

// path of a ready-made shape inside the dragged box a → b
function shapePath(g, shape, [x1, y1], [x2, y2]) {
  const x = Math.min(x1, x2), y = Math.min(y1, y2), w = Math.abs(x2 - x1), h = Math.abs(y2 - y1), cx = x + w / 2;
  if (shape === 'line' || shape === 'arrow') {
    g.moveTo(x1, y1); g.lineTo(x2, y2);
    if (shape === 'arrow') {
      const a = Math.atan2(y2 - y1, x2 - x1), head = Math.min(70, Math.hypot(w, h) / 3);
      for (const side of [-0.5, 0.5]) { g.moveTo(x2, y2); g.lineTo(x2 - head * Math.cos(a + side), y2 - head * Math.sin(a + side)); }
    }
  } else if (shape === 'rect') g.rect(x, y, w, h);
  else if (shape === 'ellipse') g.ellipse(cx, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  else if (shape === 'triangle') { g.moveTo(cx, y); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.closePath(); }
  else if (shape === 'star') {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.22 : 0.5;
      g.lineTo(cx + Math.cos(a) * r * w, y + h / 2 + Math.sin(a) * r * h);
    }
    g.closePath();
  } else if (shape === 'heart') {
    g.moveTo(cx, y + h);
    g.bezierCurveTo(x - w * 0.3, y + h * 0.45, x + w * 0.15, y - h * 0.25, cx, y + h * 0.25);
    g.bezierCurveTo(x + w * 0.85, y - h * 0.25, x + w * 1.3, y + h * 0.45, cx, y + h);
  }
}

function segment(g, op, from) {
  g.globalCompositeOperation = op.erase ? 'destination-out' : 'source-over';
  g.strokeStyle = g.fillStyle = op.color; g.lineWidth = op.size; g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  if (op.shape) {
    shapePath(g, op.shape, op.pts[0], op.pts[1]);
    if (op.fill && op.shape !== 'line' && op.shape !== 'arrow') g.fill();
    g.stroke(); return;
  }
  if (op.pts.length === 1) { g.arc(...op.pts[0], op.size / 2, 0, Math.PI * 2); g.fill(); return; }
  g.moveTo(...op.pts[from]);
  for (let i = from + 1; i < op.pts.length; i++) g.lineTo(...op.pts[i]);
  g.stroke();
}

export default function Canvas({ canDraw, t, canvasData }) {
  const ref = useRef(null), pointer = useRef(null), pending = useRef([]), frame = useRef(0);
  const [tool, setTool] = useState({ color: COLORS[0], size: 12, erase: false, shape: null, fill: false });
  const names = NAMES[document.documentElement.lang] ?? NAMES.ar;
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
      else { const op = ops.at(-1); if (!op || op.clear) return; if (op.shape) { op.pts[1] = m.pts.at(-1); redraw(); return; } const from = op.pts.length - 1; op.pts.push(...m.pts); segment(g(), op, from); }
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
    if (op.shape && !op.erase) op.pts.push([x, y]); else delete op.shape;
    canvasData.current.ops.push(op); segment(g(), op, 0);
    socket.emit('draw', { type: 'start', color: op.color, size: op.size, erase: op.erase, shape: op.shape, fill: op.fill, x, y });
  };
  const move = e => {
    if (e.pointerId !== pointer.current) return;
    const op = canvasData.current.ops.at(-1);
    if (!op || op.clear) return;
    const p = at(e);
    if (op.shape) { op.pts[1] = p; redraw(); pending.current = [p]; }
    else { op.pts.push(p); segment(g(), op, op.pts.length - 2); pending.current.push(p); }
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
            {SHAPES.map(s => (
              <button key={s} title={names[s]} aria-label={names[s]} aria-pressed={tool.shape === s} className={tool.shape === s ? 'chip shape on' : 'chip shape'}
                onClick={() => setTool({ ...tool, shape: s, erase: false })}>
                <svg viewBox="0 0 24 24" width="22" height="22" fill={tool.fill && s !== 'line' && s !== 'arrow' ? 'currentColor' : 'none'}
                  stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round"><path d={ICONS[s]} /></svg>
              </button>
            ))}
            <button className={tool.fill ? 'chip on' : 'chip'} aria-pressed={tool.fill} onClick={() => setTool({ ...tool, fill: !tool.fill })}>🪣 {names.fill}</button>
          </div>
          <div className="toolrow">
            <button className={tool.erase || tool.shape ? 'chip' : 'chip on'} onClick={() => setTool({ ...tool, erase: false, shape: null })}>✏️ {t.pen}</button>
            <button className={tool.erase ? 'chip on' : 'chip'} onClick={() => setTool({ ...tool, erase: true, shape: null })}>🧽 {t.eraser}</button>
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

import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';
import { floodFill } from './floodFill.js';

const W = 1600, H = 1200;
const COLORS = ['#111111', '#ffffff', '#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#92400e', '#9ca3af'];
const BGS = ['#ffffff', '#fef3c7', '#dbeafe', '#dcfce7', '#fce7f3', '#1e1b4b'];

const SHAPES = ['line', 'arrow', 'rect', 'ellipse', 'triangle', 'star', 'heart'];
const NAMES = {
  ar: { line: 'خط', arrow: 'سهم', rect: 'مستطيل', ellipse: 'دائرة', triangle: 'مثلث', star: 'نجمة', heart: 'قلب', fill: 'أشكال ممتلئة', bucket: 'دلو التلوين' },
  en: { line: 'Line', arrow: 'Arrow', rect: 'Rectangle', ellipse: 'Circle', triangle: 'Triangle', star: 'Star', heart: 'Heart', fill: 'Solid shapes', bucket: 'Paint bucket' }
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

const UI = {
  pen: 'M4 20l1-5L16 4a2.800 2.800 0 014 4L9 19zM14 6l4 4', eraser: 'M8 20L3 15 14 4l7 7-9 9zM8 10l7 7M12 20h9',
  undo: 'M9 7L4 12l5 5M4 12h10a6 6 0 016 6', redo: 'M15 7l5 5-5 5M20 12H10a6 6 0 00-6 6', clear: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  bucket: 'M4 12l8-8 8 8-8 8zM9 7L7 3M20 16q3 4 0 5q-3-1 0-5', fill: 'M5 5h14v14H5z'
};
const Icon = ({ d, fill }) => (
  <svg viewBox="0 0 24 24" width="21" height="21" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={d} /></svg>
);
const Tool = ({ label, on, onClick, children }) => (
  <button title={label} aria-label={label} aria-pressed={on} className={on ? 'tool on' : 'tool'} onClick={onClick}>{children}</button>
);

// replay a finished drawing on an offscreen canvas (used by the gallery)
export function toPicture({ ops, bg }) {
  const layer = document.createElement('canvas'), out = document.createElement('canvas');
  layer.width = out.width = W; layer.height = out.height = H;
  const g = layer.getContext('2d', { willReadFrequently: true });
  for (const op of ops) op.clear ? g.clearRect(0, 0, W, H) : segment(g, op, 0);
  const o = out.getContext('2d');
  o.fillStyle = bg; o.fillRect(0, 0, W, H); o.drawImage(layer, 0, 0);
  return out.toDataURL('image/png');
}

function segment(g, op, from) {
  if (op.bucket) return floodFill(g, ...op.pts[0], op.color);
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

export default function Canvas({ canDraw, t, canvasData, mode, turn, onStroke }) {
  // 'turn' is the faker mode: one stroke each time it is your turn
  const perTurn = mode === 'turn', used = useRef(null);
  const oneline = mode === 'oneline' || perTurn, blind = mode === 'blind' && canDraw;
  const ref = useRef(null), pointer = useRef(null), pending = useRef([]), frame = useRef(0);
  const [tool, setTool] = useState({ color: COLORS[0], size: 12, erase: false, shape: null, fill: false, bucket: false });
  const names = NAMES[document.documentElement.lang] ?? NAMES.ar;
  const [bg, setBg] = useState(canvasData.current.bg);
  const g = () => ref.current.getContext('2d', { willReadFrequently: true });
  // picture as it was before the shape being dragged, so bucket fills are not recomputed on every move
  const under = useRef(null);
  const keep = () => { under.current = g().getImageData(0, 0, W, H); };
  const drag = op => { g().putImageData(under.current, 0, 0); segment(g(), op, 0); };
  const redraw = () => {
    g().clearRect(0, 0, W, H);
    for (const op of canvasData.current.ops) op.clear ? g().clearRect(0, 0, W, H) : segment(g(), op, 0);
  };

  useEffect(() => {
    redraw(); setBg(canvasData.current.bg);
    const onDraw = m => {
      const ops = canvasData.current.ops;
      if (m.type === 'start') { if (m.op.shape) keep(); ops.push(m.op); segment(g(), m.op, 0); }
      else { const op = ops.at(-1); if (!op || op.clear) return; if (op.shape) { if (!under.current) return redraw(); op.pts[1] = m.pts.at(-1); drag(op); return; } const from = op.pts.length - 1; op.pts.push(...m.pts); segment(g(), op, from); }
    };
    const onCanvas = () => { under.current = null; setBg(canvasData.current.bg); redraw(); };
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
    if (perTurn ? used.current === turn : oneline && canvasData.current.ops.length) return;
    used.current = turn;
    if (tool.bucket && !oneline) {
      const [x, y] = at(e), op = { bucket: true, color: tool.color, pts: [[x, y]] };
      canvasData.current.ops.push(op); segment(g(), op, 0);
      socket.emit('draw', { type: 'start', bucket: true, color: op.color, size: 1, x, y });
      return;
    }
    pointer.current = e.pointerId; e.target.setPointerCapture(e.pointerId);
    const [x, y] = at(e), op = { ...tool, size: tool.erase ? tool.size * 2.5 : tool.size, pts: [[x, y]] };
    if (oneline) { op.erase = false; op.shape = null; }
    if (op.shape && !op.erase) op.pts.push([x, y]); else delete op.shape;
    if (op.shape) keep();
    delete op.bucket;
    canvasData.current.ops.push(op); segment(g(), op, 0);
    socket.emit('draw', { type: 'start', color: op.color, size: op.size, erase: op.erase, shape: op.shape, fill: op.fill, x, y });
  };
  const move = e => {
    if (e.pointerId !== pointer.current) return;
    const op = canvasData.current.ops.at(-1);
    if (!op || op.clear) return;
    const p = at(e);
    if (op.shape) { op.pts[1] = p; drag(op); pending.current = [p]; }
    else { op.pts.push(p); segment(g(), op, op.pts.length - 2); pending.current.push(p); }
    frame.current ||= requestAnimationFrame(flush);
  };
  const up = e => { if (e.pointerId === pointer.current) { flush(); pointer.current = null; onStroke?.(); } };
  const act = type => { flush(); socket.emit('draw', { type }); };

  return (
    <div className={canDraw ? 'board can' : 'board'}>
      {canDraw && (
        <div className="tools card">
          {!oneline && <div className="toolrow">
            <Tool label={t.pen} on={!tool.erase && !tool.shape && !tool.bucket} onClick={() => setTool({ ...tool, erase: false, shape: null, bucket: false })}><Icon d={UI.pen} /></Tool>
            <Tool label={names.bucket} on={tool.bucket} onClick={() => setTool({ ...tool, bucket: true, erase: false, shape: null })}><Icon d={UI.bucket} /></Tool>
            <Tool label={t.eraser} on={tool.erase} onClick={() => setTool({ ...tool, erase: true, shape: null, bucket: false })}><Icon d={UI.eraser} /></Tool>
            <i className="sep" />
            {SHAPES.map(s => (
              <Tool key={s} label={names[s]} on={tool.shape === s} onClick={() => setTool({ ...tool, shape: s, erase: false, bucket: false })}>
                <Icon d={ICONS[s]} fill={tool.fill && s !== 'line' && s !== 'arrow'} />
              </Tool>
            ))}
            <Tool label={names.fill} on={tool.fill} onClick={() => setTool({ ...tool, fill: !tool.fill })}><Icon d={UI.fill} fill /></Tool>
          </div>}
          <div className="swatches">
            {COLORS.map(c => <button key={c} aria-label={c} style={{ background: c }} className={!tool.erase && tool.color === c ? 'sw on' : 'sw'}
              onClick={() => setTool({ ...tool, color: c, erase: false })} />)}
            <input type="color" aria-label={t.pen} value={tool.color} onChange={e => setTool({ ...tool, color: e.target.value, erase: false })} />
          </div>
          <div className="toolrow between">
            <div className="toolrow">
              {[4, 12, 24, 48].map((s, i) => <Tool key={s} label={`${t.size} ${s}`} on={tool.size === s} onClick={() => setTool({ ...tool, size: s })}>
                <i className="dot" style={{ width: 4 + i * 5, height: 4 + i * 5 }} /></Tool>)}
            </div>
            {!oneline && <div className="toolrow">
              <Tool label={t.undo} onClick={() => act('undo')}><Icon d={UI.undo} /></Tool>
              <Tool label={t.redo} onClick={() => act('redo')}><Icon d={UI.redo} /></Tool>
              <Tool label={t.clear} onClick={() => act('clear')}><Icon d={UI.clear} /></Tool>
            </div>}
          </div>
          {!perTurn && <div className="toolrow"><small>{t.bg}</small>
            {BGS.map(c => <button key={c} aria-label={`${t.bg} ${c}`} style={{ background: c }} className={bg === c ? 'sw mini on' : 'sw mini'}
              onClick={() => socket.emit('draw', { type: 'bg', color: c })} />)}
          </div>}
        </div>
      )}
      <div className={blind ? 'paper blind' : 'paper'}>
        {(blind || (canDraw && mode === 'oneline')) && <div className={blind ? 'modetag' : 'modetag top'}>{blind ? t.blindTag : t.onelineTag}</div>}
        <canvas ref={ref} width={W} height={H} style={{ background: bg, cursor: canDraw ? 'crosshair' : 'default' }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
</div>
    </div>
  );
}

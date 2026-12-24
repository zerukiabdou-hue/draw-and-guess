// Paint bucket: fills the area around (x, y), bounded by the lines already drawn.
const TOLERANCE = 96;

export function floodFill(g, x, y, hex) {
  const { width: w, height: h } = g.canvas;
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= w || y >= h) return;
  const image = g.getImageData(0, 0, w, h), d = image.data;
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const s = (y * w + x) * 4, target = [d[s], d[s + 1], d[s + 2], d[s + 3]];
  if (target[3] === 255 && rgb.every((c, i) => c === target[i])) return;

  const match = p => {
    const i = p * 4;
    if (target[3] < TOLERANCE) return d[i + 3] < TOLERANCE; // empty paper
    return Math.abs(d[i] - target[0]) <= TOLERANCE && Math.abs(d[i + 1] - target[1]) <= TOLERANCE &&
      Math.abs(d[i + 2] - target[2]) <= TOLERANCE && Math.abs(d[i + 3] - target[3]) <= TOLERANCE;
  };
  const mask = new Uint8Array(w * h), stack = [y * w + x], filled = [];
  while (stack.length) {
    const p = stack.pop();
    if (mask[p] || !match(p)) continue;
    mask[p] = 1; filled.push(p);
    if (p % w > 0) stack.push(p - 1);
    if (p % w < w - 1) stack.push(p + 1);
    if (p >= w) stack.push(p - w);
    if (p < w * (h - 1)) stack.push(p + w);
  }

  // grow 2px under the soft edges of the lines, so no white halo is left
  let edge = filled;
  for (let step = 0; step < 2; step++) {
    const next = [];
    for (const p of edge) {
      for (const n of [p % w > 0 ? p - 1 : -1, p % w < w - 1 ? p + 1 : -1, p - w, p + w]) {
        if (n < 0 || n >= w * h || mask[n]) continue;
        mask[n] = 1; next.push(n);
        const i = n * 4, a = d[i + 3] / 255;
        for (let c = 0; c < 3; c++) d[i + c] = d[i + c] * a + rgb[c] * (1 - a);
        d[i + 3] = 255;
      }
    }
    edge = next;
  }
  for (const p of filled) { const i = p * 4; d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255; }
  g.putImageData(image, 0, 0);
}

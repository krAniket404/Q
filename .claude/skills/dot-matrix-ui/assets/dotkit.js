// dotkit: dot-matrix geometry. No dependencies; works in a browser <script>, Node, or React Native.
// Generators return dots: { x, y, r, t }, where t is a tone: 'hi' | 'mid' | 'lo' | 'accent'.
// toPaths(dots) merges them into one SVG path string per tone, so a graphic costs at most 4 nodes.
(function (root) {
  const pick = (tone, i, n) => (typeof tone === 'function' ? tone(i, n) : tone || 'hi');

  // n dots on a circle, clockwise from 12 o'clock.
  function ring(cx, cy, radius, n, tone, r = 1.3) {
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      return { x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a), r, t: pick(tone, i, n) };
    });
  }

  // Gauge: share (0..1) of the ring is lit, the rest is dim.
  function gauge(cx, cy, radius, n, share, lit = 'accent', r = 1.3) {
    const on = Math.round(Math.min(1, Math.max(0, share)) * n);
    return ring(cx, cy, radius, n, i => (i < on ? lit : 'lo'), r);
  }

  // Concentric rings, bright in the middle and fading outward.
  function ripple(cx, cy, inner, count, step, n = 44, r = 1.2) {
    return Array.from({ length: count }, (_, k) =>
      ring(cx, cy, inner + k * step, n, k < count / 3 ? 'hi' : k < (2 * count) / 3 ? 'mid' : 'lo', r)).flat();
  }

  // Evenly spaced dots along [x,y] points. tone(i, n) receives the dot index and the dot count.
  function polyline(points, gap = 4.5, tone, r = 1.2) {
    const seg = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
    const total = seg.reduce((a, b) => a + b, 0);
    const n = Math.max(2, Math.round(total / gap) + 1);
    const out = [];
    let s = 0, before = 0;
    for (let i = 0; i < n; i++) {
      const d = (i / (n - 1)) * total;
      while (s < seg.length - 1 && d > before + seg[s]) before += seg[s++];
      const f = seg[s] ? Math.min(1, (d - before) / seg[s]) : 0;
      const [a, b] = [points[s], points[s + 1]];
      out.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, r, t: pick(tone, i, n) });
    }
    return out;
  }

  // Scale values into [x,y] points inside a box, for polyline().
  function scale(values, x, y, w, h) {
    const lo = Math.min(...values), span = Math.max(...values) - lo || 1;
    return values.map((v, i) => [x + (i / Math.max(1, values.length - 1)) * w, y + h - ((v - lo) / span) * h]);
  }

  // Columns of stacked dots from a zero baseline. tone(i, n) is called per column.
  function bars(values, x, y, w, h, { rows = 8, tone, r = 2.3 } = {}) {
    const max = Math.max(...values, 0) || 1, n = values.length;
    return values.flatMap((v, i) => {
      const k = v > 0 ? Math.max(1, Math.round((v / max) * rows)) : 0;
      return Array.from({ length: k }, (_, j) => ({
        x: x + r + (n > 1 ? (i / (n - 1)) * (w - 2 * r) : 0),
        y: y + h - r - j * ((h - 2 * r) / Math.max(1, rows - 1)),
        r, t: pick(tone, i, n),
      }));
    });
  }

  // Waveform mirrored about a centre line. amps are whole dot counts above and below the line.
  function wave(amps, x, cy, w, { pitch = 4.2, tone, r = 1.2 } = {}) {
    const n = amps.length;
    return amps.flatMap((a, i) => Array.from({ length: 2 * a + 1 }, (_, j) => ({
      x: x + (n > 1 ? (i / (n - 1)) * w : 0), y: cy + (j - a) * pitch, r, t: pick(tone, i, n),
    })));
  }

  // Pixel art. '#' hi, '+' mid, '-' lo, 'o' accent, anything else is empty.
  function bitmap(rows, x, y, pitch = 4, r = 1.5) {
    const key = { '#': 'hi', '+': 'mid', '-': 'lo', o: 'accent' };
    return rows.flatMap((row, j) => [...row].flatMap((c, i) =>
      key[c] ? [{ x: x + i * pitch, y: y + j * pitch, r, t: key[c] }] : []));
  }

  function toPaths(dots) {
    const f = v => +v.toFixed(2), out = {};
    for (const { x, y, r, t } of dots) {
      out[t] = (out[t] || '') + `M${f(x - r)} ${f(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
    }
    return out;
  }

  // Web only: an <svg> string. Colour comes from the .dot-hi/.dot-mid/.dot-lo/.dot-accent classes.
  function svg(dots, w, h, label = '', extra = '') {
    const safe = String(label).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
    const a11y = label ? `role="img" aria-label="${safe}"` : 'aria-hidden="true"';
    const paths = Object.entries(toPaths(dots)).map(([t, d]) => `<path class="dot-${t}" d="${d}"/>`).join('');
    return `<svg viewBox="0 0 ${w} ${h}" ${a11y}>${paths}${extra}</svg>`;
  }

  const dotkit = { ring, gauge, ripple, polyline, scale, bars, wave, bitmap, toPaths, svg };
  if (typeof module !== 'undefined' && module.exports) module.exports = dotkit;
  else root.dotkit = dotkit;
})(typeof globalThis !== 'undefined' ? globalThis : this);

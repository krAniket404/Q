/* glowkit: geometry for the two signature charts. No dependencies.
 * spindles() and fan() return plain shapes, usable on any platform; the *Svg() helpers return SVG strings for the web. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.glowkit = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const n = (v) => +v.toFixed(2);

  /* Mirrored bars split by a pair of dots.
   * data: [{ up, down, hot }] with up/down in 0..1 and hot: 'up' | 'down' | 'both' | undefined.
   * Returns rounded rects: { x, y, w, h, tone: 'hot' | 'dim' | 'dot', i }. */
  function spindles(data, { width = 330, height = 120, bar = 5, gap = 14 } = {}) {
    const mid = height / 2, reach = mid - gap / 2, dot = bar * 0.8;
    const step = data.length > 1 ? (width - bar) / (data.length - 1) : 0;
    const len = (v) => Math.max(bar, Math.min(1, Math.max(0, v)) * reach);
    return data.flatMap((d, i) => {
      const x = data.length > 1 ? i * step : (width - bar) / 2;
      const tone = (side) => (d.hot === side || d.hot === 'both' ? 'hot' : 'dim');
      const u = len(d.up), l = len(d.down);
      return [
        { x, y: mid - gap / 2 - u, w: bar, h: u, tone: tone('up'), i },
        { x: x + (bar - dot) / 2, y: mid - dot - 0.75, w: dot, h: dot, tone: 'dot', i },
        { x: x + (bar - dot) / 2, y: mid + 0.75, w: dot, h: dot, tone: 'dot', i },
        { x, y: mid + gap / 2, w: bar, h: l, tone: tone('down'), i },
      ];
    });
  }

  /* Semicircle of tapered capsules, wider at the outer end. value in 0..1.
   * Returns { cx, cy, width, height, segs: [{ angle, on, d, x, y, w, h }] }.
   * angle is degrees from vertical. d is an SVG path drawn at angle 0; rotate it about (cx, cy).
   * x, y, w, h describe the same capsule without taper, for platforms without paths. */
  function fan(value, { radius = 130, segments = 11, depth = 0.36, sweep = 180 } = {}) {
    const ro = radius * 0.088, ri = radius * 0.07, inner = radius * (1 - depth);
    const pad = 2, cx = radius + ro + pad, cy = radius + pad;
    const lit = Math.round(Math.min(1, Math.max(0, value)) * segments);
    const top = cy - radius + ro, bot = cy - inner - ri;
    const d = `M${n(cx - ro)} ${n(top)}A${n(ro)} ${n(ro)} 0 0 1 ${n(cx + ro)} ${n(top)}L${n(cx + ri)} ${n(bot)}A${n(ri)} ${n(ri)} 0 0 1 ${n(cx - ri)} ${n(bot)}Z`;
    const segs = Array.from({ length: segments }, (_, i) => ({
      angle: segments > 1 ? -sweep / 2 + (sweep * i) / (segments - 1) : 0,
      on: i < lit, d, x: cx - ro, y: cy - radius, w: ro * 2, h: radius * depth,
    }));
    return { cx, cy, width: cx * 2, height: cy + ro + pad, segs };
  }

  const svg = (w, h, label, body) =>
    `<svg viewBox="0 0 ${n(w)} ${n(h)}" role="img" aria-label="${esc(label)}">${body}</svg>`;

  function spindlesSvg(data, label, opts = {}) {
    const body = spindles(data, opts)
      .map((r) => `<rect class="sp-${r.tone}" x="${n(r.x)}" y="${n(r.y)}" width="${n(r.w)}" height="${n(r.h)}" rx="${n(r.w / 2)}"/>`).join('');
    return svg(opts.width || 330, opts.height || 120, label, body);
  }

  function fanSvg(value, label, opts) {
    const f = fan(value, opts);
    const body = f.segs
      .map((s) => `<path class="fan-${s.on ? 'on' : 'off'}" d="${s.d}" transform="rotate(${n(s.angle)} ${n(f.cx)} ${n(f.cy)})"/>`).join('');
    return svg(f.width, f.height, label, body);
  }

  return { spindles, fan, spindlesSvg, fanSvg };
});

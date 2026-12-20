export interface Pair { up: number; down: number; hot?: boolean }
export interface Bar { x: number; y: number; w: number; h: number; tone: 'hot' | 'dim' | 'dot'; i: number }

/** Mirrored thin bars split by a pair of dots: `up` above the middle, `down` below it, both 0..1. Plain rectangles, so no SVG module is needed. */
export function spindles(data: Pair[], width: number, height: number, bar = 5, gap = 14): Bar[] {
  const mid = height / 2;
  const reach = mid - gap / 2;
  const dot = Math.min(bar * 0.8, 4);
  const step = data.length > 1 ? (width - bar) / (data.length - 1) : 0;
  const len = (v: number) => (v > 0 ? Math.max(bar, Math.min(1, v) * reach) : 0);
  return data.flatMap((d, i) => {
    const x = data.length > 1 ? i * step : (width - bar) / 2;
    const tone: Bar['tone'] = d.hot ? 'hot' : 'dim';
    const bars: Bar[] = [
      { x: x + (bar - dot) / 2, y: mid - dot - 0.75, w: dot, h: dot, tone: 'dot', i },
      { x: x + (bar - dot) / 2, y: mid + 0.75, w: dot, h: dot, tone: 'dot', i },
    ];
    if (len(d.up)) { bars.push({ x, y: mid - gap / 2 - len(d.up), w: bar, h: len(d.up), tone, i }); }
    if (len(d.down)) { bars.push({ x, y: mid + gap / 2, w: bar, h: len(d.down), tone, i }); }
    return bars;
  });
}

/** Dot-matrix geometry. Pure functions that return dots; <Dots> draws them. */
export type Tone = 'hi' | 'mid' | 'lo' | 'accent';
export interface Dot { x: number; y: number; r: number; t: Tone; c?: string } // c overrides the tone's colour

/** n dots on a circle, clockwise from 12 o'clock. */
export function ring(cx: number, cy: number, radius: number, n: number, tone: (i: number) => Tone, r: number): Dot[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return { x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a), r, t: tone(i) };
  });
}

/** How many of n dots are lit for a share of 0..1. A non-zero share always lights at least one. */
export function litCount(share: number, n: number): number {
  if (!(share > 0)) { return 0; }
  return Math.max(1, Math.round(Math.min(share, 1) * n));
}

/** A ring with `share` of it lit; the last lit dot is the live one. */
export function gauge(cx: number, cy: number, radius: number, n: number, share: number, r: number): Dot[] {
  const on = litCount(share, n);
  return ring(cx, cy, radius, n, i => (i < on - 1 ? 'hi' : i === on - 1 ? 'accent' : 'lo'), r);
}

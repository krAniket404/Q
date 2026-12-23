import { Theme } from './themes';

export interface Glow { edge: string; core: string }
export type GlowName = 'sage' | 'orchid' | 'cobalt' | 'ember' | 'plum' | 'amber' | 'slate' | 'dusk' | 'teal';

// Saturated rim, dark pool inside. Every edge keeps white text at 4.5:1 or better (checked in Glow.test.tsx).
const GLOWS: Record<GlowName, Glow> = {
  sage: { edge: '#5A756E', core: '#04040F' },
  orchid: { edge: '#A3568A', core: '#5A1038' },
  cobalt: { edge: '#28427F', core: '#02020C' },
  ember: { edge: '#A04B39', core: '#521407' },
  plum: { edge: '#63508F', core: '#0A0516' },
  amber: { edge: '#866026', core: '#2B1604' },
  slate: { edge: '#4C6079', core: '#05070E' },
  dusk: { edge: '#8A5B67', core: '#2E1A2B' },
  teal: { edge: '#2F6E6A', core: '#021212' },
};
const GREY: Glow = { edge: '#55585A', core: '#070708' };
const GREY_LIGHT: Glow = { edge: '#DCDCD8', core: '#F4F4F2' };

/** Colour is identity here (a theme may bring its own set; the dusk blend stays shared), not status: each metric keeps its glow on every screen. The monochrome theme stays grey. */
export const glowFor = (name: GlowName, theme: Theme): Glow => (name === 'dusk' && theme.dusk && theme.id !== 'none' ? { edge: theme.dusk[1], core: theme.dusk[1] } : theme.id === 'none' ? (theme.mode === 'light' ? GREY_LIGHT : GREY) : (name !== 'dusk' && theme.glows?.[name]) || GLOWS[name]);
export const GLOW_NAMES = Object.keys(GLOWS) as GlowName[];

/** The dark pool. `at` moves it, for example behind a chart. Several soft stops: two alone look like a spotlight. */
export const pool = (core: string, at = '50% 50%', size = '56% 56%') =>
  `radial-gradient(ellipse ${size} at ${at}, ${core} 28%, ${core}d1 50%, ${core}80 70%, ${core}3d 85%, ${core}00 100%)`;

/** View style for a glow. Dusk is the one plain diagonal blend; every other glow is a rim with a pool. */
export function glowStyle(name: GlowName, theme: Theme, at?: string, size?: string) {
  const g = glowFor(name, theme);
  const blend = name === 'dusk' && theme.id !== 'none';
  return {
    backgroundColor: g.edge,
    experimental_backgroundImage: blend ? `linear-gradient(100deg, ${(theme.dusk || DUSK)[0]} 0%, ${(theme.dusk || DUSK)[1]} 50%, ${(theme.dusk || DUSK)[2]} 100%)` : pool(g.core, at, size),
  };
}
export const DUSK = ['#4D4358', '#77505F', '#965863'];

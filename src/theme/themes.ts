import { Palette } from './tokens';
import type { Glow, GlowName } from './glows';

export interface Theme {
  id: string;
  name: string;
  bg: string;
  accent: string;
  secondary: string;
  textPrimary: string;
  textSecondary: string;
  glass: string;
  glassStrong: string;
  glassHighlight: string;
  border: string;
  borderStrong: string;
  success: string;
  warning: string;
  danger: string;
  purple: string;
  on: string;      // gauges and switches
  shadow: string;
  /** Dark or light room. Light themes keep dark text and pale glow cards. */
  mode: 'dark' | 'light';
  /** Bars and dots that are present but not the point. Too faint for text. */
  dim: string;
  /** Empty track behind a bar or gauge. */
  unlit: string;
  /** A soft fill and a thin line for small controls sitting on a glow card. */
  overlay: string;
  overlayLine: string;
  /** Optional three-stop blend for the dusk glow. */
  dusk?: [string, string, string];
  /** Optional card colours for this theme. Without them the default glows are used. */
  glows?: Record<Exclude<GlowName, 'dusk'>, Glow>;
  /** Brighter versions of those colours, for bars and dots on a dark panel. */
  tints?: Record<Exclude<GlowName, 'dusk'>, string>;
}

type Extras = 'mode' | 'dim' | 'unlit' | 'overlay' | 'overlayLine';
const DARK_EXTRAS = { mode: 'dark' as const, dim: 'rgba(255,255,255,0.30)', unlit: 'rgba(255,255,255,0.14)', overlay: 'rgba(255,255,255,0.10)', overlayLine: 'rgba(255,255,255,0.22)' };

const DARK: { [key: string]: Omit<Theme, Extras> } = {
  // Q Intelligence: near-black room, white type, smoky green glass. Colour lives in the glow cards (see glows.ts).
  q: {
    id: 'q',
    name: 'Q Intelligence',
    bg: Palette.bg,
    accent: Palette.hot,
    secondary: Palette.silver,
    textPrimary: Palette.ink,
    textSecondary: Palette.silver,
    glass: Palette.panel,
    glassStrong: Palette.glass,
    glassHighlight: Palette.glassLit,
    border: 'rgba(255,255,255,0.10)',
    borderStrong: 'rgba(255,255,255,0.16)',
    success: Palette.mint,
    warning: Palette.amber,
    danger: Palette.red,
    purple: Palette.silver,
    on: Palette.on,
    shadow: '#000000',
  },
  // Haldi: turmeric gold on a warm black room. Card colours are remapped too, so every metric keeps its own colour.
  haldi: {
    id: 'haldi',
    name: 'Haldi',
    bg: '#0C0903',
    accent: '#F5B72A',
    secondary: '#D2C29A',
    textPrimary: '#FFF6DF',
    textSecondary: '#D2C29A',
    glass: '#18130A',
    glassStrong: '#2D2412',
    glassHighlight: '#463A1E',
    border: 'rgba(255,246,223,0.10)',
    borderStrong: 'rgba(255,246,223,0.16)',
    success: '#C4D98F',
    warning: '#F5B72A',
    danger: '#FF9480',
    purple: '#E0A9D2',
    on: '#F5B72A',
    shadow: '#000000',
    glows: {
      sage: { edge: '#5D782D', core: '#151E05' },
      orchid: { edge: '#C63963', core: '#1E050D' },
      cobalt: { edge: '#2D7887', core: '#051A1E' },
      ember: { edge: '#C83E29', core: '#1E0905' },
      plum: { edge: '#A64BA6', core: '#1D071D' },
      amber: { edge: '#8E6812', core: '#1E1705' },
      slate: { edge: '#776E61', core: '#18130C' },
      teal: { edge: '#327B60', core: '#061E15' },
    },
    tints: { sage: '#CBE3A0', orchid: '#EA9AB2', cobalt: '#9DDAE7', ember: '#F0A093', plum: '#DFA4DF', amber: '#F8D78C', slate: '#CEC4B6', teal: '#A2E2CA' },
  },
  // Rani: rani pink and festival jewel tones on a deep maroon-black room. Card colours are remapped too, so every metric keeps its own colour.
  rani: {
    id: 'rani',
    name: 'Rani',
    bg: '#0F060B',
    accent: '#FF4F9A',
    secondary: '#D3B3C2',
    textPrimary: '#FFF0F5',
    textSecondary: '#D3B3C2',
    glass: '#1A0E15',
    glassStrong: '#321726',
    glassHighlight: '#4D263A',
    border: 'rgba(255,240,245,0.10)',
    borderStrong: 'rgba(255,240,245,0.16)',
    success: '#BFD89B',
    warning: '#F2B547',
    danger: '#FF9480',
    purple: '#D6A6EA',
    on: '#FF4F9A',
    shadow: '#000000',
    glows: {
      sage: { edge: '#497831', core: '#0E1E06' },
      orchid: { edge: '#C62F75', core: '#1E0511' },
      cobalt: { edge: '#6B5DC9', core: '#09051E' },
      ember: { edge: '#CA3727', core: '#1E0805' },
      plum: { edge: '#9B4BB6', core: '#18061E' },
      amber: { edge: '#906417', core: '#1E1505' },
      slate: { edge: '#826672', core: '#180B11' },
      teal: { edge: '#2E7779', core: '#051E1E' },
    },
    tints: { sage: '#B7E2A2', orchid: '#EE96BF', cobalt: '#A79DE7', ember: '#F29C92', plum: '#D2A2E2', amber: '#F4CF90', slate: '#CFB4C0', teal: '#A0E1E3' },
  },
  // Mor: peacock teal and gold. Card colours are remapped too, so every metric keeps its own colour.
  mor: {
    id: 'mor',
    name: 'Mor',
    bg: '#04100F',
    accent: '#E6B94A',
    secondary: '#A9CFC8',
    textPrimary: '#EEFAF7',
    textSecondary: '#A9CFC8',
    glass: '#0B1B1A',
    glassStrong: '#14302D',
    glassHighlight: '#1F4743',
    border: 'rgba(238,250,247,0.10)',
    borderStrong: 'rgba(238,250,247,0.16)',
    success: '#9FE0C8',
    warning: '#E6B94A',
    danger: '#FF9480',
    purple: '#C9A8E6',
    on: '#2EC4B0',
    shadow: '#000000',
    glows: {
      sage: { edge: '#337D52', core: '#061E10' },
      orchid: { edge: '#BD4275', core: '#1E0510' },
      cobalt: { edge: '#346FC3', core: '#05101E' },
      ember: { edge: '#C14633', core: '#1E0905' },
      plum: { edge: '#885AB5', core: '#12071D' },
      amber: { edge: '#8D6A1B', core: '#1E1705' },
      slate: { edge: '#5D7377', core: '#0B1618' },
      teal: { edge: '#217C76', core: '#051E1D' },
    },
    tints: { sage: '#A2E2BC', orchid: '#E59EBC', cobalt: '#98BBEB', ember: '#EBA398', plum: '#C2A4DF', amber: '#F2D592', slate: '#B4CBCF', teal: '#98EBE6' },
  },
  none: {
    id: 'none',
    name: 'None (Monochrome)',
    bg: '#050505',
    accent: '#F5F5F2',
    secondary: '#888888',
    textPrimary: '#F5F5F2',
    textSecondary: '#888888',
    glass: 'rgba(255,255,255,0.03)',
    glassStrong: 'rgba(255,255,255,0.06)',
    glassHighlight: 'rgba(255,255,255,0.1)',
    border: 'rgba(255,255,255,0.08)',
    borderStrong: 'rgba(255,255,255,0.12)',
    success: '#F5F5F2',
    warning: '#F5F5F2',
    danger: '#EF4444',
    purple: '#F5F5F2',
    on: '#F5F5F2',
    shadow: '#000000',
  }
};

export const THEMES: { [key: string]: Theme } = Object.fromEntries(Object.entries(DARK).map(([id, t]) => [id, { ...DARK_EXTRAS, ...t }]));

const LIGHT_EXTRAS = { mode: 'light' as const, dim: 'rgba(20,17,15,0.26)', unlit: 'rgba(20,17,15,0.11)', overlay: 'rgba(20,17,15,0.06)', overlayLine: 'rgba(20,17,15,0.16)', shadow: '#5B4A3A' };

// Pale cards with dark text: a soft coloured rim, a near-white pool.
const LIGHT_GLOWS: Record<Exclude<GlowName, 'dusk'>, Glow> = {
  sage: { edge: '#BBDCC9', core: '#EDF7F1' },
  orchid: { edge: '#EEBDD5', core: '#FBEBF3' },
  cobalt: { edge: '#C0CFF1', core: '#EDF1FC' },
  ember: { edge: '#F3C3B4', core: '#FCEDE8' },
  plum: { edge: '#D2C3EE', core: '#F2EDFB' },
  amber: { edge: '#F0D79E', core: '#FCF4DE' },
  slate: { edge: '#C9D3E0', core: '#EFF2F7' },
  teal: { edge: '#B2DFD8', core: '#E7F6F3' },
};
// Darker versions for a bar or dot on a pale panel (3:1 or better).
const LIGHT_TINTS: Record<Exclude<GlowName, 'dusk'>, string> = {
  sage: '#2E8A66', orchid: '#B83F82', cobalt: '#3F62C4', ember: '#C4492B', plum: '#7554C2', amber: '#A8710C', slate: '#53698A', teal: '#17877A',
};

const LIGHT: { [key: string]: Omit<Theme, 'shadow'> & { shadow?: string } } = {
  q: {
    ...LIGHT_EXTRAS, id: 'q', name: 'Q Intelligence',
    bg: '#F6F4F0', accent: '#C93417', secondary: '#5B5650', textPrimary: '#14110F', textSecondary: '#5B5650',
    glass: '#FFFFFF', glassStrong: '#E8E4DD', glassHighlight: '#D8D2C8',
    border: 'rgba(20,17,15,0.10)', borderStrong: 'rgba(20,17,15,0.18)',
    success: '#0E7C66', warning: '#8F6410', danger: '#B3361F', purple: '#5B5650', on: '#0A8F78',
    glows: LIGHT_GLOWS, tints: LIGHT_TINTS, dusk: ['#F1DCE3', '#EBCFD9', '#E5C3D0'],
  },
  haldi: {
    ...LIGHT_EXTRAS, id: 'haldi', name: 'Haldi',
    bg: '#FBF5E6', accent: '#9A6400', secondary: '#6B5C3A', textPrimary: '#1E1708', textSecondary: '#625433',
    glass: '#FFFDF6', glassStrong: '#EFE5CC', glassHighlight: '#E2D3AE',
    border: 'rgba(30,23,8,0.10)', borderStrong: 'rgba(30,23,8,0.18)',
    success: '#4C7A12', warning: '#9A6400', danger: '#B3361F', purple: '#7A4A78', on: '#C58A00',
    glows: LIGHT_GLOWS, tints: LIGHT_TINTS, dusk: ['#F3E3D2', '#EDD6BE', '#E7CBAE'],
  },
  rani: {
    ...LIGHT_EXTRAS, id: 'rani', name: 'Rani',
    bg: '#FBF1F5', accent: '#C2185B', secondary: '#6B4A59', textPrimary: '#1F0A14', textSecondary: '#6B4A59',
    glass: '#FFFAFC', glassStrong: '#F0DCE5', glassHighlight: '#E6C8D5',
    border: 'rgba(31,10,20,0.10)', borderStrong: 'rgba(31,10,20,0.18)',
    success: '#2F7D52', warning: '#8F6410', danger: '#B3361F', purple: '#7A3F8F', on: '#D81B6A',
    glows: LIGHT_GLOWS, tints: LIGHT_TINTS, dusk: ['#F5DDE8', '#EFCFDF', '#E8C0D4'],
  },
  mor: {
    ...LIGHT_EXTRAS, id: 'mor', name: 'Mor',
    bg: '#EEF6F4', accent: '#0F7A70', secondary: '#45605C', textPrimary: '#08201D', textSecondary: '#45605C',
    glass: '#FAFFFE', glassStrong: '#D9EAE6', glassHighlight: '#C3DDD7',
    border: 'rgba(8,32,29,0.10)', borderStrong: 'rgba(8,32,29,0.18)',
    success: '#1F7A52', warning: '#8F6410', danger: '#B3361F', purple: '#6A4C9C', on: '#14A090',
    glows: LIGHT_GLOWS, tints: LIGHT_TINTS, dusk: ['#E2EDEA', '#D6E6E2', '#C9DFDA'],
  },
  none: {
    ...LIGHT_EXTRAS, id: 'none', name: 'None (Monochrome)',
    bg: '#F7F7F5', accent: '#14110F', secondary: '#6B6B68', textPrimary: '#14110F', textSecondary: '#5F5F5C',
    glass: '#FFFFFF', glassStrong: '#E9E9E6', glassHighlight: '#D9D9D5',
    border: 'rgba(20,17,15,0.09)', borderStrong: 'rgba(20,17,15,0.16)',
    success: '#14110F', warning: '#14110F', danger: '#B3361F', purple: '#14110F', on: '#14110F',
  },
};
export const LIGHT_THEMES: { [key: string]: Theme } = Object.fromEntries(Object.entries(LIGHT).map(([id, t]) => [id, { shadow: '#5B4A3A', ...t } as Theme]));

export type Appearance = 'dark' | 'light' | 'system';
/** The theme to draw with: the chosen colours in a dark or light room. An unknown or removed id falls back to the default. */
export function themeFor(id: string | undefined, appearance: Appearance, systemIsDark: boolean): Theme {
  const light = appearance === 'light' || (appearance === 'system' && !systemIsDark);
  const key = id && THEMES[id] ? id : 'q';
  return light ? LIGHT_THEMES[key] : THEMES[key];
}

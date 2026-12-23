import { Theme } from './themes';

/** Colours for lit dots. Each one means something (an amount, a category, a time of day); the accent stays the one live thing. */
const HUES = {
  teal: '#3FC9B0', green: '#7FD16B', yellow: '#F2C94C', pink: '#EE7FB8',
  blue: '#5AA9F5', violet: '#A98BF5', ice: '#BFE3FF', lilac: '#F3C4F0',
};
// The same hues, deeper, for a pale panel.
const LIGHT_HUES: typeof HUES = {
  teal: '#12806E', green: '#3F8A2E', yellow: '#A77A00', pink: '#C2387F',
  blue: '#2F6DC0', violet: '#6E4FC4', ice: '#2B7FA8', lilac: '#A04FA0',
};
export type Hue = keyof typeof HUES;

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const distance = (a: string, b: string) => { const [x, y] = [rgb(a), rgb(b)]; return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };

/** A hue in this theme. Plain ink in the monochrome theme, or when the hue would be mistaken for the theme's accent. */
export function hue(name: Hue, theme: Theme): string {
  const h = (theme.mode === 'light' ? LIGHT_HUES : HUES)[name];
  return theme.id === 'none' || distance(h, theme.accent) < 70 ? theme.textPrimary : h;
}

const LEVELS: Hue[] = ['teal', 'green', 'yellow', 'pink'];
/** Low to high, for a position of 0..1: teal, green, yellow, pink. */
export function levelColor(t: number, theme: Theme): string {
  const i = Math.floor((t > 0 ? t : 0) * LEVELS.length);
  return hue(LEVELS[Math.min(LEVELS.length - 1, i)], theme);
}

const CATEGORIES: { [category: string]: Hue } = {
  'Dining & Delivery': 'yellow', Food: 'yellow', Groceries: 'green', Shopping: 'pink', Travel: 'blue',
  Entertainment: 'violet', Bills: 'teal', Health: 'ice', 'Personal Care': 'lilac',
};
/** The same colour for a category everywhere. Other and unknown categories are ink. */
export function categoryColor(category: string, theme: Theme): string {
  return Object.prototype.hasOwnProperty.call(CATEGORIES, category) ? hue(CATEGORIES[category], theme) : theme.textPrimary;
}

const SERIES: Hue[] = ['teal', 'violet', 'yellow', 'blue', 'pink', 'green'];
/** A colour for the nth item of a list, such as a savings goal. */
export const seriesColor = (i: number, theme: Theme) => hue(SERIES[i % SERIES.length], theme);

/** Morning yellow, afternoon teal, evening violet. Late night is the accent, see RhythmDial. */
export const timeColor = (hour: number, theme: Theme) => hue(hour < 12 ? 'yellow' : hour < 17 ? 'teal' : 'violet', theme);

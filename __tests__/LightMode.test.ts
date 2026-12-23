import { GLOW_NAMES, glowFor, glowStyle } from '../src/theme/glows';
import { LIGHT_THEMES, THEMES, themeFor } from '../src/theme/themes';
import { categoryLook } from '../src/theme/categoryColors';
import { hue } from '../src/theme/dotColors';

const processBackgroundImage = require('react-native/Libraries/StyleSheet/processBackgroundImage').default;
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const SHARED = GLOW_NAMES.filter(n => n !== 'dusk');
const IDS = ['q', 'rani', 'mor', 'none'];

test('only the kept themes remain, each with a dark and a light version', () => {
  expect(Object.keys(THEMES).sort()).toEqual([...IDS].sort());
  expect(Object.keys(LIGHT_THEMES).sort()).toEqual([...IDS].sort());
  IDS.forEach(id => { expect(THEMES[id].mode).toBe('dark'); expect(LIGHT_THEMES[id].mode).toBe('light'); expect(LIGHT_THEMES[id].id).toBe(id); });
});

describe('choosing the theme', () => {
  test('dark, light, and match phone', () => {
    expect(themeFor('rani', 'dark', false).mode).toBe('dark');
    expect(themeFor('rani', 'light', true).mode).toBe('light');
    expect(themeFor('rani', 'system', true).mode).toBe('dark');
    expect(themeFor('rani', 'system', false).mode).toBe('light');
  });
  test('a removed or unknown theme falls back to the default, in the right mode', () => {
    expect(themeFor('azure', 'dark', true).id).toBe('q');
    expect(themeFor(undefined, 'light', true)).toBe(LIGHT_THEMES.q);
  });
});

describe.each(IDS)('light %s', id => {
  const t = LIGHT_THEMES[id];
  test('text is readable on the page, the panel and the controls', () => {
    expect(ratio(t.textPrimary, t.bg)).toBeGreaterThanOrEqual(7);
    expect(ratio(t.textSecondary, t.bg)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(t.textSecondary, t.glass)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(t.textPrimary, t.glassStrong)).toBeGreaterThanOrEqual(7);
    expect(ratio(t.textPrimary, t.glassHighlight)).toBeGreaterThanOrEqual(7);
  });
  test('the accent is readable as text on the page', () => {
    expect(ratio(t.accent, t.bg)).toBeGreaterThanOrEqual(4.5);
  });
  test('dark type stays readable on every card rim', () => {
    SHARED.forEach(n => expect([n, ratio(t.textPrimary, glowFor(n as any, t).edge) >= 7]).toEqual([n, true]));
    expect(ratio(t.textPrimary, glowFor('dusk', t).edge)).toBeGreaterThanOrEqual(4.5);
  });
  test('React Native can parse every card, dusk included', () => {
    GLOW_NAMES.forEach(n => { const [g] = processBackgroundImage(glowStyle(n, t, '74% 50%').experimental_backgroundImage); expect(g.type).toBe(n === 'dusk' && id !== 'none' ? 'linear-gradient' : 'radial-gradient'); });
  });
  test('bars and dots are visible on the pale panel', () => {
    expect(ratio(t.dim.replace(/rgba\(.*\)/, '#9A9690'), t.glass)).toBeGreaterThan(2.4);
    if (id !== 'none') { SHARED.forEach(n => expect([n, ratio((t.tints as any)[n], t.glass) >= 3]).toEqual([n, true])); }
  });
});

test('categories use the darker tints in light mode, and monochrome stays grey', () => {
  expect(categoryLook('Groceries', LIGHT_THEMES.q).tint).toBe(LIGHT_THEMES.q.tints!.sage);
  expect(categoryLook('Groceries', LIGHT_THEMES.none).tint).toBe(categoryLook('Shopping', LIGHT_THEMES.none).tint);
  expect(glowFor('ember', LIGHT_THEMES.none)).toEqual(glowFor('sage', LIGHT_THEMES.none));
});

test('dot hues are deeper on a pale panel and stay readable', () => {
  (['teal', 'green', 'yellow', 'pink', 'blue', 'violet', 'ice', 'lilac'] as const).forEach(h => {
    expect([h, ratio(hue(h, LIGHT_THEMES.q), LIGHT_THEMES.q.glass) >= 3]).toEqual([h, true]);
  });
});

test('dark themes keep their own extras', () => {
  expect(glowFor('sage', THEMES.rani).edge).toBe(THEMES.rani.glows!.sage.edge);
  expect(THEMES.q.dim).toBe('rgba(255,255,255,0.30)');
});

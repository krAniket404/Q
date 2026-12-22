import { GLOW_NAMES, glowFor, glowStyle } from '../src/theme/glows';
import { THEMES } from '../src/theme/themes';
import { categoryLook } from '../src/theme/categoryColors';

const processBackgroundImage = require('react-native/Libraries/StyleSheet/processBackgroundImage').default;
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const NEW = ['haldi', 'rani', 'mor'];
const SHARED = GLOW_NAMES.filter(n => n !== 'dusk');

describe.each(NEW)('theme %s', id => {
  const t = THEMES[id];
  test('exists and brings a colour for every card', () => {
    expect(t).toBeDefined();
    SHARED.forEach(n => expect([n, !!t.glows?.[n as keyof typeof t.glows]]).toEqual([n, true]));
  });
  test('cream type stays readable (4.5:1) on every card rim', () => {
    SHARED.forEach(n => expect([n, ratio(t.textPrimary, glowFor(n, t).edge) >= 4.5]).toEqual([n, true]));
  });
  test('bar and dot tints are readable on the dark panel', () => {
    SHARED.forEach(n => expect([n, ratio((t.tints as any)[n], t.glass) >= 4.5]).toEqual([n, true]));
  });
  test('React Native can parse every card, and cards stay apart from each other', () => {
    SHARED.forEach(n => { const [g] = processBackgroundImage(glowStyle(n, t, '74% 50%').experimental_backgroundImage); expect(g.type).toBe('radial-gradient'); });
    const edges = SHARED.map(n => glowFor(n, t).edge);
    expect(new Set(edges).size).toBe(SHARED.length);
  });
  test('categories pick up the theme colours', () => {
    expect(categoryLook('Groceries', t).edge).toBe(t.glows!.sage.edge);
    expect(categoryLook('Groceries', t).tint).toBe((t.tints as any).sage);
  });
});

test('the default theme and the monochrome theme are untouched', () => {
  expect(glowFor('sage', THEMES.q).edge).toBe('#5A756E');
  expect(categoryLook('Groceries', THEMES.q).tint).toBe('#9CCFBF');
  expect(glowFor('ember', THEMES.none)).toEqual(glowFor('sage', THEMES.none));
  expect(glowFor('dusk', THEMES.haldi)).toEqual(glowFor('dusk', THEMES.q));
});

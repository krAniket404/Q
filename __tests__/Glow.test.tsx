import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

jest.setTimeout(30000);
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');

import HomeTiles from '../src/components/home/HomeTiles';
import MonthMapCard from '../src/components/home/MonthMapCard';
import { fanLit } from '../src/components/ui/FanGauge';
import { spindles } from '../src/lib/spindles';
import { DUSK, GLOW_NAMES, glowFor, glowStyle } from '../src/theme/glows';
import { THEMES } from '../src/theme/themes';

const processBackgroundImage = require('react-native/Libraries/StyleSheet/processBackgroundImage').default;
const allText = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findAll(() => true).flatMap(n => n.children.filter(c => typeof c === 'string') as string[]).join(' ');
const render = async (el: React.ReactElement) => { let r: ReactTestRenderer.ReactTestRenderer; await ReactTestRenderer.act(() => { r = ReactTestRenderer.create(el); }); return r!; };

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const onWhite = (hex: string) => 1.05 / (luminance(hex) + 0.05);

test('white text stays readable on the brightest part of every glow', () => {
  GLOW_NAMES.forEach(n => expect([n, onWhite(glowFor(n, THEMES.q).edge) >= 4.5]).toEqual([n, true]));
  DUSK.forEach(c => expect([c, onWhite(c) >= 4.5]).toEqual([c, true]));
});

test('React Native can parse every glow', () => {
  GLOW_NAMES.forEach(n => {
    const [g] = processBackgroundImage(glowStyle(n, THEMES.q, '74% 50%').experimental_backgroundImage);
    expect(g.type).toBe(n === 'dusk' ? 'linear-gradient' : 'radial-gradient');
    expect(g.colorStops.length).toBeGreaterThanOrEqual(3);
  });
  expect(glowStyle('ember', THEMES.none)).toEqual(glowStyle('sage', THEMES.none));   // monochrome stays grey
});

test('the fan shows something for any score above zero, and never overflows', () => {
  expect([0, 0.01, 0.8, 1, 5].map(fanLit)).toEqual([0, 1, 9, 11, 11]);
});

test('spindles stay inside the plot and leave empty days empty', () => {
  const bars = spindles([{ up: 1, down: 0 }, { up: 0, down: 2, hot: true }, { up: 0, down: 0 }], 100, 60);
  bars.forEach(b => { expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.w).toBeLessThanOrEqual(100); expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.h).toBeLessThanOrEqual(60); });
  expect(bars.filter(b => b.tone !== 'dot').map(b => [b.i, b.tone])).toEqual([[0, 'dim'], [1, 'hot']]);
});

test('a tile says its value and opens its details', async () => {
  const onOpen = jest.fn();
  const r = await render(<HomeTiles tiles={[{ id: 'subs', label: 'Subscriptions', glow: 'orchid', value: '649', rupee: true, unit: '/mo' }]} onOpen={onOpen} theme={THEMES.q} />);
  const tile = r.root.findAll(n => n.props.accessibilityLabel === 'Subscriptions: ₹649 /mo. Open details' && typeof n.props.onPress === 'function')[0];
  await ReactTestRenderer.act(() => tile.props.onPress());
  expect(onOpen).toHaveBeenCalledWith('subs');
});

test('the 30-day chart reads the day you tap', async () => {
  const days = Array.from({ length: 30 }, (_, i) => ({ date: new Date(2026, 8, i + 1), amount: i === 29 ? 900 : 0, late: i === 29 ? 400 : 0, isImpulsive: i === 29 }));
  const r = await render(<MonthMapCard days={days} theme={THEMES.q} />);
  const plot = r.root.findAll(n => n.props.accessibilityRole === 'adjustable' && typeof n.props.onPress === 'function')[0];
  await ReactTestRenderer.act(() => plot.props.onLayout({ nativeEvent: { layout: { width: 300 } } }));
  await ReactTestRenderer.act(() => r.root.findAll(n => n.props.accessibilityRole === 'adjustable' && typeof n.props.onPress === 'function')[0].props.onPress({ nativeEvent: { locationX: 299 } }));
  expect(allText(r)).toContain('₹900, ₹400 after 9 PM · impulse');
});

test('every category has its own colour, white stays readable on its badge, and none is the hot colour', () => {
  const { categoryLook } = require('../src/theme/categoryColors');
  const { CATEGORIES } = require('../src/lib/categorizer');
  const looks = CATEGORIES.filter((c: string) => c !== 'Other').map((c: string) => categoryLook(c, THEMES.q));
  expect(new Set(looks.map((l: any) => l.tint)).size).toBe(looks.length);
  CATEGORIES.forEach((c: string) => {
    const l = categoryLook(c, THEMES.q);
    expect([c, onWhite(l.edge) >= 4.5]).toEqual([c, true]);
    expect(l.tint).not.toBe(THEMES.q.accent);
  });
  expect(categoryLook('Shopping', THEMES.none).tint).toBe(categoryLook('Other', THEMES.q).tint);   // monochrome stays grey
});

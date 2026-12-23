import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

jest.setTimeout(30000);
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');

import { gauge, litCount } from '../src/lib/dotkit';
import { DEFAULT_PINS, HOME_CARDS, LAYOUT_VERSION, pinsFromSaved } from '../src/lib/homeCards';
import WeekCard from '../src/components/home/WeekCard';
import { GoalsDetail, WaitDetail } from '../src/components/home/Details';
import { THEMES } from '../src/theme/themes';
import { categoryColor, hue, levelColor } from '../src/theme/dotColors';

const ALL = HOME_CARDS.map(c => c.id);
const allText = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findAll(() => true).flatMap(n => n.children.filter(c => typeof c === 'string') as string[]).join(' ');
const by = (r: ReactTestRenderer.ReactTestRenderer, label: string) => r.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
const render = async (el: React.ReactElement) => { let r: ReactTestRenderer.ReactTestRenderer; await ReactTestRenderer.act(() => { r = ReactTestRenderer.create(el); }); return r!; };

test('litCount clamps, and shows even a small share', () => {
  expect(litCount(0, 10)).toBe(0);
  expect(litCount(NaN, 10)).toBe(0);
  expect(litCount(0.001, 10)).toBe(1);
  expect(litCount(0.5, 10)).toBe(5);
  expect(litCount(4, 10)).toBe(10);
});

test('a gauge has exactly one accent dot, or none when empty', () => {
  expect(gauge(0, 0, 10, 60, 0.4, 1).filter(d => d.t === 'accent')).toHaveLength(1);
  expect(gauge(0, 0, 10, 60, 0, 1).filter(d => d.t === 'accent')).toHaveLength(0);
});

test('dot colours run low to high, match per category, and never pass for the accent', () => {
  const q = THEMES.q;
  expect(new Set([0, 0.3, 0.6, 1].map(t => levelColor(t, q))).size).toBe(4);
  expect(levelColor(NaN, q)).toBe(levelColor(0, q));
  expect(levelColor(5, q)).toBe(levelColor(1, q));
  expect(categoryColor('Food', q)).toBe(categoryColor('Dining & Delivery', q));
  expect(categoryColor('Something new', q)).toBe(q.textPrimary);
  expect(hue('pink', THEMES.none)).toBe(THEMES.none.textPrimary);
  const blueish = { ...THEMES.q, accent: '#38BDF8' };
  expect(hue('blue', blueish)).toBe(blueish.textPrimary);   // a hue too close to the accent becomes plain ink
});

test('old all-on layouts move to the calm default once; real choices are kept', () => {
  expect(pinsFromSaved({})).toEqual(DEFAULT_PINS);
  expect(pinsFromSaved({ pinnedFeatures: ALL })).toEqual(DEFAULT_PINS);
  expect(pinsFromSaved({ pinnedFeatures: ALL, layoutVersion: LAYOUT_VERSION })).toEqual(ALL);
  expect(pinsFromSaved({ pinnedFeatures: ['goals', 'subs', 'heatmap', 'chart', 'wellness'], layoutVersion: 2 })).toEqual(DEFAULT_PINS);   // the version 2 default
  expect(pinsFromSaved({ pinnedFeatures: ['goals', 'subs'], layoutVersion: 2 })).toEqual(['goals', 'subs']);
  expect(pinsFromSaved({ pinnedFeatures: ['feed'] })).toEqual(['feed']);
  expect(pinsFromSaved({ pinnedFeatures: [] })).toEqual([]);
});

test('WeekCard opens on the latest week, reads a tapped day and steps back', async () => {
  const week = (weekNum: number, amount: number) => ({ weekNum, data: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, i) => ({ day, amount: i === 2 ? amount : 0 })) });
  const r = await render(<WeekCard weeks={[week(1, 500), week(2, 900)]} maxValue={900} theme={THEMES.q} />);
  expect(allText(r)).toContain('Week 2'); expect(allText(r)).toContain('900');
  await ReactTestRenderer.act(() => by(r, 'Wed, ₹900').props.onPress());
  expect(allText(r)).toContain('spent on Wed');
  await ReactTestRenderer.act(() => by(r, 'Earlier week').props.onPress());
  expect(allText(r)).toContain('Week 1'); expect(allText(r)).toContain('500');
  const none = await render(<WeekCard weeks={[]} maxValue={1} theme={THEMES.q} />);
  expect(allText(none)).toContain('No spending yet');
});

test('goal and 24-hour cards report taps', async () => {
  const onDeposit = jest.fn(); const onResolve = jest.fn();
  const g = await render(<GoalsDetail goals={[{ id: 'a', name: 'Trip', target: 100, current: 25 }]} onNew={() => {}} onDeposit={onDeposit} theme={THEMES.q} />);
  await ReactTestRenderer.act(() => by(g, 'Add money to Trip').props.onPress());
  expect(onDeposit).toHaveBeenCalledWith('a');
  const w = await render(<WaitDetail items={[{ id: 'p', name: 'Shoes', amount: 10, unlockTime: 1 }]} onAdd={() => {}} onResolve={onResolve} theme={THEMES.q} />);
  await ReactTestRenderer.act(() => by(w, 'Resisted').props.onPress());
  expect(onResolve).toHaveBeenCalledWith('p', false);
});

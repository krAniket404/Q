import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

jest.setTimeout(30000);
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');

import { ForecastDetail } from '../src/components/home/Details';
import { answerQuestion } from '../src/coach/answerQuestion';
import { forecastMonth, forecastOn, lineSegments } from '../src/lib/forecast';
import { THEMES } from '../src/theme/themes';

const tx = (m: number, d: number, amount: number, type = 'debit') => ({ type, amount, date: new Date(2026, m, d, 12), merchant: 'Shop' } as any);
const flat = (m: number, days: number, amount: number) => Array.from({ length: days }, (_, i) => tx(m, i + 1, amount));

test('a steady pace carries on to month end', () => {
  const f = forecastMonth([...flat(8, 30, 100), ...flat(9, 15, 100), tx(9, 3, 9999, 'credit')], new Date(2026, 9, 15, 20));
  expect(f).toMatchObject({ today: 15, daysInMonth: 31, spent: 1500, projected: 3100, low: 3100, high: 3100 });
  expect(f.actual).toHaveLength(16);
  expect(f.actual[10]).toBe(1000);
  expect(f.last[30]).toBe(3000);
});

test('a slower fortnight opens a range that covers both paces', () => {
  const f = forecastMonth([tx(9, 1, 10000), tx(9, 19, 1400)], new Date(2026, 9, 20, 20));
  expect(f.projected).toBeCloseTo(11400 + 335 * 11);
  expect(f.low).toBeLessThanOrEqual(11400 + 100 * 11);
  expect(f.high).toBeGreaterThanOrEqual(11400 + 570 * 11);
  expect(f.low).toBeGreaterThanOrEqual(f.spent);
  expect(forecastOn(f, 20).mid).toBe(f.spent);
  expect(forecastOn(f, 31)).toEqual({ mid: f.projected, low: f.low, high: f.high });
});

test('day 14 still shows a range when days vary', () => {
  const f = forecastMonth(Array.from({ length: 14 }, (_, i) => tx(9, i + 1, i % 2 ? 900 : 100)), new Date(2026, 9, 14, 20));
  expect(f.high).toBeGreaterThan(f.projected + 500);
  expect(f.low).toBeLessThan(f.projected - 500);
});

test('the first week leans on last month, across a new year', () => {
  const dec = Array.from({ length: 31 }, (_, i) => ({ ...tx(0, 1, 1000), date: new Date(2025, 11, i + 1, 12) }));
  const f = forecastMonth([...dec, tx(0, 1, 20000)], new Date(2026, 0, 1, 20)); // rent on day 1 must not become 31 rents
  expect(f.last[31]).toBe(31000);
  expect(f.projected).toBeLessThan(100000);
  expect(f.projected).toBeGreaterThanOrEqual(20000);
});

test('the last day has nothing left to forecast', () => {
  const f = forecastMonth(flat(9, 31, 10), new Date(2026, 9, 31, 20));
  expect([f.projected, f.low, f.high]).toEqual([310, 310, 310]);
});

test('segments join their points', () => {
  const [s] = lineSegments([{ x: 0, y: 0 }, { x: 30, y: 40 }], 2);
  expect(s.width).toBe(52);
  expect(s.left + s.width / 2).toBe(15);
  expect(s.top + 1).toBe(20);
});

test('Coach gives the same figure as the graph', async () => {
  const now = new Date(2026, 9, 20, 20), t = [tx(9, 1, 10000), tx(9, 19, 1400)];
  const a: any = await answerQuestion({ question: 'how much will I spend this month', data: { transactions: t, now } } as any);
  expect(JSON.stringify(a)).toContain(Math.round(forecastMonth(t, now).projected).toLocaleString('en-IN'));
});

describe('the graph', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });
  const show = async (t: any[], now: Date) => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(() => { r = ReactTestRenderer.create(<ForecastDetail forecast={forecastMonth(t, now)} risk={40} level="Low" color="#fff" theme={THEMES.q} />); });
    const plot = r.root.findAll(x => x.props.accessibilityRole === 'adjustable')[0];
    if (plot) { await ReactTestRenderer.act(() => { plot.props.onLayout({ nativeEvent: { layout: { width: 320 } } }); }); }
    await ReactTestRenderer.act(() => { jest.advanceTimersByTime(3000); });
    return { r, plot, text: () => JSON.stringify(r.toJSON()) };
  };

  test('compares with last month and reads out any day', async () => {
    const { r, plot, text } = await show([...flat(8, 30, 100), ...flat(9, 15, 120)], new Date(2026, 9, 15, 20));
    expect(text()).toContain('₹300 more than this time last month.');
    await ReactTestRenderer.act(() => { plot.props.onAccessibilityAction({ nativeEvent: { actionName: 'decrement' } }); });
    expect(text()).toContain('₹1,680 so far');
    expect(text()).toContain('Last month: ₹1,400');
    await ReactTestRenderer.act(() => { for (let i = 0; i < 40; i++) { plot.props.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } }); } });
    expect(text()).toContain('about ₹3,720');
    await ReactTestRenderer.act(() => { r.unmount(); });
  });

  test.each([1, 31])('draws on day %i', async day => {
    const { r, text } = await show(flat(9, day, 100), new Date(2026, 9, day, 20));
    expect(text()).toContain('By month end');
    expect(text()).not.toContain('NaN');
    await ReactTestRenderer.act(() => { r.unmount(); });
  });

  test('says so when there is nothing to draw', async () => {
    expect((await show([], new Date(2026, 9, 5))).text()).toContain('No spending yet this month.');
  });
});

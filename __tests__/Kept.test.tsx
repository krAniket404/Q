import React from 'react';
import renderer, { act } from 'react-test-renderer';
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('../src/components/AnimatedNumber', () => { const T = require('react-native').Text; return { __esModule: true, default: ({ value }: any) => <T>{value}</T> }; });
import { keptSummary } from '../src/lib/kept';
import HomeHeader, { headline } from '../src/components/home/HomeHeader';
import { THEMES } from '../src/theme/themes';

const tx = (y: number, m: number, d: number, amount: number, type: 'debit' | 'credit') => ({ date: new Date(y, m, d), amount, type, merchant: 'x', bank: 'b' } as any);
const NOW = new Date(2026, 11, 20);

describe('keptSummary', () => {
  test('is income minus spend this month, and ignores other months', () => {
    const k = keptSummary([tx(2026, 11, 1, 50000, 'credit'), tx(2026, 11, 5, 12000, 'debit'), tx(2026, 10, 3, 99999, 'debit')], NOW);
    expect([k.income, k.spent, k.kept, k.hasIncome]).toEqual([50000, 12000, 38000, true]);
  });
  test('compares with the same point last month, not the whole month', () => {
    const k = keptSummary([
      tx(2026, 11, 1, 50000, 'credit'), tx(2026, 11, 5, 10000, 'debit'),
      tx(2026, 10, 1, 50000, 'credit'), tx(2026, 10, 10, 20000, 'debit'), tx(2026, 10, 28, 90000, 'debit'),   // the 28th is after "today" (the 20th)
    ], NOW);
    expect(k.delta).toBe(40000 - 30000);
  });
  test('no income means no claim about what was kept', () => {
    const k = keptSummary([tx(2026, 11, 5, 500, 'debit')], NOW);
    expect(k.hasIncome).toBe(false); expect(k.delta).toBeNull();
  });
  test('no last month means no comparison', () => {
    expect(keptSummary([tx(2026, 11, 1, 5000, 'credit')], NOW).delta).toBeNull();
  });
  test('January looks back to December', () => {
    const k = keptSummary([tx(2026, 0, 2, 1000, 'credit'), tx(2025, 11, 2, 400, 'credit')], new Date(2026, 0, 15));
    expect(k.delta).toBe(600);
  });
});

describe('headline', () => {
  const k = (kept: number, delta: number | null, income = 1000, spent = 500) => ({ income, spent, kept, hasIncome: true, delta });
  test('good news is said first and marked', () => {
    const h = headline(500, k(500, 300)); expect([h.label, h.value, h.good]).toEqual(['kept this month', 500, true]); expect(h.line).toMatch(/₹300 ahead of last month/);
  });
  test('behind last month is stated plainly, not flagged as good', () => {
    const h = headline(500, k(500, -200)); expect(h.good).toBe(false); expect(h.line).toMatch(/₹200 behind last month/);
  });
  test('more out than in says so, once', () => {
    const h = headline(900, k(-400, null, 500, 900)); expect([h.label, h.value]).toEqual(['over this month', 400]); expect(h.line).toBe('More went out than came in');
  });
  test('without income it falls back to what was spent', () => {
    const h = headline(1234, { income: 0, spent: 1234, kept: -1234, hasIncome: false, delta: null }); expect([h.label, h.value]).toEqual(['spent this month', 1234]);
  });
  test('the line under the number always takes its space', () => {
    let r!: renderer.ReactTestRenderer; act(() => { r = renderer.create(<HomeHeader greeting="Hi" monthSpend={0} onWrap={() => {}} theme={THEMES.q} />); });
    expect(r.root.findByProps({ testID: 'home-line' }).props.style).toEqual(expect.arrayContaining([expect.objectContaining({ minHeight: 22 })]));
  });
});

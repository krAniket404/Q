import { addCheckin, checkinLine, dayKey, evaluateCheckins, pendingToday, sanitizeCheckins } from '../src/lib/checkin';

// December 2026: Mon 7, Tue 8 ... Sun 13, Mon 14
const D = (day: number, h = 12) => new Date(2026, 11, day, h);
const K = (...days: number[]) => days.map(d => dayKey(D(d)));

describe('streak', () => {
  test('empty', () => { expect(evaluateCheckins([], D(10))).toMatchObject({ streak: 0, best: 0, checkedToday: false, freezeFree: true }); });
  test('consecutive days; today open until checked', () => {
    expect(evaluateCheckins(K(7, 8, 9), D(10)).streak).toBe(3);
    expect(evaluateCheckins(K(7, 8, 9, 10), D(10))).toMatchObject({ streak: 4, checkedToday: true });
  });
  test('one missed day is covered by that week free freeze', () => {
    const s = evaluateCheckins(K(7, 8, 10), D(10));
    expect(s.streak).toBe(3); expect(s.frozen).toEqual(K(9)); expect(s.freezeFree).toBe(false);
  });
  test('a second miss in the same week breaks it', () => {
    const s = evaluateCheckins(K(7, 8, 11), D(11));
    expect(s.streak).toBe(1);
  });
  test('the freeze comes back the next week', () => {
    // miss Wed 9 (frozen, week of 7th), miss Wed 16 (frozen, next week)
    const s = evaluateCheckins(K(7, 8, 10, 11, 12, 13, 14, 15, 17), D(17));
    expect(s.streak).toBe(9); expect(s.frozen).toEqual(K(9, 16));
  });
  test('best is kept after a break', () => {
    const s = evaluateCheckins(K(1, 2, 3, 4, 8), D(8));
    expect(s.best).toBeGreaterThanOrEqual(4); expect(s.streak).toBe(1);
  });
  test('last chance is flagged only when yesterday was frozen and today is open', () => {
    expect(evaluateCheckins(K(7, 8, 9), D(10)).lastChance).toBe(false);
    expect(evaluateCheckins(K(7, 8, 10, 11, 12, 13, 14, 15), D(17)).lastChance).toBe(true);
    expect(evaluateCheckins(K(7, 8, 10), D(10)).lastChance).toBe(false);
    expect(evaluateCheckins(K(7, 8), D(10)).lastChance).toBe(true);
  });
  test('a long gap resets', () => { expect(evaluateCheckins(K(1, 2), D(10)).streak).toBe(0); });
  test('next milestone', () => { expect(evaluateCheckins(K(7), D(8)).next).toBe(7); });
});

describe('check-in rules', () => {
  const tx = (id: string, day: number, type = 'debit') => ({ id, type, date: D(day) });
  test('pending counts only today debits not yet labelled', () => {
    const list = [tx('a', 10), tx('b', 10), tx('c', 10, 'credit'), tx('d', 9)];
    expect(pendingToday(list, [], D(10))).toBe(2);
    expect(pendingToday(list, ['a'], D(10))).toBe(1);
    expect(pendingToday(list, ['a', 'b'], D(10))).toBe(0);
    expect(pendingToday([], [], D(10))).toBe(0);
  });
  test('adding is idempotent and sorted', () => {
    const once = addCheckin(K(8), D(10));
    expect(addCheckin(once, D(10))).toEqual(once);
    expect(once).toEqual(K(8, 10));
  });
  test('saved data is cleaned', () => {
    expect(sanitizeCheckins(['2026-12-08', 'x', 5, '2026-12-08', '2027-01-01', '2026-12-09'], D(10))).toEqual(['2026-12-08', '2026-12-09']);
    expect(sanitizeCheckins(null)).toEqual([]);
  });
  test('wording', () => {
    const s = evaluateCheckins([], D(10));
    expect(checkinLine(s, 2)).toMatch(/2 purchases/);
    expect(checkinLine(s, 1)).toMatch(/1 purchase to/);
    expect(checkinLine(s, 0)).toMatch(/start/);
    expect(checkinLine(evaluateCheckins(K(10), D(10)), 0)).toMatch(/Done for today/);
  });
});

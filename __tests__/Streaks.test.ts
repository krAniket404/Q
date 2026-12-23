import { CustomStreak, cleanKeywords, describeRule, evaluateStreak, newStreak, sanitizeStreaks, validateStreak } from '../src/lib/streaks';

const D = (day: number, h = 12) => new Date(2026, 9, day, h, 0);                       // October 2026
const tx = (date: Date, amount = 200, merchant = 'Shop', category = 'Shopping', id?: string, type = 'debit') => ({ id: id || `t${date.getTime()}${amount}${merchant}`, date, amount, merchant, category, type, raw: '' } as any);
const mk = (o: Partial<CustomStreak>, startDay = 1): CustomStreak => newStreak({ kind: 'merchant', keywords: ['swiggy'], ...o } as any, D(startDay));
const at = (day: number, h = 18) => D(day, h);

describe('rule text and validation', () => {
  test('describes each rule in plain words', () => {
    expect(describeRule(mk({ keywords: ['swiggy', 'zomato'] }))).toBe('No Swiggy or Zomato');
    expect(describeRule(mk({ kind: 'category', category: 'Shopping' } as any))).toBe('No Shopping purchases');
    expect(describeRule(mk({ kind: 'window', startHour: 22, endHour: 6 } as any))).toBe('Nothing from 10 PM to 6 AM');
    expect(describeRule(mk({ kind: 'cap', cap: 1500 } as any))).toBe('Spend under ₹1,500 a day');
    expect(describeRule(mk({ kind: 'nospend' } as any))).toMatch(/^No spending/);
  });
  test('asks for what is missing', () => {
    expect(validateStreak({ kind: 'merchant', keywords: [' ', 'a'] })).toMatch(/shop or app/);
    expect(validateStreak({ kind: 'category' })).toMatch(/category/);
    expect(validateStreak({ kind: 'window', startHour: 5, endHour: 5 })).toMatch(/two different/);
    expect(validateStreak({ kind: 'cap', cap: 3 })).toMatch(/₹10/);
    expect(validateStreak({ kind: 'nospend' })).toBeNull();
    expect(cleanKeywords('Swiggy, zomato;  swiggy,, x')).toEqual(['Swiggy', 'zomato', 'swiggy']);
  });
  test('uses the typed name, or the rule when none is typed', () => {
    expect(mk({ name: '  Cook more  ' }).name).toBe('Cook more');
    expect(mk({}).name).toBe('No Swiggy');
  });
  test('saved data is cleaned: damaged entries are dropped', () => {
    const good = mk({});
    expect(sanitizeStreaks([good, { id: 'x' }, null, { id: 'y', start: 1, kind: 'cap', cap: 1 }])).toEqual([good]);
    expect(sanitizeStreaks('nope')).toEqual([]);
  });
});

describe('counting days', () => {
  test('counts finished clean days only: started today means 0', () => {
    const s = mk({}, 10);
    expect(evaluateStreak(s, [], { now: at(10) }).days).toBe(0);
    expect(evaluateStreak(s, [], { now: at(13) }).days).toBe(3);
  });
  test('a merchant purchase ends it; other shops do not', () => {
    const s = mk({}, 1);
    const ok = evaluateStreak(s, [tx(at(2), 300, 'DMART')], { now: at(5) });
    expect(ok.days).toBe(4);
    const hit = evaluateStreak(s, [tx(at(2), 300, 'SWIGGY ORDER'), tx(at(3), 100, 'Uber')], { now: at(5) });
    expect(hit.passesUsed).toBe(1);                // the free pass covers it
    expect(hit.days).toBe(3);
  });
  test('without a pass left, a break resets to zero and best is kept', () => {
    const s = mk({}, 1);
    const r = evaluateStreak(s, [tx(at(2), 100, 'swiggy'), tx(at(4), 100, 'swiggy')], { now: at(7) });
    expect(r.days).toBe(2);                        // days 5 and 6 after the second break
    expect(r.best).toBeGreaterThanOrEqual(2);
  });
  test('a purchase today that breaks the rule counts right away', () => {
    const s = mk({}, 1);
    const r = evaluateStreak(s, [tx(at(5, 9), 100, 'swiggy'), tx(at(2), 100, 'swiggy')], { now: at(5, 20) });
    expect(r.todayOk).toBe(false);
    expect(r.days).toBe(0);
  });
  test('emergency purchases never break it', () => {
    const s = mk({}, 1);
    const r = evaluateStreak(s, [tx(at(2), 900, 'swiggy', 'Dining & Delivery', 'e1'), tx(at(3), 900, 'swiggy', 'Dining & Delivery', 'e2')], { now: at(6), emergencyIds: ['e1', 'e2'] });
    expect(r.days).toBe(5); expect(r.passesUsed).toBe(0);
  });
  test('a free pass is earned after every 7 clean days', () => {
    const s = mk({}, 1);
    // breaks on day 3 (pass used), clean to day 10 (7 clean days earn one back), breaks on day 11 (second pass)
    const r = evaluateStreak(s, [tx(at(3), 1, 'swiggy'), tx(at(11), 1, 'swiggy')], { now: at(13) });
    expect(r.passesUsed).toBe(2);
    expect(r.days).toBeGreaterThanOrEqual(10);
  });
  test('goal reached and next milestone', () => {
    const s = mk({ goalDays: 7 }, 1);
    const r = evaluateStreak(s, [], { now: at(9) });
    expect(r.days).toBe(8); expect(r.reached).toBe(true); expect(r.next).toBe(14);
  });
});

describe('other rules', () => {
  test('category rule', () => {
    const s = mk({ kind: 'category', category: 'Shopping' } as any, 1);
    expect(evaluateStreak(s, [tx(at(2), 50, 'x', 'Groceries')], { now: at(4) }).days).toBe(3);
    expect(evaluateStreak(s, [tx(at(2), 50, 'x', 'Shopping'), tx(at(3), 50, 'x', 'Shopping')], { now: at(4) }).days).toBe(0);
  });
  test('hours rule, including a window across midnight', () => {
    const s = mk({ kind: 'window', startHour: 22, endHour: 6 } as any, 1);
    expect(evaluateStreak(s, [tx(D(2, 21))], { now: at(3) }).passesUsed).toBe(0);
    expect(evaluateStreak(s, [tx(D(2, 23))], { now: at(3) }).passesUsed).toBe(1);
    expect(evaluateStreak(s, [tx(D(2, 3))], { now: at(3) }).passesUsed).toBe(1);
    expect(evaluateStreak(s, [tx(D(2, 6))], { now: at(3) }).passesUsed).toBe(0);
  });
  test('daily limit adds up the day and ignores bills and medical spending', () => {
    const s = mk({ kind: 'cap', cap: 500 } as any, 1);
    expect(evaluateStreak(s, [tx(at(2), 300), tx(at(2), 150, 'a', 'Food')], { now: at(3) }).passesUsed).toBe(0);
    expect(evaluateStreak(s, [tx(at(2), 300), tx(at(2), 250, 'a', 'Food')], { now: at(3) }).passesUsed).toBe(1);
    expect(evaluateStreak(s, [tx(at(2), 3000, 'Airtel', 'Bills'), tx(at(2), 2000, 'Apollo', 'Health')], { now: at(3) }).passesUsed).toBe(0);
  });
  test('no spend: any ordinary purchase breaks it, credits do not', () => {
    const s = mk({ kind: 'nospend' } as any, 1);
    expect(evaluateStreak(s, [tx(at(2), 90, 'a', 'Food')], { now: at(3) }).passesUsed).toBe(1);
    expect(evaluateStreak(s, [tx(at(2), 9000, 'Salary', 'Income', undefined, 'credit')], { now: at(3) }).passesUsed).toBe(0);
  });
});

jest.mock('../src/lib/supabase', () => ({ supabase: { rpc: jest.fn(), from: jest.fn() } }));
import { bothMade, friendOutcome, inviteText, myOutcome, timeLeft } from '../src/lib/challenge';

const T = (h: number, m = 0) => new Date(2026, 11, 10, h, m);
const c: any = { id: 'c1', creator: 'a', friend: 'b', creator_name: 'Asha', friend_name: 'Ravi', window_hours: 12, starts_at: T(9).toISOString(), ends_at: T(21).toISOString() };
const tx = (h: number, o: any = {}) => ({ id: `t${h}`, type: 'debit', amount: 100, category: 'Food', date: T(h), ...o });

describe('my outcome', () => {
  test('waiting until a friend joins', () => { expect(myOutcome({ starts_at: null, ends_at: null }, [], [], T(10))).toBe('waiting'); });
  test('running, then made once the window ends clean', () => {
    expect(myOutcome(c, [], [], T(15))).toBe('running');
    expect(myOutcome(c, [tx(8), tx(22)], [], T(22))).toBe('made');   // outside the window
  });
  test('a purchase inside the window is a miss right away', () => { expect(myOutcome(c, [tx(12)], [], T(13))).toBe('missed'); });
  test('emergencies, bills and medical do not count; credits do not either', () => {
    expect(myOutcome(c, [tx(12, { id: 'e' })], ['e'], T(22))).toBe('made');
    expect(myOutcome(c, [tx(12, { category: 'Bills' }), tx(13, { category: 'Health' }), tx(14, { type: 'credit' })], [], T(22))).toBe('made');
  });
  test('the end time itself is outside the window', () => { expect(myOutcome(c, [tx(21)], [], T(22))).toBe('made'); });
});

describe('friend view', () => {
  test('shows only made or missed, running until reported', () => {
    expect(friendOutcome(c, 'a', [], T(22))).toBe('running');
    expect(friendOutcome(c, 'a', [{ challenge_id: 'c1', user_id: 'b', result: 'missed' }])).toBe('missed');
    expect(friendOutcome(c, 'b', [{ challenge_id: 'c1', user_id: 'b', result: 'missed' }])).toBe('running');   // that is my own result
    expect(friendOutcome({ ...c, friend: null, starts_at: null, ends_at: null }, 'a', [])).toBe('waiting');
  });
  test('both must make it', () => {
    expect(bothMade(c, [{ challenge_id: 'c1', user_id: 'a', result: 'made' }])).toBe(false);
    expect(bothMade(c, [{ challenge_id: 'c1', user_id: 'a', result: 'made' }, { challenge_id: 'c1', user_id: 'b', result: 'missed' }])).toBe(false);
    expect(bothMade(c, [{ challenge_id: 'c1', user_id: 'a', result: 'made' }, { challenge_id: 'c1', user_id: 'b', result: 'made' }])).toBe(true);
  });
});

test('time left and invite wording', () => {
  expect(timeLeft(c, T(19, 30))).toBe('1h 30m left');
  expect(timeLeft(c, T(20, 45))).toBe('15m left');
  expect(timeLeft(c, T(22))).toBe('ended');
  expect(inviteText('ABC123', 'Asha', 12)).toMatch(/ABC123/);
});

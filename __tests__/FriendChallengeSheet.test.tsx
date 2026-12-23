import React from 'react';
import renderer, { act } from 'react-test-renderer';
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');
const mockLoad = jest.fn(); const mockCreate = jest.fn(); const mockSettle = jest.fn();
jest.mock('../src/lib/challenge', () => ({ ...jest.requireActual('../src/lib/challenge'), loadChallenges: (...a: any[]) => mockLoad(...a), createChallenge: (...a: any[]) => mockCreate(...a), settleAll: (...a: any[]) => mockSettle(...a) }));
jest.mock('../src/lib/supabase', () => ({ supabase: {} }));
import FriendChallengeSheet from '../src/components/home/FriendChallengeSheet';
import { THEMES } from '../src/theme/themes';

const theme = THEMES.q;
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
const words = (n: any): string => (n == null ? '' : typeof n === 'string' ? n : Array.isArray(n) ? n.map(words).join('') : n.type === 'Text' ? words(n.children) + '\n' : words(n.children));
const text = (r: renderer.ReactTestRenderer) => words(r.toJSON());

beforeEach(() => { mockLoad.mockResolvedValue({ challenges: [], results: [], balance: 30 }); mockSettle.mockResolvedValue(0); mockCreate.mockResolvedValue({ code: 'ABC123' }); });

test('signed out shows a sign-in line', () => {
  let r!: renderer.ReactTestRenderer;
  act(() => { r = renderer.create(<FriendChallengeSheet visible onClose={() => {}} me={null} transactions={[]} emergencyIds={[]} theme={theme} />); });
  expect(text(r)).toMatch(/Sign in/);
});

test('shows the Qoin balance and asks for a name before starting', async () => {
  let r!: renderer.ReactTestRenderer;
  await act(async () => { r = renderer.create(<FriendChallengeSheet visible onClose={() => {}} me="a" transactions={[]} emergencyIds={[]} theme={theme} />); });
  await flush();
  expect(text(r)).toMatch(/30 Qoins/);
  act(() => { r.root.findByProps({ accessibilityLabel: 'Dare a friend', accessibilityRole: 'button' }).props.onPress(); });
  expect(mockCreate).not.toHaveBeenCalled();
  expect(text(r)).toMatch(/name your friend will see/);
});

test('lists a challenge with only made or missed for the friend', async () => {
  mockLoad.mockResolvedValue({
    challenges: [{ id: 'c1', code: 'ABC123', creator: 'a', friend: 'b', creator_name: 'Asha', friend_name: 'Ravi', window_hours: 12, starts_at: new Date(Date.now() - 3600e3).toISOString(), ends_at: new Date(Date.now() + 3600e3).toISOString() }],
    results: [], balance: 0 });
  let r!: renderer.ReactTestRenderer;
  await act(async () => { r = renderer.create(<FriendChallengeSheet visible onClose={() => {}} me="a" transactions={[]} emergencyIds={[]} theme={theme} />); });
  await flush();
  expect(text(r)).toMatch(/12 hours with Ravi/);
  expect(text(r)).toMatch(/Ravi: Still going/);
});

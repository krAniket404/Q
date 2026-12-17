import React from 'react';
import { Modal, NativeModules, Switch } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';

jest.setTimeout(30000);
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');

import NotificationSettingsScreen from '../src/notifications/NotificationSettingsScreen';
import SettingsScreen from '../src/screens/SettingsScreen';
import { THEMES } from '../src/theme/themes';

beforeAll(() => { jest.useFakeTimers(); });
afterAll(() => { jest.useRealTimers(); });

const allText = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(() => true).flatMap(n => n.children.filter(c => typeof c === 'string') as string[]).join(' | ');
const flush = async (ms = 0) => { await ReactTestRenderer.act(async () => { jest.advanceTimersByTime(ms); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); }); };

let store: { [k: string]: string };
beforeEach(() => {
  store = {};
  NativeModules.SmsModule = { loadData: jest.fn(async (k: string) => store[k] ?? null), saveData: jest.fn(async (k: string, v: string) => { store[k] = v; }) };
});

async function open() {
  let r: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => { r = ReactTestRenderer.create(<NotificationSettingsScreen theme={THEMES.q} onClose={() => {}} />); await Promise.resolve(); });
  await flush(100);
  return r!;
}
const byLabel = (r: ReactTestRenderer.ReactTestRenderer, label: string) => r.root.findAll(n => n.props.accessibilityLabel === label && typeof (n.props.onPress || n.props.onValueChange) === 'function')[0];

test('shows every control and explains when the Android app has not been rebuilt', async () => {
  const r = await open();
  const t = allText(r);
  ['Notifications', 'Smart alerts', 'What Q can tell you', 'How often', 'Quiet hours', 'Need a break?', 'Coming up', 'Try it'].forEach(x => expect(t).toContain(x));
  expect(t).toContain('Alerts need the updated Android app');          // no native module in this environment
  expect(t).toContain('Nothing planned yet');
  expect(r.root.findAllByType(Switch).length).toBe(7);                  // master switch + six alert types
  await ReactTestRenderer.act(() => r.unmount());
});

test('the master switch is saved', async () => {
  const r = await open();
  await ReactTestRenderer.act(async () => { byLabel(r, 'Smart alerts').props.onValueChange(false); await Promise.resolve(); });
  await flush();
  expect(JSON.parse(store['qn:prefs:v1']).enabled).toBe(false);
  await ReactTestRenderer.act(() => r.unmount());
});

test('steppers, sensitivity, and an alert type are saved', async () => {
  const r = await open();
  await ReactTestRenderer.act(async () => { byLabel(r, 'Increase Most per day').props.onPress(); await Promise.resolve(); }); await flush();
  expect(JSON.parse(store['qn:prefs:v1']).maxPerDay).toBe(4);
  await ReactTestRenderer.act(async () => { byLabel(r, 'More alerts').props.onPress(); await Promise.resolve(); }); await flush();
  expect(JSON.parse(store['qn:prefs:v1']).sensitivity).toBe('high');
  await ReactTestRenderer.act(async () => { byLabel(r, 'Bills and subscriptions renewing').props.onValueChange(false); await Promise.resolve(); }); await flush();
  expect(JSON.parse(store['qn:prefs:v1']).kinds.bill_due).toBe(false);
  await ReactTestRenderer.act(async () => { byLabel(r, 'Increase Starts').props.onPress(); await Promise.resolve(); }); await flush();
  expect(JSON.parse(store['qn:prefs:v1']).quiet.startHour).toBe(1);
  await ReactTestRenderer.act(() => r.unmount());
});

test('the settings are remembered the next time the screen opens', async () => {
  store['qn:prefs:v1'] = JSON.stringify({ enabled: true, maxPerDay: 5, sensitivity: 'low' });
  const r = await open();
  expect(allText(r)).toContain('5');
  expect(byLabel(r, 'Fewer alerts').props.accessibilityState.selected).toBe(true);
  await ReactTestRenderer.act(() => r.unmount());
});

test('upcoming alerts are listed with the reason behind each', async () => {
  const at = Date.now() + 86400000;
  store['qn:plan:v1'] = JSON.stringify([{ id: 'a', kind: 'risk_window', key: 'risk:5-22', fireAt: at, title: 'Friday 10 PM–12 AM is when you spend the most', body: 'About ₹953 usually goes out in these hours.', reason: 'Based on your last 90 days: 31 purchases fell in this window.', confidence: 0.8, priority: 100, actions: [] }]);
  const r = await open();
  const t = allText(r);
  expect(t).toContain('Friday 10 PM–12 AM is when you spend the most');
  expect(t).toContain('Why:'); expect(t).toContain('Based on your last 90 days: 31 purchases');
  expect(t).not.toContain('Nothing planned yet');
  await ReactTestRenderer.act(() => r.unmount());
});

test('snooze pauses alerts until a later date', async () => {
  const r = await open();
  await ReactTestRenderer.act(async () => { byLabel(r, 'Pause alerts for 1 week').props.onPress(); await Promise.resolve(); }); await flush();
  expect(JSON.parse(store['qn:prefs:v1']).snoozeUntil).toBeGreaterThan(Date.now() + 6 * 86400000);
  expect(allText(r)).toContain('Paused until');
  await ReactTestRenderer.act(() => r.unmount());
});

test('the test buttons say so when the Android code is not there yet', async () => {
  const r = await open();
  await ReactTestRenderer.act(async () => { byLabel(r, 'Send test in 1 minute').props.onPress(); await Promise.resolve(); }); await flush();
  expect(allText(r)).toContain('Rebuild the app');
  await ReactTestRenderer.act(() => r.unmount());
});

test('Settings has a Notifications row that opens this screen', async () => {
  const props: any = { mode: 'strict', setMode: jest.fn(), resetAppData: jest.fn(), userLabels: [], pinnedFeatures: [], togglePin: jest.fn(), currentThemeId: 'q', setTheme: jest.fn(), isBiometricEnabled: false, setIsBiometricEnabled: jest.fn(), theme: THEMES.q };
  let r: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => { r = ReactTestRenderer.create(<SettingsScreen {...props} />); await Promise.resolve(); });
  expect(allText(r!)).toContain('Heads-ups before your biggest spending hours');
  expect(r!.root.findAllByType(Modal)[0].props.visible).toBe(false);
  await ReactTestRenderer.act(async () => { byLabel(r!, 'Notification settings').props.onPress(); await Promise.resolve(); });
  await flush(100);
  expect(r!.root.findAllByType(Modal)[0].props.visible).toBe(true);
  expect(allText(r!)).toContain('Smart alerts');
  await ReactTestRenderer.act(() => r!.unmount());
});

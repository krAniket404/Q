jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');
import React from 'react';
import { NativeModules, Platform } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { THEMES } from '../src/theme/themes';
import AppBlockerScreen from '../src/screens/AppBlockerScreen';
import { loadBlockerConfig, saveBlockerConfig } from '../src/lib/blockerNative';
import { sanitizeConfig } from '../src/lib/blocker';

const theme: any = Object.values(THEMES)[0];
const text = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findAll(() => true).flatMap(n => n.children.filter(c => typeof c === 'string') as string[]).join(' | ');
const by = (r: ReactTestRenderer.ReactTestRenderer, label: string) => r.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
const flush = async () => { await ReactTestRenderer.act(async () => { await new Promise(res => setTimeout(res, 0)); }); };

let store: { [k: string]: string } = {};
let blocker: any;
const setup = (perm: { usage: boolean; overlay: boolean } = { usage: true, overlay: true }) => {
  store = {};
  Platform.OS = 'android';
  blocker = {
    getLaunchableApps: jest.fn(async () => JSON.stringify([{ pkg: 'com.calc', label: 'Calculator' }, { pkg: 'in.swiggy.android', label: 'Swiggy' }, { pkg: 'com.phonepe.app', label: 'PhonePe' }, { pkg: 'com.google.android.apps.nbu.paisa.user', label: 'Google Pay' }])),
    hasUsageAccess: jest.fn(async () => perm.usage), hasOverlayPermission: jest.fn(async () => perm.overlay),
    openUsageAccessSettings: jest.fn(), openOverlaySettings: jest.fn(),
    applyConfig: jest.fn(async () => perm.usage && perm.overlay), getLog: jest.fn(async () => '[]'),
  };
  (NativeModules as any).QBlocker = blocker;
  (NativeModules as any).SmsModule = { loadData: jest.fn(async (k: string) => store[k] ?? null), saveData: jest.fn(async (k: string, v: string) => { store[k] = v; return true; }) };
};
const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
afterEach(async () => { await ReactTestRenderer.act(async () => { mounted.splice(0).forEach(r => r.unmount()); }); });
const render = async () => { let r!: ReactTestRenderer.ReactTestRenderer; await ReactTestRenderer.act(async () => { r = ReactTestRenderer.create(<AppBlockerScreen theme={theme} onClose={() => undefined} />); }); mounted.push(r); await flush(); return r; };

describe('blocker storage', () => {
  beforeEach(() => setup());
  test('saves a cleaned copy where the phone reads it and starts the watcher', async () => {
    const running = await saveBlockerConfig(sanitizeConfig({ enabled: true, apps: [{ pkg: 'a', label: 'A' }], rules: [{ id: 'x', name: 'n', days: [1], startMin: 600, endMin: 700 }] }));
    expect(running).toBe(true);
    expect(JSON.parse(store.blocker_config_v1).apps[0].pkg).toBe('a');
    expect(blocker.applyConfig).toHaveBeenCalledTimes(1);
    expect((await loadBlockerConfig()).rules).toHaveLength(1);
  });
  test('without the native module (old build) it saves and reports not running', async () => {
    delete (NativeModules as any).QBlocker;
    expect(await saveBlockerConfig(sanitizeConfig({ enabled: true }))).toBe(false);
  });
});

describe('blocker screen', () => {
  test('on an old build it says to rebuild', async () => {
    setup(); delete (NativeModules as any).QBlocker;
    const r = await render();
    expect(text(r)).toMatch(/needs the updated Android app/);
  });
  test('asks for the two permissions that are missing, and opens the right setting', async () => {
    setup({ usage: false, overlay: false });
    const r = await render();
    expect(text(r)).toMatch(/Usage access/); expect(text(r)).toMatch(/Display over other apps/);
    await ReactTestRenderer.act(async () => { by(r, 'Open usage access settings').props.onPress(); by(r, 'Open display over other apps settings').props.onPress(); });
    expect(blocker.openUsageAccessSettings).toHaveBeenCalled(); expect(blocker.openOverlaySettings).toHaveBeenCalled();
  });
  test('with permissions on, adding a preset block and switching on starts the watcher', async () => {
    setup();
    const r = await render();
    expect(text(r)).not.toMatch(/Step 1/);
    await ReactTestRenderer.act(async () => { by(r, 'Add Late night').props.onPress(); }); await flush();
    expect(text(r)).toMatch(/Every day, 10:00 PM to 6:00 AM/);
    await ReactTestRenderer.act(async () => { r.root.findAll(n => n.props.accessibilityLabel === 'Pause payment apps in my chosen hours' && typeof n.props.onValueChange === 'function')[0].props.onValueChange(true); }); await flush();
    expect(JSON.parse(store.blocker_config_v1).enabled).toBe(true);
    expect(blocker.applyConfig).toHaveBeenCalled();
  });
  test('strict mode locks every change while a block is running', async () => {
    setup();
    const all = sanitizeConfig({ enabled: true, strict: true, apps: [{ pkg: 'a', label: 'A' }], rules: [{ id: 'all', name: 'Always', days: [0, 1, 2, 3, 4, 5, 6], startMin: 0, endMin: 1440 }] });
    store.blocker_config_v1 = JSON.stringify(all);
    const r = await render();
    expect(text(r)).toMatch(/locked until this block ends/);
    blocker.applyConfig.mockClear();
    await ReactTestRenderer.act(async () => { by(r, 'Add Late night').props.onPress(); }); await flush();
    expect(blocker.applyConfig).not.toHaveBeenCalled();
    expect(JSON.parse(store.blocker_config_v1).rules).toHaveLength(1);
    expect(text(r)).toMatch(/Locked while a block is running/);
  });
});

describe('payment app picker', () => {
  test('lists only payment apps first, adds them all in one tap, and can still show every app', async () => {
    setup();
    const r = await render();
    await ReactTestRenderer.act(async () => { by(r, 'Choose payment apps').props.onPress(); }); await flush();
    const labels = () => r.root.findAll(n => n.props.accessibilityRole === 'checkbox' && n.props.accessibilityLabel && typeof n.props.onPress === 'function').map(n => n.props.accessibilityLabel);
    expect(labels()).toEqual(expect.arrayContaining(['PhonePe', 'Google Pay']));
    expect(labels()).not.toContain('Swiggy'); expect(labels()).not.toContain('Calculator');
    await ReactTestRenderer.act(async () => { by(r, 'Add all payment apps found').props.onPress(); });
    expect(by(r, 'Save 2 apps')).toBeTruthy();
    await ReactTestRenderer.act(async () => { by(r, 'Show all apps').props.onPress(); }); await flush();
    expect(labels()).toContain('Swiggy');
    await ReactTestRenderer.act(async () => { by(r, 'Save 2 apps').props.onPress(); }); await flush();
    expect(JSON.parse(store.blocker_config_v1).apps.map((a: any) => a.pkg).sort()).toEqual(['com.google.android.apps.nbu.paisa.user', 'com.phonepe.app']);
  });
});

describe('settings entry', () => {
  test('Settings has a Payment lock row that opens the blocker modal', async () => {
    setup();
    const { Modal } = require('react-native');
    const SettingsScreen = require('../src/screens/SettingsScreen').default;
    const props: any = { mode: 'liberal', setMode: jest.fn(), resetAppData: jest.fn(), userLabels: [], pinnedFeatures: [], togglePin: jest.fn(), currentThemeId: Object.keys(THEMES)[0], setTheme: jest.fn(), isBiometricEnabled: false, setIsBiometricEnabled: jest.fn(), theme };
    let r!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => { r = ReactTestRenderer.create(<SettingsScreen {...props} />); await Promise.resolve(); });
    mounted.push(r);
    expect(text(r)).toContain('Pause GPay, PhonePe');
    expect(r.root.findAllByType(Modal)[1].props.visible).toBe(false);
    await ReactTestRenderer.act(async () => { by(r, 'Payment lock').props.onPress(); await Promise.resolve(); });
    await flush();
    expect(r.root.findAllByType(Modal)[1].props.visible).toBe(true);
  });
});

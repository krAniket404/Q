import React from 'react';
import renderer, { act } from 'react-test-renderer';
import fs from 'fs';
import path from 'path';
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');
const mockRpc = jest.fn();
jest.mock('../src/lib/supabase', () => ({ supabase: { rpc: (...a: any[]) => mockRpc(...a) } }));
import { deleteAccount } from '../src/lib/account';

beforeEach(() => mockRpc.mockReset());

describe('deleteAccount', () => {
  test('asks the server to delete this person, nothing else', async () => {
    mockRpc.mockResolvedValue({ error: null });
    expect(await deleteAccount()).toEqual({ ok: true });
    expect(mockRpc).toHaveBeenCalledWith('delete_my_account');
  });
  test('says plainly that nothing was deleted when the server function is missing', async () => {
    mockRpc.mockResolvedValue({ error: { message: 'Could not find the function public.delete_my_account in the schema cache' } });
    const r = await deleteAccount(); expect(r.ok).toBe(false); expect(r.message).toMatch(/Nothing was deleted/);
  });
  test('says plainly that nothing was deleted when offline', async () => {
    mockRpc.mockRejectedValue(new Error('Network request failed'));
    const r = await deleteAccount(); expect(r.ok).toBe(false); expect(r.message).toMatch(/Nothing was deleted/);
  });
});

describe('Settings', () => {
  jest.doMock('../src/notifications/NotificationSettingsScreen', () => () => null);
  jest.doMock('../src/screens/AppBlockerScreen', () => () => null);
  const props: any = { mode: 'strict', setMode: jest.fn(), resetAppData: jest.fn(), userLabels: [], pinnedFeatures: [], togglePin: jest.fn(), currentThemeId: 'q', setTheme: jest.fn(), isBiometricEnabled: false, setIsBiometricEnabled: jest.fn() };
  const { THEMES } = require('../src/theme/themes');
  const Settings = () => require('../src/screens/SettingsScreen').default;
  const find = (r: renderer.ReactTestRenderer, label: string) => r.root.findAll(n => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function' && String(n.props.accessibilityLabel || '').includes(label))[0];

  test('deleting needs two taps, and the first changes nothing', async () => {
    const onDelete = jest.fn(); const S = Settings();
    let r!: renderer.ReactTestRenderer;
    await act(async () => { r = renderer.create(<S {...props} theme={THEMES.q} accountEmail="a@b.com" onLogout={jest.fn()} onDeleteAccount={onDelete} />); });
    await act(async () => { find(r, 'Delete my account').props.onPress(); });
    expect(onDelete).not.toHaveBeenCalled();
    await act(async () => { find(r, 'Tap again to delete everything').props.onPress(); });
    expect(onDelete).toHaveBeenCalledTimes(1);
    await act(async () => r.unmount());
  });
  test('the option is not shown to someone who is not signed in', async () => {
    const S = Settings(); let r!: renderer.ReactTestRenderer;
    await act(async () => { r = renderer.create(<S {...props} theme={THEMES.q} />); });
    expect(find(r, 'Delete my account')).toBeUndefined();
    await act(async () => r.unmount());
  });
});

test('App wiring: the phone is cleared only after the server says the account is gone', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'App.tsx'), 'utf8');
  const body = app.slice(app.indexOf('const handleDeleteAccount'), app.indexOf('// Once signed in and agreed'));
  expect(body.indexOf('deleteAccount()')).toBeGreaterThan(-1);
  expect(body.indexOf('if (!r.ok)')).toBeGreaterThan(body.indexOf('deleteAccount()'));
  expect(body.indexOf('handleLogout()')).toBeGreaterThan(body.indexOf('if (!r.ok)'));
});

test('the SQL removes the sign-in account and is limited to the caller', () => {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'delete_account.sql'), 'utf8');
  expect(sql).toMatch(/uid uuid := auth\.uid\(\)/);
  expect(sql).toMatch(/delete from auth\.users where id = uid/);
  expect(sql).toMatch(/revoke all on function public\.delete_my_account\(\) from public, anon/);
  expect(sql).not.toMatch(/delete from [a-z_.]+;/);   // never a delete without a where
});

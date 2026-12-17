/**
 * Guards the seam between JavaScript and Android, because the Kotlin cannot be compiled where this was written.
 * If a method is renamed or an argument is added on one side only, these fail.
 */
import * as fs from 'fs';
import * as path from 'path';

const root = path.join(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
const KT = 'android/app/src/main/java/com/centiq/';

describe('Android <-> JavaScript contract', () => {
  const kt = read(KT + 'QNotificationsModule.kt');
  const native = read('src/notifications/native.ts');
  const kotlin = [...kt.matchAll(/@ReactMethod\s+fun\s+(\w+)\(([^)]*)\)/g)].map(m => ({ name: m[1], args: m[2].split(',').map(s => s.trim()).filter(a => a && !/Promise$/.test(a)).length }));
  const iface = native.slice(native.indexOf('interface QNotificationsNative'), native.indexOf('}', native.indexOf('interface QNotificationsNative')));
  const ts = [...iface.matchAll(/(\w+)\(([^)]*)\)\s*:/g)].map(m => ({ name: m[1], args: m[2].split(',').map(s => s.trim()).filter(Boolean).length }));

  test('every JavaScript method exists on the Kotlin module with the same number of arguments', () => {
    expect(ts.length).toBeGreaterThanOrEqual(10);
    ts.forEach(t => { const k = kotlin.find(x => x.name === t.name); expect(k).toBeTruthy(); expect(k!.args).toBe(t.args); });
  });
  test('the Kotlin module exposes nothing JavaScript does not know about', () => { kotlin.forEach(k => expect(ts.map(t => t.name)).toContain(k.name)); });
  test('the module name matches what JavaScript looks up', () => {
    expect(kt).toMatch(/getName\(\): String = "QNotifications"/);
    expect(native).toContain('NativeModules.QNotifications');
  });
  test('the module is registered in the package', () => { expect(read(KT + 'SmsPackage.kt')).toMatch(/QNotificationsModule\(reactContext\)/); });
});

describe('manifest and receivers', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  test('permissions for notifications, exact alarms and restart', () => {
    ['POST_NOTIFICATIONS', 'SCHEDULE_EXACT_ALARM', 'RECEIVE_BOOT_COMPLETED'].forEach(p => expect(manifest).toContain(`android.permission.${p}`));
  });
  test('every receiver in the manifest has a Kotlin class, and the new ones are declared', () => {
    [...manifest.matchAll(/<receiver android:name="\.(\w+)"/g)].forEach(m => expect(fs.existsSync(path.join(root, KT + m[1] + '.kt'))).toBe(true));
    ['QNotificationReceiver', 'QNotificationActionReceiver', 'QBootReceiver'].forEach(r => expect(manifest).toContain(`android:name=".${r}"`));
    expect(manifest).toMatch(/BOOT_COMPLETED/); expect(manifest).toMatch(/MY_PACKAGE_REPLACED/);
  });
  test('every action the button receiver handles is defined where notifications are built', () => {
    const actions = read(KT + 'QNotificationActionReceiver.kt'), core = read(KT + 'QNotifications.kt');
    [...actions.matchAll(/QNotifications\.(ACTION_\w+)/g)].forEach(m => expect(core).toContain(`const val ${m[1]}`));
  });
  test('feedback outcomes written by Android are the ones JavaScript understands', () => {
    const outcomes = ['acted', 'snoozed', 'not_helpful', 'dismissed'];
    const kt = read(KT + 'QNotificationActionReceiver.kt'), fb = read('src/ml/feedback.ts');
    outcomes.forEach(o => { expect(kt).toContain(`"${o}"`); expect(fb).toContain(`'${o}'`); });
  });
  test('the app reads the tapped notification', () => { expect(read(KT + 'MainActivity.kt')).toMatch(/onNewIntent/); expect(read(KT + 'QNotifications.kt')).toContain('q_notif_key'); expect(read(KT + 'QNotificationsModule.kt')).toContain('q_notif_key'); });
  test('channels match the kinds the planner produces', () => {
    const core = read(KT + 'QNotifications.kt');
    ['risk_window', 'bill_due', 'budget_pace', 'hold_followup'].forEach(k => expect(core).toContain(`"${k}"`));
    ['q_risk', 'q_bills', 'q_budget', 'q_digest'].forEach(c => expect(core).toContain(`"${c}"`));
  });
});

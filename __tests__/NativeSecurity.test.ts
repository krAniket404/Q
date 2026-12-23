import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '..', 'android', 'app', 'src', 'main');
const manifest = fs.readFileSync(path.join(root, 'AndroidManifest.xml'), 'utf8');
const sms = fs.readFileSync(path.join(root, 'java', 'com', 'centiq', 'SmsModule.kt'), 'utf8');
const store = fs.readFileSync(path.join(root, 'java', 'com', 'centiq', 'SecureStore.kt'), 'utf8');
const blocker = fs.readFileSync(path.join(root, 'java', 'com', 'centiq', 'Blocker.kt'), 'utf8');

test('only the system can send the SMS receiver a message', () => {
  const tag = manifest.slice(manifest.indexOf('<receiver android:name=".SmsReceiver"'));
  expect(tag.slice(0, tag.indexOf('>'))).toMatch(/android:permission="android\.permission\.BROADCAST_SMS"/);
});

test('only three components are open to other apps: the launcher screen, the SMS receiver and the boot receiver', () => {
  const tags = manifest.match(/<(activity|receiver|service)\b[^>]*>/g) || [];
  const open = tags.filter(t => /android:exported="true"/.test(t)).map(t => (t.match(/android:name="([^"]+)"/) || [])[1]);
  expect(open).toEqual(['.MainActivity', '.SmsReceiver', '.QBootReceiver']);
});

test('saved data goes through the encrypted store, in both directions', () => {
  expect(sms).toMatch(/SecureStore\.encrypt\(value\)/);
  expect(sms).toMatch(/SecureStore\.decrypt\(it\)/);
});

test('the key lives in the Android Keystore and the cipher is authenticated (AES-GCM)', () => {
  expect(store).toMatch(/AndroidKeyStore/);
  expect(store).toMatch(/BLOCK_MODE_GCM/);
  expect(store).toMatch(/AES\/GCM\/NoPadding/);
});

test('keys that native code reads straight from the preferences file are left readable', () => {
  const m = blocker.match(/KEY_CONFIG = "([^"]+)"/);
  expect(m).not.toBeNull();
  expect(m![1].startsWith('blocker_')).toBe(true);        // the blocker's rules
  expect(store).toMatch(/startsWith\("blocker_"\)/);
  expect(store).toMatch(/"pending_notif_label"/);          // written by the notification button, read natively
});

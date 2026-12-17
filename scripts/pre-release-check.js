// Run before building an APK for testers:  node scripts/pre-release-check.js
const fs = require('fs'); const path = require('path');
const root = path.join(__dirname, '..');
const read = f => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch { return null; } };
let bad = 0;
const check = (ok, good, fix) => { console.log((ok ? '  ✓ ' : '  ✗ ') + (ok ? good : fix)); if (!ok) bad++; };

const legal = read('src/lib/legal.ts') || '';
check(!/CONTACT_EMAIL\s*=\s*'REPLACE/.test(legal), 'Privacy contact email is set', 'Set CONTACT_EMAIL in src/lib/legal.ts (people need an address to ask for deletion)');
const kp = read('android/keystore.properties');
check(!!kp && /storeFile=/.test(kp), 'Release keystore is configured', 'Create android/keystore.properties (see docs/RELEASE.md). Without it the APK is debug-signed and some phones refuse it');
if (kp && /storeFile=/.test(kp)) {
  const f = (kp.match(/storeFile=(.+)/) || [])[1];
  check(!!f && fs.existsSync(path.join(root, 'android', f.trim())), 'Keystore file exists', 'storeFile in keystore.properties points to a file that is not there');
}
const gradle = read('android/app/build.gradle') || '';
const vc = (gradle.match(/versionCode\s+(\d+)/) || [])[1];
console.log('  • versionCode is ' + vc + ' (raise it by 1 for every build you send out, or phones will refuse the update)');
const coach = (read('src/coach/llm.ts') || '') + (read('src/screens/AICoachScreen.tsx') || '');
check(!/GEMINI_API_HERE/.test(coach), 'Gemini key is set', 'Gemini key is still the placeholder: the AI Coach uses its built-in answers only (fine for alpha)');
const sup = read('src/lib/supabase.ts') || '';
check(/supabase\.co/.test(sup), 'Supabase URL present', 'Supabase URL missing');
console.log(bad ? `\n${bad} thing(s) to fix before sending the app to testers.` : '\nReady to build.');
process.exit(0);

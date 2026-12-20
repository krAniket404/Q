#!/usr/bin/env node
// Checks which of the files I have given you are in your project, and whether they are the newest version.
// Run from your project folder:   node check-install.js
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const PACKAGES = [{"label": "Stage 1: floating tab bar", "zip": "FloatingTabBar.tsx (file, not a zip)", "features": ["Floating tab bar with a sliding highlight that hides when you scroll"]}, {"label": "Stage 2: Home", "zip": "home-stage2-ALL.zip", "features": ["Home: month spend counter, Smart Tracking row, \"Q noticed\" late-night insight, persona card, staggered reveal"]}, {"label": "Stage 3: Spend", "zip": "spend-stage3-ALL.zip", "features": ["Spend: 24-hour dial you can drag, day-by-day list with totals"]}, {"label": "Stage 4: Budget", "zip": "budget-stage4-ALL.zip", "features": ["Budget: \"You can spend ₹X a day\" headline, pace bar, category towers with limit lines"]}, {"label": "Stage 5: Coach screen", "zip": "coach-stage5-ALL.zip", "features": ["Coach screen: orb header, \"Ask Q why\", diagnosis-style replies, live facts while answering"]}, {"label": "ML brain", "zip": "ml-brain-ALL.zip", "features": ["Spending-risk model (busiest weekday + hour slots), 7-day alert planner, learning from ignored alerts, synthetic test data"]}, {"label": "Coach engine", "zip": "coach-engine-ALL.zip", "features": ["Coach answers specific questions from your own transactions, remembers follow-ups, uses the AI model only as a checked last resort"]}, {"label": "Notifications", "zip": "notifications-ALL.zip", "features": ["Android alarms and notifications with Hold 24h / Snooze / Not helpful, restart recovery, Notifications settings page"]}, {"label": "Sign-in fix", "zip": "auth-fix-ALL.zip", "features": ["New sign-in / sign-up / password-reset screen, Log out, safer account rules, plain-language errors"]}];
const MANIFEST = {"src/components/FloatingTabBar.tsx":[[0,"e09d51185bf2d83a"]],"src/components/home/HomeHeader.tsx":[[1,"62f2b2af70c7d920"]],"src/components/home/PersonaCard.tsx":[[1,"fee0261eb2adebe4"]],"src/components/home/QNoticed.tsx":[[1,"b9445748b2661c8e"]],"src/components/home/SmartTrackingBanner.tsx":[[1,"c22e5de076adf37c"]],"src/components/Reveal.tsx":[[1,"83c8d2e9bd3dff6a"]],"src/lib/insights.ts":[[1,"7cea78e3d1bb85e4"]],"App.tsx":[[1,"7627db68bc5ec14d"],[7,"0d816a2f204d1836"],[8,"ada5ffa7fd061268"]],"__tests__/HomeStage2.test.tsx":[[1,"d00c90737151b67c"],[6,"22c5499532790140"]],"src/components/spend/RhythmDial.tsx":[[2,"fdd2bf8938ed5c25"]],"src/theme/tokens.ts":[[2,"5b315b9c470db7c2"]],"src/lib/rhythm.ts":[[2,"9f4032a4ee5fe15e"]],"src/lib/groupByDay.ts":[[2,"ec66891980555bf6"]],"src/screens/TransactionsScreen.tsx":[[2,"0a9784429f0e90fd"]],"__tests__/SpendStage3.test.tsx":[[2,"cc8691ccda9e0624"]],"src/components/budget/PaceHero.tsx":[[3,"5abb8b9d054d7b6a"]],"src/components/budget/CategoryTowers.tsx":[[3,"e200fa93ad2bd4f8"]],"src/screens/BudgetsScreen.tsx":[[3,"840a7a18811a196e"]],"__tests__/BudgetStage4.test.tsx":[[3,"a9c4d9d52571037e"]],"src/components/coach/DiagnosticSteps.tsx":[[4,"bbb76f9f9b0ad575"]],"src/lib/coachFacts.ts":[[4,"ece2e581e03cbe65"]],"src/screens/AICoachScreen.tsx":[[4,"27002fbb9a7739b1"],[6,"bd6c1d993ccb035b"]],"__tests__/CoachStage5.test.tsx":[[4,"05ff8a38f53dca7c"],[6,"470b61f839109e47"]],"src/ml/notificationPrefs.ts":[[5,"c662b547452cefcb"],[7,"c662b547452cefcb"]],"src/ml/riskProfile.ts":[[5,"10d2bf0be6dfc89a"],[6,"10d2bf0be6dfc89a"],[7,"10d2bf0be6dfc89a"]],"src/ml/notificationPlanner.ts":[[5,"18a7ead2ea2fc7c5"],[7,"18a7ead2ea2fc7c5"]],"src/ml/scheduleDiff.ts":[[5,"25274691b0feba01"],[7,"25274691b0feba01"]],"src/ml/synthetic.ts":[[5,"67efe8107d2fce5e"],[6,"67efe8107d2fce5e"],[7,"67efe8107d2fce5e"]],"src/ml/feedback.ts":[[5,"2d904cabdece3427"],[7,"2d904cabdece3427"]],"__tests__/MLBrain.test.ts":[[5,"534e1bf3503140e0"]],"data/synthetic/cohort_180d.csv":[[5,"67e78f16c133030c"]],"tools/ml/export_synthetic.ts":[[5,"985b99a968b997d1"]],"tools/ml/backtest.ts":[[5,"4b29e3970d0dda93"]],"tools/ml/tsconfig.json":[[5,"af3a596461a1921c"]],"docs/ML.md":[[5,"34f1f6be3e251c9f"]],"test-data/coach/heldOut.ts":[[6,"9eba781f2cd034d1"],[7,"77e45d7402057da0"]],"test-data/coach/finalTest.ts":[[6,"0cc700030af4bdc6"],[7,"08b6b035d2d4f4fb"]],"src/coach/context.ts":[[6,"df9a7bc7f4db1611"]],"src/coach/index.ts":[[6,"685699ac9bcb45d2"]],"src/coach/queryEngine.ts":[[6,"a799a51b91671e85"]],"src/coach/composer.ts":[[6,"d5127a14d491c46d"]],"src/coach/trainingData.ts":[[6,"5d311706cfae4e50"]],"src/coach/llm.ts":[[6,"070518ebec81d316"]],"src/coach/intents.ts":[[6,"816f0ef76ff11b99"]],"src/coach/timeRange.ts":[[6,"1930a573c6b29248"]],"src/coach/answerQuestion.ts":[[6,"a4b8b85a64907cb4"]],"src/coach/entities.ts":[[6,"116a4c81a3c337d1"]],"src/coach/types.ts":[[6,"7f051ce4ecd06cd1"]],"__tests__/CoachEngine.test.ts":[[6,"271ea5a53aa2af63"]],"tools/coach/eval.ts":[[6,"7187a1d44763eee2"]],"docs/COACH.md":[[6,"ec1a37f0e39cabeb"]],"src/notifications/NotificationService.ts":[[7,"00171e811d6e83f2"],[8,"a5b336b04e826c45"]],"src/notifications/native.ts":[[7,"013a784cd01caae3"]],"src/notifications/NotificationSettingsScreen.tsx":[[7,"e21d7956b61f8696"]],"src/screens/SettingsScreen.tsx":[[7,"a5c56e418310cbb8"],[8,"caca1e8baf028f13"]],"__tests__/NotificationService.test.ts":[[7,"c5032c7d30ea6541"]],"__tests__/NotificationNative.test.ts":[[7,"a8205a63814879d8"]],"__tests__/NotificationSettings.test.tsx":[[7,"fda00be032e4ab33"]],"android/app/src/main/java/com/centiq/QNotificationActionReceiver.kt":[[7,"6a9fe3a2fd07fa19"]],"android/app/src/main/java/com/centiq/MainActivity.kt":[[7,"c972e64fc990b243"]],"android/app/src/main/java/com/centiq/QNotificationsModule.kt":[[7,"315be8ff10776df5"]],"android/app/src/main/java/com/centiq/QBootReceiver.kt":[[7,"1bebabe5ac6c311f"]],"android/app/src/main/java/com/centiq/QNotifications.kt":[[7,"5c98648baddc46aa"]],"android/app/src/main/java/com/centiq/SmsPackage.kt":[[7,"5948fcc74d7c0cec"]],"android/app/src/main/java/com/centiq/QNotificationReceiver.kt":[[7,"de191cfaa1776b33"]],"android/app/src/main/AndroidManifest.xml":[[7,"4de7aac95c5afeac"]],"docs/NOTIFICATIONS.md":[[7,"f92c417d93026640"]],"src/lib/auth.ts":[[8,"14e07d6a6059989e"]],"src/screens/AuthScreen.tsx":[[8,"47ada4b203781292"]],"__tests__/Auth.test.ts":[[8,"04b18b4d6a5bd8c9"]],"__tests__/AuthScreen.test.tsx":[[8,"860989fbcb966983"]],"docs/AUTH.md":[[8,"9ec099b99dd3e562"]]};
const root = process.cwd();
const C = process.stdout.isTTY ? { g: s => `\x1b[32m${s}\x1b[0m`, r: s => `\x1b[31m${s}\x1b[0m`, y: s => `\x1b[33m${s}\x1b[0m`, d: s => `\x1b[2m${s}\x1b[0m`, b: s => `\x1b[1m${s}\x1b[0m` } : { g: s => s, r: s => s, y: s => s, d: s => s, b: s => s };

if (!fs.existsSync(path.join(root, 'package.json')) || !fs.existsSync(path.join(root, 'android'))) {
  console.log(C.r('This is not your project folder.'));
  console.log('Open PowerShell, go to the folder that contains package.json (for you: C:\\Users\\Sherly Sanjana.A\\CentiQ), and run this again.');
  process.exit(2);
}
const hashOf = file => { const text = fs.readFileSync(file).toString('latin1').replace(/\r\n/g, '\n'); return crypto.createHash('sha256').update(Buffer.from(text, 'latin1')).digest('hex').slice(0, 16); };

// status per file: 'ok' (newest), 'older' (an earlier version of mine), 'missing', 'differs'
const status = {};
for (const [file, versions] of Object.entries(MANIFEST)) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) { status[file] = { s: 'missing' }; continue; }
  const last = versions[versions.length - 1];
  if (last[1] === null) { status[file] = { s: 'ok' }; continue; }            // binary file: presence is enough
  const h = hashOf(full);
  if (h === last[1]) { status[file] = { s: 'ok' }; continue; }
  const idx = versions.findIndex(v => v[1] === h);
  status[file] = idx >= 0 ? { s: 'older', from: PACKAGES[versions[idx][0]].label, newest: PACKAGES[last[0]].label } : { s: 'differs', newest: PACKAGES[last[0]].label };
}

let installed = 0, needed = [];
console.log(C.b('\nQ install check') + C.d('   ' + root + '\n'));
PACKAGES.forEach((p, i) => {
  const mine = Object.entries(MANIFEST).filter(([, v]) => v.some(x => x[0] === i));
  const problems = [];
  for (const [file, versions] of mine) {
    const st = status[file];
    const myIdx = versions.findIndex(v => v[0] === i);
    if (st.s === 'ok') { continue; }                                          // newest version present: this package's changes are included
    if (st.s === 'older') { const fromIdx = PACKAGES.findIndex(q => q.label === st.from); if (fromIdx >= i) { continue; } }
    problems.push({ file, st });
  }
  const ok = problems.length === 0;
  if (ok) { installed++; } else { needed.push(p); }
  console.log(`${ok ? C.g('✓') : C.r('✗')} ${C.b(p.label)} ${C.d(`(${mine.length} files)`)}`);
  p.features.forEach(f => console.log(`    ${ok ? C.d(f) : C.d(f)}`));
  problems.slice(0, 6).forEach(({ file, st }) => {
    const why = st.s === 'missing' ? 'missing' : st.s === 'older' ? `older version (from ${st.from}); newest is in ${st.newest}` : `differs from every version I gave you (edited, or from somewhere else); newest is in ${st.newest}`;
    console.log(`    ${C.r('-')} ${file}: ${why}`);
  });
  if (problems.length > 6) { console.log(`    ${C.r('-')} ...and ${problems.length - 6} more`); }
});

console.log('');
if (needed.length === 0) { console.log(C.g(C.b('Everything I have given you is installed and up to date.'))); }
else {
  console.log(C.y(C.b(`${installed} of ${PACKAGES.length} packages are in place.`)));
  console.log('Extract these, in this order (Replace when asked), then run this check again:');
  needed.forEach(p => console.log(`  ${C.b(p.zip)}`));
  console.log(C.d('\nTip: a later package contains newer copies of some files from earlier ones, so installing the last one on the list often fixes several lines at once.'));
}
const extra = ['android/app/src/main/java/com/centiq/QNotifications.kt'].filter(f => !fs.existsSync(path.join(root, f)));
if (extra.length) { console.log(C.d('\nNote: Android (Kotlin) files are only used after a full rebuild: npm run android.')); }

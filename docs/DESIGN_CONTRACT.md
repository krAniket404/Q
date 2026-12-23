# Q design contract

The rules for how Q looks and feels. They come from the founder, in their words, and every screen is built to them. If a change breaks one, the change is wrong, not the rule. Tests in `__tests__/DesignContract.test.ts` check what a machine can check.

## The rules, as given

1. The app should look like an app Apple made.
2. Fast.
3. Consistent.
4. It answers instantly.
5. It shows the results straight away.
6. Same moves, same curves, same timing.
7. No pop-ups.
8. No jumps.

More rules will be added here as they arrive. Add each one in the founder's own words first, then say what it means in the code.

## What each rule means in the code

**Same moves, same curves, same timing.** One curve and one length live in `src/theme/motion.ts` (`Motion.duration`, `Motion.ease`, `move()`). Every transition uses them. No other file writes a duration or an easing. Endless background loops (the orb's breathing, a spinner, a pulse) use `Motion.ambient`. Numbers arrive on the same curve, and start from what they showed before, never from zero.

**No pop-ups.** No `Alert.alert`, ever. Two replacements:
- Telling the person something: `showStatus(text)` (`StatusStrip`). It draws over the top edge, takes no touches, never moves content, and leaves by itself.
- Asking a question: `ConfirmButton`. The first tap changes the button's own words to "Tap again to confirm", in the same place and at the same size. It disarms itself after a few seconds.
- Assumption to confirm with the founder: bottom sheets and full-screen pushes (Spend filters, Notifications, Payment lock) are navigation, not pop-ups, so they stay. They still must share one animation (next rounds).

**No jumps.** Content never moves after it appears. Reserve space before data arrives (skeletons the same size as the real thing), keep text from changing width mid-read, and never insert a row above what the person is reading. A number that changes counts from its old value, not from zero.

**It answers instantly, shows results straight away.** The first frame uses what is already on the phone: the last known state, not a spinner. Work that can be done before the person asks is done before. Anything that needs the network shows the last answer first and swaps in the new one in place.

**Looks like Apple made it.** Quiet surfaces, one accent, generous space, large clear type, a glow only where it means something, no decoration that does not carry information. Dark and light are equal citizens.

## How it is checked

- `DesignContract.test.ts` fails if `Alert.alert` appears anywhere, if a file other than `motion.ts` writes a `duration:` or an `Easing.` curve (loops excepted), or if `LayoutAnimation` presets are used.
- Component tests cover `StatusStrip`, `ConfirmButton` and `AnimatedNumber`.
- Each screen pass ends with a checklist entry in the tester document.

## Round 2 decisions

- **Palette.** Default is Q Gold: warm charcoal (`#14100D`) and warm ivory (`#FAF5EA`), cream type, one gold accent. Haldi was folded into it. Rani, Mor and Monochrome stay as choices. Colour lives in the glow cards, not the chrome.
- **Home leads with what was kept** (income minus spend this month, with a comparison to the same day last month). With no income detected it says what was spent instead, and never claims a "kept" figure it cannot back.
- **No jumps on the first frame.** The first screen waits (up to 1.5 s) for the notification-access answer, so the banner is never inserted above content already on screen. The line under the big number reserves its height.
- **Pull cord.** A drag past 56 pt switches Dark/Light. A tap only tugs. Screen readers get a normal switch. The room changes from behind a veil of the old colour fading on the one curve. Settings keeps Dark / Light / Match phone.

## Round 3 decisions

- **One cover-the-screen layer.** `Panel` draws every sheet, full screen and fade (Sheet, Settings sub-screens, Consent policy, app picker, monthly wrap) on the one curve and length, with an exit as smooth as the entrance. Native modal animations are not used anywhere; a test fails if `<Modal` or `animationType` appears outside `Panel`.
- **The wait is one light.** The loading screen is the orb on the app's own background, with no words to appear and vanish.
- **The morning briefing sheet** reserves its height while loading, so it does not resize when the text arrives.

## Round 4 decisions (Spend, Budget, Coach)

- **Work out, then draw.** Budget's "spent so far" is computed while drawing (not in an effect after it), so the first frame already has the right bars.
- **Wait for saved data rather than show defaults.** Budget draws nothing until its saved limits arrive (a few milliseconds) instead of drawing default limits that then change. Coach draws a blank, not a spinner, while its saved chats load.
- **Follow-up sheets wait one beat.** Choosing "Change category" from a transaction's menu opens the next sheet after `Motion.duration`, so one sheet leaves before the next arrives.

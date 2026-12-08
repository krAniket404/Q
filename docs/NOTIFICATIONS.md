# Q notifications: how the pieces fit

```
transactions, budgets, bills
   -> src/ml/riskProfile.ts          when does this user spend the most?   (weekday x 2-hour slot)
   -> src/ml/notificationPlanner.ts  the next 7 days of alerts, with caps, quiet hours, gaps, reasons
   -> src/notifications/NotificationService.ts   compares the plan with what is scheduled, changes only the difference
   -> QNotificationsModule.kt        the bridge (NativeModules.QNotifications)
   -> QNotifications.kt              AlarmManager alarms + the notification itself + remembers the schedule
   -> QNotificationReceiver.kt       fires at the right minute
   -> QNotificationActionReceiver.kt "Hold 24h", "Snooze 1h", "Not helpful", and swipe-away
   -> QBootReceiver.kt               puts alarms back after a restart or an app update
   -> feedback queue -> next app open -> src/ml/feedback.ts   ignore it 3 times and Q backs off
```

## What the user gets (Settings > Notifications)
Master switch, a switch per alert type, most per day, minimum gap, how early the heads-up arrives, sensitivity
(Fewer / Balanced / More), quiet hours, pause for 1 day / 1 week, the list of coming alerts with the reason for each,
and two test buttons (now, and in 1 minute).

## Alert types
Heads-up before the biggest spending hours (the main one), bills and subscriptions renewing, a category near its limit,
a payday reminder (only if the user's own history shows a payday jump), and a Sunday summary. "Hold 24h" starts the
24-hour rule and sends a follow-up a day later.

## Building it
Kotlin was added, so a normal reload is not enough: run `npm run android` (a full Gradle build, a few minutes).
No new libraries. `androidx.core` is already part of React Native.

## Checking it on a phone
1. Settings > Notifications > allow notifications (Android 13+ asks once).
2. If shown, tap "Open alarm settings" and allow "Alarms & reminders" so alerts arrive on the exact minute.
3. Tap "Send test notification now": you should see a notification with buttons.
4. Tap "Send test in 1 minute", close the app, wait. This exercises the alarm, the notification and its buttons.
5. Press "Hold 24h" or "Not helpful", then reopen the app. The choice is read back.
6. Optional: `adb shell dumpsys alarm | findstr centiq` lists the alarms the app has scheduled.
7. Restart the phone and run step 6 again: the alarms should still be there.

## Honest limits
- Android only. iOS has no native module here; the screen explains that.
- Alerts need about two weeks of history before Q sees a pattern. A user with no time pattern gets almost none, by design.
- Exact alarms need the user to allow "Alarms & reminders" on Android 12+. Otherwise Android may delay an alert by a few minutes.
- Google Play requires a declaration to use SCHEDULE_EXACT_ALARM. Review the current policy before release.
- Some phone makers stop background alarms for "optimised" apps (Xiaomi, Oppo, Vivo, OnePlus). If alerts do not arrive, set battery to "unrestricted" for Q.
- Written without an Android compiler. `__tests__/NotificationNative.test.ts` checks that the Kotlin and the JavaScript agree on every
  method name and argument count, but the first Gradle build is the real compile check.
- The older single daily reminder (DailyReminderReceiver) is untouched and separate.

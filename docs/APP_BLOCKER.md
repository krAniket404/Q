# Payment lock (the App blocker)

Settings, then Payment lock. The user picks payment apps (Google Pay, PhonePe, Paytm...) and hours. In those hours, opening one of them shows Q's "paused" screen. When a shopping app offers UPI payment, Android opens the payment app, so the payment is stopped from any app. Card payments, and payments made fully inside one app, are not covered. The engine can block any app: the picker lists payment apps first and has a "Show all apps" button.

## How it works
- A small Android service (`BlockerService.kt`) checks once a second which app is in front (Usage access). If it is a chosen app and a block is running, it opens `BlockedActivity.kt` on top (Display over other apps).
- Rules live in one JSON string (`blocker_config_v1` in the app's private storage). `src/lib/blocker.ts` and `Blocker.kt` read the same string and use the same schedule rule. Keep `ruleActive` the same in both.
- Nothing leaves the phone. Q never reads what is inside the paused app.
- "Also block my risky hours" copies the hours Q has learned (the notification planner) into the blocker each time alerts are recalculated.
- Strict mode locks the settings screen while a block is running. It does not stop the user from uninstalling Q or turning off the permissions in Android settings; a determined user can always do that.
- "I really need it": a wait (default 60 s), then a break (default 10 min), at most 2 a day. Setting breaks to 0 makes a hard block. This keeps Q from trapping someone who needs Maps or a payment app in an emergency.
- Q itself, the home screen, Settings, the dialer and emergency apps are never listed or blocked.
- A log (last 300 events: blocked, went home, used a break) feeds the "This week" line. Use it in the alpha: it is a real measure of how often the blocker interrupts a habit.

## Needs a native rebuild
New Kotlin files and manifest entries, so run `npx react-native run-android` once.

## Google Play
- Permissions: `PACKAGE_USAGE_STATS`, `SYSTEM_ALERT_WINDOW`, `FOREGROUND_SERVICE_SPECIAL_USE`. Play asks for a declaration for the foreground service type and reviews the overlay permission. Describe it as a user-controlled focus tool.
- It does not use the Accessibility API, which Play restricts more heavily.

## Known limits
- Some phone makers (Xiaomi, Oppo, Vivo, Samsung power saving) stop background services. Tell testers to allow Q to run in the background.
- The block screen appears about a second after the app opens, because the service polls once a second.
- The Kotlin was written without an Android compiler available here: the first `run-android` is its first real compile.

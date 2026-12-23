# Building the alpha APK and getting it onto friends' phones

## Why some friends could not install it
The old release build was signed with the *debug* key. Phones and Google Play Protect treat that as an unknown, untrusted app, and "App not installed" appears if the friend ever had a different build of Q on the phone. A real release key plus a proper invite link fixes most of it. `docs/TESTER_GUIDE.md` covers the rest.

## One-time: make your release key (keep it forever, never share it)
PowerShell, from the project folder:
```
cd "C:\Users\Sherly Sanjana.A\CentiQ\android\app"
& "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -storetype PKCS12 -keystore q-release.keystore -alias q-upload -keyalg RSA -keysize 2048 -validity 10000
```
Answer the questions and **write down the password**. Back up `q-release.keystore` somewhere safe (email it to yourself, a USB stick): if you lose it you cannot update the app for anyone.

Then create `android\keystore.properties` with exactly:
```
storeFile=app/q-release.keystore
storePassword=YOUR_PASSWORD
keyAlias=q-upload
keyPassword=YOUR_PASSWORD
```
(This file is already ignored by git.)

## Every build
1. `node scripts/pre-release-check.js` — fix any ✗ (the contact email in `src/lib/legal.ts` is required).
2. In `android/app/build.gradle` raise `versionCode` by 1 (1 → 2 → 3 ...).
3. If an older Q is on your phone, uninstall it once (the signing key changed).
4. Build:
```
cd "C:\Users\Sherly Sanjana.A\CentiQ\android"
.\gradlew assembleRelease
```
The file is `android\app\build\outputs\apk\release\app-release.apk`. It contains every phone type (32 and 64 bit), so one file works for everyone.
5. Install it on your own phone first and check: sign up, allow SMS, see transactions.

## Sending it to friends (use Firebase App Distribution; your project already has it)
Firebase console → project **CentiQ** → **Run / Release & Monitor → App Distribution** → *Get started*.
1. **Testers & Groups** → new group `friends` → add their Gmail addresses.
2. **Releases** → *Distribute app* → drag `app-release.apk` → pick the group `friends` → *Distribute*.
3. Each friend gets an email. On their phone they open it, tap *Download* or install the *Firebase App Tester* app it offers, and tap Install.
A new build later: repeat step 2. Friends get the update notice.
Send them `docs/TESTER_GUIDE.md` along with the invite.

## Before more than a handful of people use it
- Privacy page live on your website: `node scripts/build-privacy.js your@email.com`, upload `docs/privacy.html` to your website at `/privacy.html`.
- Supabase rules done (`docs/SUPABASE_SETUP.md`).
- Make the GitHub repo private (the Supabase key and your code are public right now).
- Google Play will later require a public privacy-policy link, an in-app way to delete accounts, and a form explaining why Q needs SMS access.

## Release build (the one for Google Play)
`android/app/build.gradle` now shrinks and obfuscates release builds (R8) and signs them with your key when `android/keystore.properties` exists. Google Play wants an **app bundle**, not an APK:
```
cd "C:\Users\Sherly Sanjana.A\CentiQ\android"
.\gradlew bundleRelease
```
The file is `android\app\build\outputs\bundle\release\app-release.aab`. Raise `versionCode` by 1 for every upload.

**After any change to this build setup, install a release build on a real phone and test everything**: sign-in, SMS reading, the notification button, the app blocker, the pull cord, deleting an account. Shrinking can break something that works in a debug build, and the only way to know is to try. If something is missing, send me the error from `adb logcat` and I will add the right keep rule.

## Google Play checklist (things only you can do in the Play Console)
1. Create the app and pay the one-time developer fee.
2. Store listing: name, short and full description, 512x512 icon, 1024x500 banner, at least 2 phone screenshots.
3. **Privacy policy link:** upload `docs/privacy.html` (`node scripts/build-privacy.js your@email.com`) to your website and paste its address.
4. **Data safety form:** say Q collects financial info (transactions) and email, encrypted in transit, and that users can request deletion (in the app: Settings, Delete my account).
5. **SMS permission declaration:** Play only allows reading SMS for approved uses. Q reads bank messages to show spending. Fill in the declaration form and explain that, with a short screen recording showing the consent screen and the transactions list.
6. Content rating questionnaire, target audience (18+, see the privacy policy) and the news/ads answers (no ads).
7. Upload the `.aab` to **Internal testing** first, add testers, fix what they find, then promote to production.

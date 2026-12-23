# Duo Leveling

A two-player daily challenge: 20+ pushups and 30+ ab reps every day.
Dark "system window" look, levels, E to S ranks, streaks, and a head-to-head with your rival.
**No accounts, no sign-ups, no cost.**

## What it does
- **Daily reminder** at the time each person picks (change it under SYSTEM).
- **Check-ins**: log each set on the QUEST tab. Extra reps are welcome and earn XP. You can undo a mistaken set.
- **Forgot to check in?** Yesterday can still be logged today. It keeps your streak, and your rival sees it was logged late.
- **Rival alerts**: when you clear the quest, your friend gets "[SYSTEM] Shadow cleared the Daily Quest".
- **Progress**: STATUS tab shows level, rank, streak, best streak, totals, a 14-day chart and head-to-head.
- **Season**: each calendar year from 2027 is a season. The QUEST tab shows the day number, days cleared and who is ahead.
  Days before 1 January 2027 are the warm-up.
- **Extra workouts**: tap ADD WORKOUT (QUEST or JOURNAL) and define your own: name, reps, and a description such as the
  variation or added weight. They earn up to 100 bonus XP a day.
- **Notes**: write one for any day in the JOURNAL. They stay on your phone unless you choose to share one with your rival.
- **Calendar**: every day for both players, plus a year map. Tap a day to see the reps.
- **Perfect blocks**: a badge for clearing every day of a two-month block (STATUS tab).
- Works offline; your stats are shared again once you're back online.

## How it works (no accounts)
- Your full history is saved on your own phone.
- Each phone shares a small summary of its stats through **ntfy.sh**, a free public relay that needs no sign-up.
  The 10-character party code is the secret that keeps your party's messages private.
- Alerts arrive through the free **ntfy** app (Android and iPhone), subscribed to your personal topic.
- **GitHub** (this repository) builds the Android app and hosts the iPhone web version for free.

## Install

### Android
1. Install **ntfy** from the Play Store.
2. Download the app: https://github.com/Shadow-Steel/Duo-Leveling/releases/latest/download/duo-leveling.apk and open it.
   If asked, allow your browser to "install unknown apps".
3. Open Duo Leveling, enter your name, choose **Create group**, and send the party code to your friend.
4. On the Quest screen tap **NTFY APP** (this subscribes ntfy to your alerts), then **DONE, I'M SUBSCRIBED**.

### iPhone (iOS 16.4 or newer)
1. Open https://shadow-steel.github.io/Duo-Leveling/ in **Safari**.
2. Tap **Share** (square with an arrow) > **Add to Home Screen**, then open **Duo Leveling from the new icon**.
3. Enter your name, choose **Join with code**, and type your friend's party code.
4. Install **ntfy** from the App Store, then on the Quest screen tap **NTFY APP** (or copy the topic and add it
   in ntfy with the + button). Alternative: tap **NTFY WEB** and add ntfy's web page to the Home Screen too.
   Tap **DONE, I'M SUBSCRIBED**.

The iPhone gets its daily reminder through ntfy (the web version can't set alarms itself).
Opening the app at least once every 3 days keeps the next reminders scheduled.

## Good to know
- ntfy.sh is a free, best-effort service with no delivery guarantee. If an alert is late, the app still shows
  your rival's progress whenever you open it.
- Deleting the app (or the Home Screen icon) erases that phone's history. Your rival keeps your last summary.
- Updating: push a change to `main` and GitHub rebuilds both versions (Actions tab). Android: install the new APK
  over the old one. iPhone: reopen the app.

## For developers
Expo SDK 58 / React Native, TypeScript. `npm install`, then `npx expo start`.
Set `EXPO_PUBLIC_NTFY_URL` to use your own ntfy server instead of ntfy.sh.
`.github/workflows/build.yml` builds the APK (expo prebuild + Gradle) and deploys the web build to GitHub Pages.

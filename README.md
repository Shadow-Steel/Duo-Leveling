# Duo Leveling

A two-player daily challenge: 20+ pushups and 30+ ab reps every day.
Dark "system window" look, levels, E to S ranks, streaks, and a head-to-head with your rival.
**No accounts, no sign-ups, no cost.**

## What it does
- **Daily reminder** at the time each person picks (change it under System).
- **Pace coach**: tap **Start quest** and follow the voice: down, up, one. Nothing to tap while you train; correct the
  count when you stop. Set the pace, and rest between sets for 15 seconds to 10 minutes.
- **Quick log**: or type in a set yourself. Extra reps are welcome and earn XP. You can undo a mistaken set.
- **Forgot to check in?** Yesterday can still be logged today. It keeps your streak, and your rival sees it was logged late.
- **Rival alerts**: when you clear the quest, your friend gets "[SYSTEM] Shadow cleared the Daily Quest".
- **Duo streak**: days in a row that you both cleared. It powers up the fighter beside your level, from Base to Silver
  (7, 14, 30, 60, 100 and 200 days). The fighter sleeps until you have both cleared the day.
- **Weekly duel**: up to 100 points a day for quest progress, Monday to Sunday.
- **Trophies**: nine to earn, on the Status tab.
- **Progress**: the Status tab shows level, rank, streak, best streak, totals, a 14-day chart and head-to-head.
- **Season**: each calendar year from 2027 is a season. The Quest tab shows the day number, days cleared and who is ahead.
  Days before 1 January 2027 are the warm-up.
- **Extra workouts**: tap **Add workout** (Quest or Journal) and define your own: name, reps, and a description such as the
  variation or added weight. They earn up to 100 bonus XP a day.
- **Notes**: write one for any day in the Journal. They stay on your phone unless you choose to share one with your rival.
- **Calendar**: every day for both players, plus a year map. Tap a day to see the reps.
- **Perfect blocks**: a badge for clearing every day of a two-month block (Status tab).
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
4. On the Quest screen tap **ntfy app** (this subscribes ntfy to your alerts), then **Done, I'm subscribed**.

That was the only download: from then on the app updates itself (see below).

### iPhone (iOS 16.4 or newer)
1. Open https://shadow-steel.github.io/Duo-Leveling/ in **Safari**.
2. Tap **Share** (square with an arrow) > **Add to Home Screen**, then open **Duo Leveling from the new icon**.
3. Enter your name, choose **Join with code**, and type your friend's party code.
4. Install **ntfy** from the App Store, then on the Quest screen tap **ntfy app** (or copy the topic and add it
   in ntfy with the + button). Alternative: tap **ntfy web** and add ntfy's web page to the Home Screen too.
   Tap **Done, I'm subscribed**.

The iPhone gets its daily reminder through ntfy (the web version can't set alarms itself).
Opening the app at least once every 3 days keeps the next reminders scheduled.

## Good to know
- ntfy.sh is a free, best-effort service with no delivery guarantee. If an alert is late, the app still shows
  your rival's progress whenever you open it.
- Deleting the app (or the Home Screen icon) erases that phone's history. Your rival keeps your last summary.
- Updating: push a change to `main` and GitHub rebuilds both versions (Actions tab). Both phones pick it up by
  themselves: Android downloads it in the background and offers a restart, the iPhone gets it when the app is reopened.
  Only a change to the native half (a new package, a new Expo version, the settings in `app.json`) needs the APK again;
  the app then shows a download button.

## For developers
Expo SDK 58 / React Native, TypeScript. `npm install`, then `npx expo start`.
Set `EXPO_PUBLIC_NTFY_URL` to use your own ntfy server instead of ntfy.sh.
`.github/workflows/build.yml` builds the APK (expo prebuild + Gradle) and deploys the web build to GitHub Pages.
The same workflow puts each version on Pages as a static [Expo update](https://docs.expo.dev/technical-specs/expo-updates-1/)
(`scripts/make-update.mjs`). `runtimeVersion` in `app.config.js` decides which installs may take it.
`.github/workflows/check.yml` installs a pull request on an Android emulator, updates it over the air and plays a day.

The animations are drawn by `src/fx/engine.js`: on a canvas on the web, in a transparent web view on Android.
Run `npm run fx` after editing it. The art is original. Sound words use Dela Gothic One and the interface uses
Chakra Petch, both under the SIL Open Font License.

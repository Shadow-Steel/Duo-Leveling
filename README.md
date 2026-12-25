# Duo Leveling

A daily challenge for up to 10 friends: 20+ pushups and 30+ ab reps every day.
Dark "system window" look, levels, E to S ranks, player stats, a coach that talks, streaks and a weekly league.
**Players need no account, and nothing costs money.**

## What it does
- **Daily reminder** at the time each person picks (change it under System).
- **Pace coach**: tap **Start quest** and follow the voice: down, up. Nothing to tap while you train; correct the
  count when you stop. Set the pace, and rest between sets for 15 seconds to 10 minutes.
- **Quick log**: or type in a set yourself. Extra reps are welcome and earn XP. You can undo a mistaken set.
- **Forgot to check in?** Yesterday can still be logged today. It keeps your streak, and your party sees it was logged late.
- **Party of up to 10**: the Quest tab shows everyone's day. Tap a member for their week, extra workouts and shared notes.
- **Party alerts**: when you clear the quest, the others get "[SYSTEM] Shadow cleared the Daily Quest".
- **Party streak**: days in a row that at least two thirds of the party cleared (both of you in a party of two). It powers
  up the fighter beside your level, from Base to Silver (7, 14, 30, 60, 100 and 200 days).
- **Weekly league**: up to 100 points a day for quest progress, Monday to Sunday. The beam battle is against the player
  next to you in the table.
- **Player stats** (Status tab): Strength, Speed, Agility, Stamina, Core and Discipline spread to the corners of a chart as
  you train. The name of an extra workout decides what it trains, and you can change that. Stats never shrink.
- **Coach**: a plan for today built from your own reps, goals and lowest stat; answers to questions; spoken out loud. It
  learns when you train, which day you skip and how hard workouts feel. You can see it all and make it forget.
- **Goals, weight, height and BMI**: pushup and weight goals fill in by themselves. No BMI or weight goals under 18, and no
  unhealthy targets.
- **Injury guide**: tap where it hurts. Mild and moderate pain get a recovery quest with safer exercises that still counts.
  Strong pain or a warning sign means rest: the streak is paused and the guide sends you to a professional.
- **Trophies**: nine to earn, on the Status tab.
- **Progress**: the Status tab shows level, rank, streak, best streak, totals, a 14-day chart and head-to-head with anyone.
- **Season**: each calendar year from 2027 is a season. The Quest tab shows the day number, days cleared and who is ahead.
  Days before 1 January 2027 are the warm-up.
- **Extra workouts**: tap **Add workout** (Quest or Journal) and define your own: name, reps, and a description such as the
  variation or added weight. They earn up to 100 bonus XP a day.
- **Notes**: write one for any day in the Journal. They stay on your phone unless you choose to share one with your party.
- **Calendar**: every day for you and any member, plus a year map. Tap a day to see the reps.
- **Perfect blocks**: a badge for clearing every day of a two-month block (Status tab).
- Works offline; your stats are shared again once you're back online.

## How it works
- Your full history is saved on your own phone. Weight, height, age, goals, injuries and what the coach learned never leave
  it. On recovery days the party sees the word Recovery, not why.
- Each phone shares a small summary of its reps and stats through the **party relay** in `relay/`, a free Cloudflare Worker
  that the owner of this repository runs. The 10-character party code is the secret that keeps your party private.
- iPhones get alerts and reminders straight from the relay. Android gets party alerts through the free **ntfy** app, and its
  reminder from the app itself.
- **GitHub** (this repository) builds the Android app and hosts the iPhone web version for free.

## Install

### Android
1. Install **ntfy** from the Play Store.
2. Download the app: https://github.com/Shadow-Steel/Duo-Leveling/releases/latest/download/duo-leveling.apk and open it.
   If asked, allow your browser to "install unknown apps".
3. Open Duo Leveling, enter your name, choose **Create party**, and send the party code to your friends.
4. On the Quest screen tap **Open ntfy** (this subscribes ntfy to your alerts), then **Done, I'm subscribed**.

That was the only download: from then on the app updates itself (see below).

### iPhone (iOS 16.4 or newer)
1. Open https://shadow-steel.github.io/Duo-Leveling/ in **Safari**.
2. Tap **Share** (square with an arrow) > **Add to Home Screen**, then open **Duo Leveling from the new icon**.
3. Enter your name, choose **Join with code**, and type your friend's party code.
4. On the Quest screen tap **Turn on alerts** and allow notifications.

## Good to know
- Alerts are best effort. If one is late, the app still shows your party's progress whenever you open it.
- A member who leaves, or whose phone is silent for 30 days, frees their place. After 7 silent days they no longer count for
  the party streak.
- Deleting the app (or the Home Screen icon) erases that phone's history. Your party keeps your last summary.
- Updating: push a change to `main` and GitHub rebuilds both versions (Actions tab). Both phones pick it up by
  themselves: Android downloads it in the background and offers a restart, the iPhone gets it when the app is reopened.
  Only a change to the native half (a new package, a new Expo version, the settings in `app.json`) needs the APK again;
  the app then shows a download button.

## For developers
Expo SDK 58 / React Native, TypeScript. `npm install`, then `npx expo start`.
`EXPO_PUBLIC_RELAY_URL` and `EXPO_PUBLIC_NTFY_URL` point the app at another relay or ntfy server.
The relay is one Worker with a Durable Object per party. Cloudflare deploys `relay/` on every push to `main`;
`cd relay && npm install && npm test` runs it locally.
`scripts/make-voice.py` and `scripts/make-lines.py` record the coach's words and sentences for Android.
`.github/workflows/build.yml` builds the APK (expo prebuild + Gradle) and deploys the web build to GitHub Pages.
The same workflow puts each version on Pages as a static [Expo update](https://docs.expo.dev/technical-specs/expo-updates-1/)
(`scripts/make-update.mjs`). `runtimeVersion` in `app.config.js` decides which installs may take it.
`.github/workflows/check.yml` installs a pull request on an Android emulator, updates it over the air and plays a day.

The animations are drawn by `src/fx/engine.js`: on a canvas on the web, in a transparent web view on Android.
Run `npm run fx` after editing it. The art is original. Sound words use Dela Gothic One and the interface uses
Chakra Petch, both under the SIL Open Font License.

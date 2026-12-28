# Duo Leveling

A daily challenge for up to 10 friends, 20+ pushups and 30+ ab reps every day, and a training plan for everyone's own
fitness goals. Dark "system window" look, levels, E to S ranks, a weekly boss, a coach that talks, and streaks.
**Players need no account, and nothing costs money.**

## What it does

Five tabs: Today, Plan, Guides, Party and Progress. The Coach and Settings are the two buttons at the top of Today.

### The daily quest
- **Daily reminder** at the time each person picks (change it in Settings).
- **Pace coach**: tap **Start quest** and follow the voice: down, up. Nothing to tap while you train; correct the
  count when you stop. Set the pace, and rest between sets for 15 seconds to 10 minutes.
- **Quick log**: or type in a set yourself. Extra reps are welcome and earn XP. You can undo a mistaken set.
- **Forgot to check in?** Yesterday can still be logged today. It keeps your streak, and your party sees it was logged late.
- **Extra workouts**: tap **Add workout** (Today or Journal) and define your own: name, reps, and a description such as the
  variation or added weight. Together with training sessions they earn up to 100 bonus XP a day.
- **Habits**: water, protein, sleep and steps with one tap each, and up to five habits of your own.

### Goals and training
- **Goals in your own words**, measured by a number, by days a week or by your own steps, with a reason and a date if you
  like. The app warns when a date asks too much of your body. Pushup and weight goals fill in by themselves. No weight goals
  under 18, and no unhealthy targets.
- **A week built around them**: choose your training days, the minutes you have and where you train. Say which equipment
  and weights you own at each place, and the plan only uses those. Swap any exercise, also for your own.
- **Technique guides** for 18 exercises: a 3D figure shows the right way and the common mistake, from every side, with
  steps, safety tips and a link to a real trainer.
- **Guided sessions**: warm-up, sets with one tap each, a rest timer, run and walk intervals with a voice, and a "Something
  hurts" button. A short health check comes before the first one.
- **How do you feel?** Three taps make today's session full, shorter or easy. On Sunday the coach asks how the week felt and
  suggests the next one.
- Missing a session never breaks a streak. Only the daily quest counts for that.

### Your watch
- Connect a **Samsung, Apple, Xiaomi, Honor, OPPO or Huawei** watch under Today, Plan or Settings. The app says honestly what
  each brand shares on your phone, and you choose what it may read: sleep, heart rate, steps, workouts and weight.
- A short night or a high resting heart rate makes today's session a little easier. Football or a ride counts as cardio, so
  the next run gets shorter. You always have the last word under Coach.
- It fills in the sleep and steps habits, and any goal you allow it to, such as "Sleep 7 hours" or "Run 5 km". Progress
  shows your nights, your resting heart rate over eight weeks and your cardio minutes. Runs show your easy heart rate zone.
- Android reads from Google's **Health Connect**, where the watch apps put their numbers. Apple only lets apps from its store
  read Apple Health, so on an iPhone a small **shortcut** in Apple's free Shortcuts app copies the numbers and you paste them.
- What the watch says never earns XP or raid damage, so training counts the same with and without one.

### Party of up to 10
- **Weekly raid**: everyone fights the same boss from Monday to Sunday. A cleared quest does 10 damage, a session up to 30.
- **What your party did**, with a cheer for each. Tap a member for their week, extra workouts and shared notes.
- **Party alerts**: when you clear the quest, the others get "[SYSTEM] Shadow cleared the Daily Quest".
- **Party streak**: days in a row that at least two thirds of the party cleared (both of you in a party of two). It powers
  up the fighter beside your level, from Base to Silver (7, 14, 30, 60, 100 and 200 days).
- **Weekly league**: up to 100 points a day for quest progress, Monday to Sunday. The beam battle is against the player
  next to you in the table.

### Coach
- A plan for today built from your own reps, goals and equipment, what it changed and why, and answers to questions, spoken
  out loud. You can always overrule it. It learns when you train, which day you skip and how hard workouts feel. You can see
  it all and make it forget.
- **Weight, height and BMI**. No BMI under 18.
- **Injury guide**: tap where it hurts. Mild and moderate pain get a recovery quest with safer exercises that still counts,
  and training sessions leave out what loads that spot. Strong pain or a warning sign means rest: the streak is paused and
  the guide sends you to a professional.

### Progress
- This week, sessions each week, and an estimate of how rested each muscle is.
- **Stats and trophies**: Strength, Speed, Agility, Stamina, Core and Discipline spread to the corners of a chart as you
  train and never shrink. Level, rank, streaks, nine trophies, a 14-day chart and head-to-head with anyone.
- **Calendar** of every day for you and any member, plus a year map, and a **journal** for notes. Notes stay on your phone
  unless you choose to share one with your party.
- **Season**: each calendar year from 2027 is a season, with a badge for clearing every day of a two-month block. Days
  before 1 January 2027 are the warm-up.

Works offline; your stats are shared again once you're back online.

## How it works
- Your full history is saved on your own phone. Weight, height, age, goals, equipment, habits, how you feel, injuries, what
  your watch says and what the coach learned never leave it, unless you let Google back up your phone to your own account. The party sees your reps, that you trained, the name of the session
  and your raid damage. On recovery days it sees the word Recovery, not why.
- Each phone shares a small summary of its reps and stats through the **party relay** in `relay/`, a free Cloudflare Worker
  that the owner of this repository runs. The 10-character party code is the secret that keeps your party private.
- The relay sends alerts as web push: to the iPhone's Home Screen app, and to the browser on Android. Android's reminder comes
  from the app itself, the iPhone's from the relay.
- **GitHub** (this repository) builds the Android app and hosts the iPhone web version for free.

## Install

### Android (8 or newer)
1. Download the app: https://github.com/Shadow-Steel/Duo-Leveling/releases/latest/download/duo-leveling.apk and open it.
   If asked, allow your browser to "install unknown apps".
2. Open Duo Leveling, enter your name, choose **Create party**, and send the party code to your friends.
3. On the Today tab tap **Turn on alerts**. Your browser opens; allow notifications there.

That was the only download: from then on the app updates itself (see below).

### iPhone (iOS 16.4 or newer)
1. Open https://shadow-steel.github.io/Duo-Leveling/ in **Safari**.
2. Tap **Share** (square with an arrow) > **Add to Home Screen**, then open **Duo Leveling from the new icon**.
3. Enter your name, choose **Join with code**, and type your friend's party code.
4. On the Today tab tap **Turn on alerts** and allow notifications.

## Good to know
- Alerts are best effort. If one is late, the app still shows your party's progress whenever you open it.
- A member who leaves, or whose phone is silent for 30 days, frees their place. After 7 silent days they no longer count for
  the party streak.
- **New phone?** Open the old profile under Party and tap **Remove from party**; anyone in the party can. It comes back if
  the old phone uses the app again, so erase the data there too. A new profile starts from zero.
- Deleting the app (or the Home Screen icon) erases that phone's history. Your party keeps your last summary.
- Updating: push a change to `main` and GitHub rebuilds both versions (Actions tab). Both phones pick it up by
  themselves: Android downloads it in the background and offers a restart, the iPhone gets it when the app is reopened.
  Only a change to the native half (a new package, a new Expo version, the settings in `app.json`) needs the APK again;
  the app then shows a download button.

## For developers
Expo SDK 58 / React Native, TypeScript. `npm install`, then `npx expo start`.
`EXPO_PUBLIC_RELAY_URL` and `EXPO_PUBLIC_APP_URL` point the app at another relay or web version.
The relay is one Worker with a Durable Object per party. Cloudflare deploys `relay/` on every push to `main`;
`cd relay && npm install && npm test` runs it locally.
`scripts/make-voice.py` and `scripts/make-lines.py` record the coach's words and sentences for Android.
`.github/workflows/build.yml` builds the APK (expo prebuild + Gradle) and deploys the web build to GitHub Pages.
The same workflow puts each version on Pages as a static [Expo update](https://docs.expo.dev/technical-specs/expo-updates-1/)
(`scripts/make-update.mjs`). `runtimeVersion` in `app.config.js` decides which installs may take it.
`npm test` checks the goals, the weekly plan, recovery, the raid, the coach and what the app makes of a watch.
`.github/workflows/check.yml` tests a pull request on Android emulators. One updates it over the air and plays a day. On the
other `scripts/android/watch-app` stands in for a watch app, writes made-up numbers into Health Connect, and the app reads them.
`src/watch/health.ts` reads Health Connect, `src/watch/shortcut.ts` reads the pasted text and says how the shortcut is made.
Once someone has made that shortcut on an iPhone, its iCloud link goes into `SHORTCUT_URL` there and nobody has to make it again.

The animations are drawn by `src/fx/engine.js`: on a canvas on the web, in a transparent web view on Android.
The 3D figure is `src/guide/mannequin.js`, with three.js (MIT). Run `npm run fx` after editing either. The art is original. Sound words use Dela Gothic One and the interface uses
Chakra Petch, both under the SIL Open Font License.

# Ascend: Daily Quest

A two-player daily challenge: 20+ pushups and 30+ ab reps every day.
Dark "system window" look, levels, E to S ranks, streaks, and a head-to-head with your rival.
No accounts: each phone gets a random id, and a 6-letter party code links you and your friend.
Everything here runs on free plans.

## What it does
- **Daily reminder** at the time each person picks (change it under SYSTEM).
- **Check-ins**: log each set on the QUEST tab. Extra reps are welcome and earn XP. You can undo a mistaken set.
- **Rival alerts**: when you clear the quest, your friend's phone gets "[SYSTEM] Shadow cleared the Daily Quest".
- **Progress**: STATUS tab shows level, rank, streak, best streak, totals, a 14-day chart and head-to-head.
- Works offline; sets logged without signal are sent when you're back online.

## How it's built
One codebase (Expo / React Native) delivered two ways:
- **Android**: an installable app file (APK), built free with Expo.
- **iPhone**: the same app as a web app added to the Home Screen (iOS 16.4 or newer). No App Store, no Apple fee.

A free **Supabase** project stores the party's check-ins and runs a small `notify` function that sends
rival alerts, plus the daily reminder for the iPhone (the Android app schedules its own reminder).

---

## Step 0: get the folder ready (once, on a computer)
1. Install **Node.js LTS** from https://nodejs.org (the big green button, then next, next, finish).
2. Unzip this folder and open a terminal in it:
   - Windows: open the folder, click the address bar, type `cmd`, press Enter.
   - Mac: right-click the folder > Services > New Terminal at Folder.
3. Type `npm install` and press Enter. Wait for it to finish.
4. Type `npm run keys` and press Enter. It prints a **Public Key** and a **Private Key**. Keep this window open;
   you need both below. (Treat the private key like a password.)

## Step 1: Supabase, the shared server (free, about 15 minutes)
1. Sign up at https://supabase.com and create a new project (free plan; pick a region near you).
2. **SQL Editor > New query**: paste everything from `supabase/schema.sql`, press **Run**.
3. **Edge Functions > Deploy a new function > Via Editor**. Name it `notify`, replace the sample code with
   everything from `supabase/functions/notify/index.ts`, press **Deploy**.
4. **Edge Functions > Secrets**: add `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` with the two keys from Step 0.
5. **Project Settings > API**: copy the **Project URL** and the **anon public** key.
6. Back in the SQL Editor: paste `supabase/schedule.sql`, replace `YOUR-PROJECT...` and `YOUR-ANON-PUBLIC-KEY`
   with the values from step 5, press **Run**. This checks for due iPhone reminders every 5 minutes.
7. In the app folder, copy `.env.example` to a new file named `.env` and fill in the three values
   (Project URL, anon key, and the VAPID **public** key).

## Step 2: the iPhone version (free Netlify account, about 5 minutes)
1. In the terminal: `npm run web:build`. This creates a `dist` folder.
2. Go to https://app.netlify.com/drop, sign up for free, and drag the `dist` folder onto the page.
   You get a link like `https://something.netlify.app`.
3. Send that link to your friend. On the iPhone they:
   - open it in **Safari**, tap **Share** (square with an arrow) > **Add to Home Screen**,
   - open **Ascend from the new icon**, enter their name, choose **Join with code**,
   - tap **TURN ON** on the Quest screen and allow notifications.

## Step 3: the Android app (free Expo account, about 20 minutes)
1. Sign up at https://expo.dev.
2. In the terminal: `npx eas-cli@latest login`, then `npx eas-cli@latest init` (answer yes).
3. `npx eas-cli@latest build -p android --profile preview`. When it finishes (10 to 20 minutes) you get a link.
   Open it on your Android phone and install the app (allow "install unknown apps" if asked).
4. Open Ascend, enter your name, choose **Create group**, and send the code to your friend.

The Android reminder works straight away. For **rival alerts on Android**, Google requires a free
Firebase project linked to the app; follow https://docs.expo.dev/push-notifications/fcm-credentials/
then rebuild (step 3). Shortcut if that's too fiddly: open the Netlify link in Chrome on Android
and use the web version there too; it supports alerts without Firebase.

## Trying it quickly without any accounts
`npx expo start`, then scan the QR code with the **Expo Go** app. It runs solo on that phone.

## Notes
- Deleting the app (or the Home Screen icon) removes that phone's identity; the party's history stays on the server.
- Party data is protected only by the app key and party code: fine for friends, don't store anything private.
- Updating later: Android needs a new build (Step 3.3); iPhone gets updates when you re-drop `dist` on Netlify.

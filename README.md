# Ascend: Daily Quest

A two-player daily challenge app for Android and iPhone: 20+ pushups and 30+ ab reps every day.
Dark "system window" look, levels, E to S ranks, streaks, and a head-to-head with your rival.
No accounts: each phone gets a random id, and a 6-letter party code links you and your friend.

## What it does
- **Daily reminder** at the time you pick (set on first launch, change under SYSTEM).
- **Check-ins**: log each set on the QUEST tab. Log as many sets and reps as you like; extra reps earn XP.
- **Rival alerts**: when you clear the quest, your friend's phone gets an alert ("[SYSTEM] Shadow cleared the Daily Quest").
- **Progress**: STATUS tab shows level, rank, streak, best streak, totals, a 14-day chart and head-to-head.
- Works offline. Sets you log without signal are sent when you're back online.

## How it's built
- **Expo / React Native** (one codebase for Android and iOS).
- **Supabase free tier** stores the party's check-ins so both phones see each other's progress.
- **Expo push service** (free) carries the "rival cleared" alerts. Reminders are scheduled on the phone itself.

---

## Try it on your phone (about 15 minutes)
You need a computer and your phone on the same Wi-Fi.

1. Install **Node.js LTS** from https://nodejs.org (click the big green button, then next, next, finish).
2. On your phone, install **Expo Go** from the Play Store or App Store.
3. Unzip this folder. Open a terminal in it:
   - Windows: open the folder, click the address bar, type `cmd`, press Enter.
   - Mac: right-click the folder > Services > New Terminal at Folder.
4. Type `npm install` and press Enter. Wait until it finishes.
5. Type `npx expo start` and press Enter. A QR code appears.
6. Android: open Expo Go and scan the QR code. iPhone: scan it with the Camera app.

Without step "Connect the two phones" below the app runs solo (reminders, check-ins, levels all work).

## Connect the two phones (free Supabase account, about 10 minutes)
1. Sign up at https://supabase.com and create a new project (free plan, any region; Europe or Africa is fine).
2. In the project, open **SQL Editor > New query**, paste everything from `supabase/schema.sql`, press **Run**.
3. Open **Project Settings > API**. Copy the **Project URL** and the **anon public** key.
4. In this folder, copy `.env.example` to a new file named `.env` and paste the two values in.
5. Stop the app (Ctrl+C in the terminal) and run `npx expo start` again.
6. Phone 1 chooses **Create group** and gets a code. Phone 2 chooses **Join with code** and types it.

## Rival alerts and a real installable app (free Expo account)
Expo Go is for trying things out; alerts sent from one phone to the other need the installed app.
1. Sign up at https://expo.dev. In the terminal run `npx eas-cli@latest login`, then `npx eas-cli@latest init`.
2. **Android**: run `npx eas-cli@latest build -p android --profile preview`. When it finishes you get a link;
   open it on each Android phone to install the app. For alerts, Android also needs a free Firebase project
   (Expo's guide: https://docs.expo.dev/push-notifications/fcm-credentials/).
3. **iPhone**: installing your own app needs an Apple Developer account (USD 99/year). Without it,
   the iPhone user can keep using Expo Go: everything works except the instant alert. They still see
   the rival's progress whenever they open the app.

## Notes
- Deleting the app erases that phone's identity and history from the phone (it stays in the party's data).
- The party data is protected only by the app key and the party code. Fine for friends; don't store anything private.

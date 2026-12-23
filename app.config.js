const { createHash } = require('crypto');
const { readFileSync } = require('fs');
const { join } = require('path');

// The Android app updates itself from here (see scripts/make-update.mjs and src/updates.ts).
const UPDATES_URL = process.env.UPDATES_URL || 'https://shadow-steel.github.io/Duo-Leveling/updates';

// Names the native half of the app. An installed APK only takes updates with the same name, so this has to
// change whenever native code can: with the packages, the native settings, or our patch to a package.
const hash = createHash('sha256');
for (const file of ['package-lock.json', 'app.json', 'scripts/postinstall.mjs'])
  hash.update(readFileSync(join(__dirname, file)));
const runtimeVersion = hash.digest('hex').slice(0, 12);

// Also adds the web address prefix when building the web version for GitHub Pages
// (served from https://<user>.github.io/<repo>/). Everything else lives in app.json.
module.exports = ({ config }) => ({
  ...config,
  runtimeVersion,
  updates: { ...config.updates, url: `${UPDATES_URL}/${runtimeVersion}/manifest.json` },
  experiments: {
    ...(config.experiments || {}),
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
  },
});

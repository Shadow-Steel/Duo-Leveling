// expo-updates refuses an update whose HTTP response has no "expo-protocol-version" header.
// GitHub Pages cannot send custom headers, so treat a missing header as version 0.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const file = 'node_modules/expo-updates/android/src/main/java/expo/modules/updates/manifest/UpdateFactory.kt';
const strict = /null -> \{\s*throw Exception\("Legacy manifests are no longer supported"\)\s*\}\s*0, 1 -> \{/;

if (existsSync(file)) {
  const source = readFileSync(file, 'utf8');
  if (strict.test(source)) writeFileSync(file, source.replace(strict, 'null, 0, 1 -> {'));
  else if (!source.includes('null, 0, 1 -> {'))
    throw new Error('expo-updates changed: check how it handles a missing expo-protocol-version header.');
}

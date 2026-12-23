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

// Android draws the animations in a web view, which needs the engine as text (Hermes bundles have no source).
const engine = readFileSync('src/fx/engine.js', 'utf8').replace(/^export /gm, '');
const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;overflow:hidden;background:transparent}canvas{display:block;width:100vw;height:100vh}</style>
</head><body><canvas id="c"></canvas><script>${engine}
window.fx = createFx(document.getElementById('c'), { calm: matchMedia('(prefers-reduced-motion: reduce)').matches });
window.ReactNativeWebView.postMessage('ready');</script></body></html>`;
writeFileSync('src/fx/source.generated.ts', `export const FX_HTML = ${JSON.stringify(html)};\n`);

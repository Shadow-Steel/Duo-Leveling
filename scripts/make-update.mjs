// Turns `expo export --platform android` output into a static update the installed Android app can download.
// Usage: node scripts/make-update.mjs <export folder> <updates folder>
// Format: https://docs.expo.dev/technical-specs/expo-updates-1/
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [from, to] = process.argv.slice(2);
const TYPES = { ttf: 'font/ttf', otf: 'font/otf', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', json: 'application/json' };

const config = JSON.parse(execFileSync('npx', ['expo', 'config', '--json', '--type', 'public'], { encoding: 'utf8' }));
const { bundle, assets } = JSON.parse(readFileSync(join(from, 'metadata.json'), 'utf8')).fileMetadata.android;
const out = join(to, config.runtimeVersion);
mkdirSync(join(out, 'files'), { recursive: true });

const digest = (algorithm, data, encoding) => createHash(algorithm).update(data).digest(encoding);

function publish(path, ext, contentType) {
  const data = readFileSync(join(from, path));
  const key = digest('md5', data, 'hex');
  copyFileSync(join(from, path), join(out, 'files', `${key}.${ext}`));
  return {
    key,
    hash: digest('sha256', data, 'base64url'),
    contentType,
    fileExtension: `.${ext}`,
    url: `files/${key}.${ext}`,
  };
}

const launchAsset = publish(bundle, 'bundle', 'application/javascript');
const files = assets.map((a) => publish(a.path, a.ext, TYPES[a.ext] ?? 'application/octet-stream'));
const createdAt = new Date().toISOString();
const id = digest('sha256', createdAt + launchAsset.hash, 'hex').replace(
  /^(.{8})(.{4}).(.{3}).(.{3})(.{12}).*$/,
  '$1-$2-4$3-8$4-$5',
);

const manifest = {
  id,
  createdAt,
  runtimeVersion: config.runtimeVersion,
  launchAsset,
  assets: files,
  metadata: {},
  extra: { expoClient: config },
};
writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest));
console.log(`Update ${id} for runtime ${config.runtimeVersion}: ${files.length + 1} files`);

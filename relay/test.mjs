// Runs the relay in Cloudflare's own local runtime. `npm install && npm test` in this folder.
import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, hkdfSync, randomBytes, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { build } from 'esbuild';
import { Miniflare, Response as MfResponse } from 'miniflare';

const sent = []; // everything the relay posts to the outside
let pushStatus = 201;
const bundle = await build({ entryPoints: ['worker.js'], bundle: true, format: 'esm', write: false, external: ['cloudflare:workers'] });
const mf = new Miniflare({
  modules: true,
  script: bundle.outputFiles[0].text,
  compatibilityDate: '2026-01-01',
  durableObjects: { PARTY: { className: 'Party', useSQLite: true }, KEYS: { className: 'Keys', useSQLite: true } },
  async outboundService(req) {
    sent.push({ url: req.url, headers: req.headers, body: Buffer.from(await req.arrayBuffer()) });
    return new MfResponse('', { status: pushStatus });
  },
});
const post = async (path, body) => {
  const res = await mf.dispatchFetch(`http://relay${path}`, { method: 'POST', body: JSON.stringify(body) });
  return { status: res.status, ...(await res.json()) };
};
const person = (name) => {
  return { id: randomUUID(), name };
};
const phone = () => {
  const ecdh = createECDH('prime256v1');
  const auth = randomBytes(16);
  const p256dh = ecdh.generateKeys().toString('base64url');
  const sub = { endpoint: `https://web.push.apple.com/${randomUUID()}`, keys: { p256dh, auth: auth.toString('base64url') } };
  const open = (body) => {
    const [salt, theirs, sealed] = [body.subarray(0, 16), body.subarray(21, 86), body.subarray(86)];
    const info = Buffer.concat([Buffer.from('WebPush: info\0'), ecdh.getPublicKey(), theirs]);
    const secret = Buffer.from(hkdfSync('sha256', ecdh.computeSecret(theirs), auth, info, 32));
    const key = Buffer.from(hkdfSync('sha256', secret, salt, 'Content-Encoding: aes128gcm\0', 16));
    const nonce = Buffer.from(hkdfSync('sha256', secret, salt, 'Content-Encoding: nonce\0', 12));
    const d = createDecipheriv('aes-128-gcm', key, nonce).setAuthTag(sealed.subarray(-16));
    const plain = Buffer.concat([d.update(sealed.subarray(0, -16)), d.final()]);
    return JSON.parse(plain.subarray(0, -1).toString());
  };
  return { sub, open };
};

test('ten members see each other, the eleventh is refused, and a place frees up', async () => {
  const party = Array.from({ length: 11 }, (_, i) => person(`P${i}`));
  for (const p of party.slice(0, 10)) assert.equal((await post('/p/ABCDEFGHJK/sync', { id: p.id, state: p, rev: 0 })).status, 200);
  const full = await post('/p/ABCDEFGHJK/sync', { id: party[10].id, state: party[10], rev: 0 });
  assert.deepEqual([full.status, full.error], [409, 'full']);
  const view = await post('/p/ABCDEFGHJK/sync', { id: party[0].id, rev: 0 });
  assert.equal(view.members.length, 9);
  assert.equal((await post('/p/ABCDEFGHJK/sync', { id: party[0].id, rev: view.rev })).members.length, 0);
  await post('/p/ABCDEFGHJK/leave', { id: party[1].id });
  assert.deepEqual((await post('/p/ABCDEFGHJK/sync', { id: party[0].id, rev: view.rev })).gone, [party[1].id]);
  assert.equal((await post('/p/ABCDEFGHJK/sync', { id: party[10].id, state: party[10], rev: 0 })).status, 200);
  assert.equal((await post('/p/ZZZZZZZZZZ/sync', { id: party[0].id, rev: 0 })).members.length, 0);
});

test('alerts reach phones by web push, once', async () => {
  const [me, android, iphone, silent] = ['Me', 'Android', 'iPhone', 'Silent'].map(person);
  const { sub, open } = phone();
  const chrome = phone();
  chrome.sub.endpoint = `https://fcm.googleapis.com/fcm/send/${randomUUID()}`;
  for (const p of [me, android, silent]) await post('/p/TESTPARTY2/sync', { id: p.id, state: p, rev: 0, push: null });
  const push = { sub, tz: 'Africa/Johannesburg', hour: 18, minute: 0 };
  await post('/p/TESTPARTY2/sync', { id: iphone.id, state: iphone, rev: 0, push });
  // The Android app publishes; its browser turns the alerts on, and later syncs of the app leave them on.
  await post('/p/TESTPARTY2/sync', { id: android.id, rev: 0, push: { sub: chrome.sub, tz: 'Africa/Johannesburg' } });
  assert.equal((await post('/p/TESTPARTY2/sync', { id: android.id, state: android, rev: 0 })).alerts, true);
  assert.equal((await post('/p/TESTPARTY2/sync', { id: silent.id, rev: 0 })).alerts, false);
  sent.length = 0;
  const news = { id: me.id, key: 'clear-2026-12-25', title: 'Me cleared', body: '20 pushups' };
  assert.equal((await post('/p/TESTPARTY2/alert', news)).failed, 0);
  assert.equal(sent.length, 2);
  const apple = sent.find((s) => s.url === sub.endpoint);
  const google = sent.find((s) => s.url === chrome.sub.endpoint);
  assert.deepEqual(open(apple.body), { title: 'Me cleared', body: '20 pushups', tag: 'clear-2026-12-25', app: false });
  assert.equal(chrome.open(google.body).app, true);
  const { key } = await (await mf.dispatchFetch('http://relay/key')).json();
  const [, jwt, k] = apple.headers.get('authorization').match(/^vapid t=([^,]+), k=(.+)$/);
  assert.equal(k, key);
  const [head, claims, sig] = jwt.split('.');
  const raw = Buffer.from(key, 'base64url');
  const pub = await crypto.subtle.importKey('raw', raw, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  const signed = Buffer.from(`${head}.${claims}`);
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, Buffer.from(sig, 'base64url'), signed));
  assert.equal(JSON.parse(Buffer.from(claims, 'base64url')).aud, 'https://web.push.apple.com');
  await post('/p/TESTPARTY2/alert', news);
  assert.equal(sent.length, 2, 'not told twice');
  pushStatus = 500;
  assert.equal((await post('/p/TESTPARTY2/alert', { ...news, key: 'next' })).failed, 2);
  pushStatus = 201;
  sent.length = 0;
  assert.equal((await post('/p/TESTPARTY2/alert', { ...news, key: 'next' })).failed, 0);
  assert.equal(sent.length, 2, 'a failed alert is sent again');
  assert.equal((await post('/p/TESTPARTY2/test', { id: android.id })).ok, true);
  assert.equal((await post('/p/TESTPARTY2/test', { id: silent.id })).ok, false);
  pushStatus = 410; // the phones unsubscribed
  await post('/p/TESTPARTY2/alert', { ...news, key: 'third' });
  pushStatus = 201;
  sent.length = 0;
  await post('/p/TESTPARTY2/alert', { ...news, key: 'fourth' });
  assert.equal(sent.length, 0);
  assert.equal((await post('/p/TESTPARTY2/sync', { id: android.id, rev: 0 })).alerts, false);
});

test('a member can remove an old profile, which returns when its phone is used again', async () => {
  const P = '/p/REMOVEME22';
  const [me, friend, old, stranger] = ['Me', 'Friend', 'Friend', 'X'].map(person);
  const { sub } = phone();
  const push = { sub, tz: 'UTC', hour: 18, minute: 0 };
  for (const p of [me, friend]) await post(`${P}/sync`, { id: p.id, state: p, rev: 0 });
  await post(`${P}/sync`, { id: old.id, state: old, rev: 0, push });
  const { rev } = await post(`${P}/sync`, { id: friend.id, rev: 0 });

  assert.equal((await post(`${P}/remove`, { id: stranger.id, member: old.id })).status, 403);
  assert.equal((await post(`${P}/remove`, { id: me.id })).status, 200, 'nobody to remove');
  assert.equal((await post(`${P}/remove`, { id: me.id, member: old.id })).status, 200);
  assert.deepEqual((await post(`${P}/sync`, { id: friend.id, rev })).gone, [old.id], 'the others hear of it');
  assert.deepEqual((await post(`${P}/sync`, { id: me.id, rev: 0 })).members, [friend]);
  assert.equal((await post(`${P}/remove`, { id: old.id, member: me.id })).status, 403, 'a removed profile has no say');
  sent.length = 0;
  const news = { id: me.id, key: 'k', title: 't', body: 'b' };
  await post(`${P}/alert`, news);
  assert.equal(sent.length, 0);

  await post(`${P}/sync`, { id: old.id, rev });
  assert.equal((await post(`${P}/sync`, { id: me.id, rev: 0 })).members.length, 1, 'only looking does not bring it back');
  await post(`${P}/sync`, { id: old.id, state: old, rev });
  assert.equal((await post(`${P}/sync`, { id: me.id, rev: 0 })).members.length, 2);
  await post(`${P}/alert`, { ...news, key: 'k2' });
  assert.deepEqual(sent.map((s) => s.url), [sub.endpoint], 'with its alerts still on');
});

test('outsiders and bad requests are refused', async () => {
  const p = person('X');
  assert.equal((await post('/p/TESTPARTY2/alert', { id: p.id, key: 'k', title: 't', body: 'b' })).status, 403);
  assert.equal((await post('/p/short/sync', { id: p.id })).status, 404);
  assert.equal((await post('/p/TESTPARTY3/sync', { id: 'x' })).status, 400);
  const evil = { sub: { endpoint: 'https://evil.example/x', keys: { p256dh: 'a', auth: 'b' } }, tz: 'UTC', hour: 1, minute: 0 };
  await post('/p/TESTPARTY3/sync', { id: p.id, state: p, rev: 0, push: evil });
  const q = person('Y');
  await post('/p/TESTPARTY3/sync', { id: q.id, state: q, rev: 0 });
  sent.length = 0;
  await post('/p/TESTPARTY3/alert', { id: q.id, key: 'k', title: 't', body: 'b' });
  assert.ok(sent.every((s) => !s.url.includes('evil')));
});

test('a reminder rings at the chosen minute, unless the quest is done', async () => {
  const { sub, open } = phone();
  const done = phone();
  const at = new Date(Date.now() + 60000);
  const [hour, minute] = [at.getUTCHours(), at.getUTCMinutes()];
  const [a, b] = [person('A'), person('B')];
  await post('/p/REMINDME22/sync', { id: a.id, state: a, rev: 0, push: { sub, tz: 'UTC', hour, minute } });
  const today = at.toISOString().slice(0, 10);
  await post('/p/REMINDME22/sync', { id: b.id, state: b, rev: 0, push: { sub: done.sub, tz: 'UTC', hour, minute, done: today } });
  sent.length = 0;
  await new Promise((r) => setTimeout(r, at.setUTCSeconds(0, 0) - Date.now() + 2500));
  assert.deepEqual(sent.map((s) => s.url), [sub.endpoint]);
  assert.equal(open(sent[0].body).tag, 'reminder');
});

test.after(() => mf.dispose());

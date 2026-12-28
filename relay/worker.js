// The party relay: a small free Cloudflare Worker that keeps the latest snapshot of every party member,
// passes on alerts as web push, and reminds iPhones, whose web apps can't set alarms.
//
// The party code is the secret. Whoever knows it can read and write that party, and nothing else.
//   GET  /key              public key for web push
//   POST /p/<CODE>/sync    { id, state?, rev, push? }  -> { rev, members, gone, alerts }
//   POST /p/<CODE>/alert   { id, key, title, body }  -> { failed: how many phones to try again }
//   POST /p/<CODE>/test    { id }  -> { ok }, after one alert to that player's own phone
//   POST /p/<CODE>/leave   { id }
//   POST /p/<CODE>/remove  { id, member }, for a profile left behind on an old phone
import { DurableObject } from 'cloudflare:workers';
import { makeKeys, sendPush } from './push.js';

const MAX_MEMBERS = 10;
const MAX_BODY = 16000;
const DAY = 86400000;
const SILENT_DAYS = 30; // a member not heard from for this long gives up their place
const FORGET_DAYS = 120;
const REQUESTS_A_MINUTE = 240;
const PUSH_HOSTS = [
  /\.push\.apple\.com$/,
  /^fcm\.googleapis\.com$/,
  /\.push\.services\.mozilla\.com$/,
  /\.notify\.windows\.com$/,
];
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

const json = (body, status = 200) => Response.json(body, { status, headers: { ...CORS, 'Cache-Control': 'no-store' } });
const refuse = (status, error) => json({ error }, status);

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const { pathname } = new URL(request.url);
    if (pathname === '/') return new Response('Duo Leveling relay is running.', { headers: CORS });
    if (pathname === '/key') return json({ key: (await env.KEYS.getByName('keys').get()).publicKey });
    const match = pathname.match(/^\/p\/([A-Z0-9]{8,24})\/(sync|alert|test|leave|remove)$/);
    if (!match || request.method !== 'POST') return refuse(404, 'Not found');
    const raw = await request.text();
    if (raw.length > MAX_BODY) return refuse(413, 'Too large');
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return refuse(400, 'Not JSON');
    }
    if (typeof body?.id !== 'string' || !/^[0-9a-f-]{36}$/.test(body.id)) return refuse(400, 'Bad id');
    const { status = 200, ...result } = await env.PARTY.getByName(match[1])[match[2]](body);
    return json(result, status);
  },
};

/** Holds the one key pair that signs web pushes, made on first use. */
export class Keys extends DurableObject {
  async get() {
    let keys = await this.ctx.storage.get('keys');
    if (!keys) {
      keys = await makeKeys();
      await this.ctx.storage.put('keys', keys);
    }
    return keys;
  }
}

const isText = (s, max) => typeof s === 'string' && s.length > 0 && s.length <= max;

function cleanPush(p) {
  const { sub, tz, hour, minute, done } = p ?? {};
  try {
    const url = new URL(sub.endpoint);
    if (url.protocol !== 'https:' || !PUSH_HOSTS.some((h) => h.test(url.hostname))) return null;
    if (!isText(sub.keys.p256dh, 200) || !isText(sub.keys.auth, 100)) return null;
    new Intl.DateTimeFormat('en', { timeZone: tz });
    if (hour !== undefined && !(hour >= 0 && hour < 24 && minute >= 0 && minute < 60)) return null;
  } catch {
    return null;
  }
  const keys = { p256dh: sub.keys.p256dh, auth: sub.keys.auth };
  return { sub: { endpoint: sub.endpoint, keys }, tz, hour, minute, done: isText(done, 10) ? done : '' };
}

/** The clock on the wall in a time zone, as if it were UTC. */
function wall(ms, tz) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(ms);
  const n = (type) => Number(parts.find((p) => p.type === type).value);
  return Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second'));
}

/** The next time it is hour:minute there, after `now`. */
function nextReminder(now, { tz, hour, minute }) {
  const midnight = Math.floor(wall(now, tz) / DAY) * DAY;
  for (let i = 0; ; i++) {
    const local = midnight + i * DAY + (hour * 60 + minute) * 60000;
    let at = local - (wall(now, tz) - Math.floor(now / 1000) * 1000);
    at += local - wall(at, tz); // the offset can differ on that day (daylight saving)
    if (at > now) return at;
  }
}

export class Party extends DurableObject {
  requests = 0;
  minute = 0;

  async members() {
    return new Map([...(await this.ctx.storage.list({ prefix: 'm:' }))].map(([k, v]) => [k.slice(2), v]));
  }

  busy() {
    const minute = Math.floor(Date.now() / 60000);
    if (minute !== this.minute) this.requests = 0;
    this.minute = minute;
    return ++this.requests > REQUESTS_A_MINUTE;
  }

  async sync({ id, state, rev, push }) {
    if (this.busy()) return { status: 429, error: 'Too many requests, try again in a minute' };
    const now = Date.now();
    const members = await this.members();
    for (const [other, m] of members)
      if (now - m.seen > FORGET_DAYS * DAY) {
        members.delete(other);
        await this.ctx.storage.delete(`m:${other}`);
      }
    const others = [...members].filter(([k, m]) => k !== id && !m.gone && m.state && now - m.seen < SILENT_DAYS * DAY);
    const known = members.get(id);
    const inside = known && !known.gone && now - known.seen < SILENT_DAYS * DAY;
    if (state && !inside && others.length >= MAX_MEMBERS) return { status: 409, error: 'full' };

    let top = (await this.ctx.storage.get('rev')) ?? 0;
    if (state || known || push) {
      const next = { rev: 0, ...known, seen: now };
      if (state && state.id === id) {
        next.state = state;
        next.gone = false;
        next.rev = ++top;
        await this.ctx.storage.put('rev', top);
      }
      const back = known?.gone && !next.gone; // its reminder was off, and may be overdue
      if (push !== undefined) next.push = push && cleanPush(push);
      if (push !== undefined || back)
        next.remindAt = next.push?.hour !== undefined ? nextReminder(now, next.push) : undefined;
      members.set(id, next);
      await this.ctx.storage.put(`m:${id}`, next);
      if (push !== undefined || back) await this.plan(members);
    }
    const changed = [...members].filter(([k, m]) => k !== id && m.rev > (Number(rev) || 0));
    return {
      rev: top,
      members: changed.filter(([, m]) => !m.gone && m.state).map(([, m]) => m.state),
      gone: changed.filter(([, m]) => m.gone).map(([k]) => k),
      alerts: !!members.get(id)?.push,
    };
  }

  async leave({ id }) {
    const m = await this.ctx.storage.get(`m:${id}`);
    if (!m) return {};
    const rev = ((await this.ctx.storage.get('rev')) ?? 0) + 1;
    await this.ctx.storage.put({ rev, [`m:${id}`]: { rev, seen: m.seen, gone: true } });
    return {};
  }

  /**
   * Takes another member out. Their snapshot and alerts are kept out of sight, so that someone who was removed
   * by mistake is back, as before, the next time their own phone shares something.
   */
  async remove({ id, member }) {
    if (this.busy()) return { status: 429, error: 'Too many requests, try again in a minute' };
    const members = await this.members();
    const me = members.get(id);
    if (!me?.state || me.gone) return { status: 403, error: 'Not a member' };
    const m = members.get(member);
    if (!m || m.gone || member === id) return {};
    const rev = ((await this.ctx.storage.get('rev')) ?? 0) + 1;
    await this.ctx.storage.put({ rev, [`m:${member}`]: { ...m, rev, gone: true } });
    return {};
  }

  /** Tells everyone else once. `key` names the news, so a repeated request reaches only those who missed it. */
  async alert({ id, key, title, body }) {
    if (this.busy()) return { status: 429, error: 'Too many requests, try again in a minute' };
    if (!isText(key, 60) || !isText(title, 200) || !isText(body, 500)) return { status: 400, error: 'Bad alert' };
    const members = await this.members();
    if (!members.get(id)?.state || members.get(id).gone) return { status: 403, error: 'Not a member' };
    const slot = `a:${id}`;
    const last = await this.ctx.storage.get(slot);
    const told = new Set(last?.key === key ? last.told : []);
    let failed = 0;
    await Promise.all(
      [...members].map(async ([other, m]) => {
        if (other === id || m.gone || !m.state || told.has(other)) return;
        if (!m.push) return; // turned on later, it hears the next news
        if (await this.push(other, m, { title, body, tag: key })) told.add(other);
        else failed++;
      }),
    );
    await this.ctx.storage.put(slot, { key, told: [...told] });
    return { failed };
  }

  /** Lets a player check their own alerts. */
  async test({ id }) {
    if (this.busy()) return { status: 429, error: 'Too many requests, try again in a minute' };
    const m = await this.ctx.storage.get(`m:${id}`);
    const news = { title: '[SYSTEM] Alerts are on', body: 'You will hear when someone clears the quest.', tag: 'test' };
    return { ok: !!m?.push && (await this.push(id, m, news)) };
  }

  async push(id, m, message) {
    try {
      const keys = await this.env.KEYS.getByName('keys').get();
      const status = await sendPush(m.push.sub, { ...message, app: m.push.hour === undefined }, keys, 'https://shadow-steel.github.io/Duo-Leveling/');
      if (status === 404 || status === 410) {
        // Read again: a sync may have saved newer data meanwhile.
        const now = (await this.ctx.storage.get(`m:${id}`)) ?? m;
        if (now.push?.sub.endpoint === m.push.sub.endpoint)
          await this.ctx.storage.put(`m:${id}`, { ...now, push: null, remindAt: undefined });
        return true;
      }
      return status < 300;
    } catch {
      return false;
    }
  }

  /** One alarm serves the whole party: it rings at the earliest reminder. */
  async plan(members) {
    const next = Math.min(...[...members.values()].map((m) => (!m.gone && m.remindAt) || Infinity));
    if (next === Infinity) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(next);
  }

  async alarm() {
    const now = Date.now();
    for (const [id, m] of await this.members()) {
      if (m.gone || !m.push || !m.remindAt || m.remindAt > now) continue;
      const today = new Date(wall(now, m.push.tz)).toISOString().slice(0, 10);
      await this.ctx.storage.put(`m:${id}`, { ...m, remindAt: nextReminder(now, m.push) });
      if (m.push.done < today)
        await this.push(id, m, {
          title: '[SYSTEM] Daily Quest has arrived',
          body: 'Your quest is waiting. Clear it to keep your streak.',
          tag: 'reminder',
        });
    }
    await this.plan(await this.members());
  }
}

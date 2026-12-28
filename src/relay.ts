// The party relay (see relay/worker.js) keeps everyone's latest snapshot and passes on alerts.
// Alerts reach phones as web push: the iPhone's Home Screen app, or the browser of an Android phone.
import { RELAY_URL } from './config';
import { PlayerState } from './types';

/** Someone training alone still needs a place on the relay when it sends their reminders. */
export const soloCode = (playerId: string) => `SOLO${playerId.replace(/-/g, '').slice(0, 16).toUpperCase()}`;

export const FULL = 'This party is full. A party has room for 10 members.';

async function request(url: string, init: RequestInit = {}): Promise<Response> {
  if (!/^https?:/.test(url)) throw new Error('The party relay is not switched on yet');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (res.status === 409) throw new Error(FULL);
    if (res.status === 429) throw new Error('Too many requests, try again in a minute');
    if (!res.ok) throw new Error(`Relay said ${res.status}`);
    return res;
  } finally {
    clearTimeout(timer);
  }
}

// Sent as plain text, so browsers don't ask for permission with an extra request first.
const post = async (code: string, action: string, body: object) =>
  (await request(`${RELAY_URL}/p/${code}/${action}`, { method: 'POST', body: JSON.stringify(body) })).json();

/** How the relay reaches a phone. With an hour it also sends the daily reminder; the Android app has its own. */
export interface PushSetup {
  sub: { endpoint?: string; keys?: Record<string, string> };
  tz: string;
  hour?: number;
  minute?: number;
  done?: string; // the last day that needs no reminder
}

export interface SyncRequest {
  id: string;
  rev: number;
  state?: PlayerState;
  push?: PushSetup | null;
}

export interface SyncReply {
  rev: number;
  members: PlayerState[]; // the others who changed since `rev`
  gone: string[];
  alerts: boolean; // the relay can reach this player's phone
}

export const syncParty = (code: string, body: SyncRequest): Promise<SyncReply> => post(code, 'sync', body);

export const leaveParty = (code: string, id: string) => post(code, 'leave', { id });

/** Takes another member's profile out of the party. It comes back when the phone it lives on is used again. */
export const removeMember = (code: string, id: string, member: string) => post(code, 'remove', { id, member });

/** Tells the party once per `key`. Returns false if someone's push service failed, so it's worth asking again. */
export async function alertParty(code: string, id: string, key: string, title: string, body: string) {
  return !(await post(code, 'alert', { id, key, title, body })).failed;
}

/** Sends one alert to this player's own phone. Returns false if the phone can't be reached. */
export const testAlert = async (code: string, id: string): Promise<boolean> => (await post(code, 'test', { id })).ok;

export async function pushKey(): Promise<string> {
  return (await (await request(`${RELAY_URL}/key`)).json()).key;
}

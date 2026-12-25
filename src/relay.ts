// The party relay (see relay/worker.js) keeps everyone's latest snapshot and passes on alerts.
// Android members get alerts in the ntfy app, on a topic made unguessable by the party code:
//   duolvl-<CODE>-<player8>
import { NTFY_HOST, NTFY_URL, RELAY_URL } from './config';
import { localReminders } from './notifications';
import { PlayerState } from './types';

export const personalTopic = (code: string, playerId: string) =>
  `duolvl-${code}-${playerId.replace(/-/g, '').slice(0, 8)}`;

/** Link that opens the ntfy app and subscribes to a topic. */
export const ntfyAppLink = (topic: string) => `ntfy://${NTFY_HOST}/${topic}?display=Duo%20Leveling`;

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

/** Where and when the relay sends this phone's reminder and alerts. Only the web version needs it. */
export interface PushSetup {
  sub: { endpoint?: string; keys?: Record<string, string> };
  tz: string;
  hour: number;
  minute: number;
  done: string; // the last day that needs no reminder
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
}

export const syncParty = (code: string, body: SyncRequest): Promise<SyncReply> => post(code, 'sync', body);

export const leaveParty = (code: string, id: string) => post(code, 'leave', { id });

/** Tells the party once per `key`. Returns the ntfy topics the relay couldn't reach. */
export async function alertParty(code: string, id: string, key: string, title: string, body: string) {
  return ((await post(code, 'alert', { id, key, title, body, direct: localReminders })).failed ?? []) as string[];
}

export async function pushKey(): Promise<string> {
  return (await (await request(`${RELAY_URL}/key`)).json()).key;
}

/** Straight to one member's ntfy topic. Works from the Android app only: ntfy.sh refuses other websites. */
export async function sendAlert(topic: string, title: string, body: string) {
  await request(`${NTFY_URL}/${topic}?title=${encodeURIComponent(title)}&tags=crossed_swords`, { method: 'POST', body });
}

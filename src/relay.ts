// Sync and alerts through ntfy.sh, a free public relay that needs no account.
// Topics (the party code makes them unguessable):
//   duolvl-<CODE>-data           every phone posts its PlayerState snapshot here
//   duolvl-<CODE>-<player8>      one per player: their reminders and rival alerts (subscribe in the ntfy app)
// ntfy keeps messages for about 12 hours, so each phone keeps the last snapshot it saw
// and re-posts its own snapshot regularly.
import { NTFY_HOST, NTFY_URL } from './config';
import { PlayerState } from './types';

export const dataTopic = (code: string) => `duolvl-${code}-data`;
export const personalTopic = (code: string, playerId: string) =>
  `duolvl-${code}-${playerId.replace(/-/g, '').slice(0, 8)}`;

/** Link that opens the ntfy app and subscribes to a topic. */
export const ntfyAppLink = (topic: string) => `ntfy://${NTFY_HOST}/${topic}?display=Duo%20Leveling`;
/** Same topic in ntfy's web app (iPhone Home Screen option). */
export const ntfyWebLink = (topic: string) => `${NTFY_URL}/${topic}`;

async function request(url: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok)
      throw new Error(res.status === 429 ? 'Too many requests, try again in a minute' : `Relay said ${res.status}`);
    return res;
  } finally {
    clearTimeout(timer);
  }
}

// Options go in the query string so browsers send a "simple" request (no CORS preflight).
const qs = (o: Record<string, string | undefined>) =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}=${encodeURIComponent(v as string)}`)
    .join('&');

export async function publishState(code: string, state: PlayerState) {
  await request(`${NTFY_URL}/${dataTopic(code)}?${qs({ title: 'duolvl-state' })}`, {
    method: 'POST',
    body: JSON.stringify(state),
  });
}

/** Latest snapshot per player from the last 12 hours. */
export async function fetchStates(code: string): Promise<PlayerState[]> {
  const res = await request(`${NTFY_URL}/${dataTopic(code)}/json?poll=1&since=12h`);
  const text = await res.text();
  const latest = new Map<string, PlayerState>();
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try {
      const msg = JSON.parse(line);
      if (msg.event !== 'message' || typeof msg.message !== 'string') continue;
      const st = JSON.parse(msg.message) as PlayerState;
      if (st?.v !== 1 || !st.id || !st.days) continue;
      const prev = latest.get(st.id);
      if (!prev || prev.at < st.at) latest.set(st.id, st);
    } catch {
      // Ignore anything that isn't one of our snapshots.
    }
  }
  return [...latest.values()];
}

export async function sendAlert(topic: string, title: string, message: string) {
  await request(`${NTFY_URL}/${topic}?${qs({ title, tags: 'crossed_swords' })}`, { method: 'POST', body: message });
}

/** Schedule (or replace) a reminder. `seq` identifies it so re-sending never duplicates. */
export async function scheduleReminder(topic: string, seq: string, at: Date, title: string, message: string) {
  await request(
    `${NTFY_URL}/${topic}/${seq}?${qs({ at: String(Math.floor(at.getTime() / 1000)), title, tags: 'alarm_clock' })}`,
    { method: 'POST', body: message },
  );
}

export async function cancelReminder(topic: string, seq: string) {
  await request(`${NTFY_URL}/${topic}/${seq}/delete`);
}

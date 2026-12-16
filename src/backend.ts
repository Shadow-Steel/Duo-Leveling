// Tiny Supabase client using plain fetch (no extra SDK to keep the app small and stable).
// There is no login: each phone has a random player id, and a 6-letter group code links friends.
import { SUPABASE_ANON_KEY, SUPABASE_URL, syncEnabled } from './config';
import { LogEntry, Player, Profile } from './types';

const headers = (extra: Record<string, string> = {}) => ({
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  'Content-Type': 'application/json',
  ...extra,
});

async function call(path: string, init: RequestInit = {}): Promise<any> {
  if (!syncEnabled()) throw new Error('Sync is not set up');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, signal: controller.signal });
    if (!res.ok) throw new Error(`Server said ${res.status}: ${await res.text()}`);
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  } finally {
    clearTimeout(timer);
  }
}

type PlayerRow = {
  id: string;
  name: string;
  group_code: string | null;
  ab_exercise: string;
  push_token: string | null;
};
type PlayerWrite = PlayerRow & {
  web_push: object | null;
  reminder_hour: number;
  reminder_minute: number;
  tz: string;
};
type LogRow = { id: string; player_id: string; group_code: string; day: string; pushups: number; abs: number; logged_at: string };

const toPlayer = (r: PlayerRow): Player => ({ id: r.id, name: r.name, abExercise: r.ab_exercise, pushToken: r.push_token });
const toLog = (r: LogRow): LogEntry => ({
  id: r.id,
  playerId: r.player_id,
  day: r.day,
  pushups: r.pushups,
  abs: r.abs,
  at: r.logged_at,
  synced: true,
});

export async function groupExists(code: string): Promise<boolean> {
  const rows = await call(`players?group_code=eq.${encodeURIComponent(code)}&select=id&limit=1`, { headers: headers() });
  return Array.isArray(rows) && rows.length > 0;
}

export async function upsertPlayer(p: Profile, pushToken: string | null, webPush: object | null) {
  let tz = 'UTC';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {}
  const body: PlayerWrite = {
    id: p.id,
    name: p.name,
    group_code: p.groupCode,
    ab_exercise: p.abExercise,
    push_token: pushToken,
    web_push: webPush,
    reminder_hour: p.reminderHour,
    reminder_minute: p.reminderMinute,
    tz,
  };
  await call('players?on_conflict=id', {
    method: 'POST',
    headers: headers({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
    body: JSON.stringify(body),
  });
}

export async function pushLogs(logs: LogEntry[], groupCode: string) {
  if (logs.length === 0) return;
  const rows: LogRow[] = logs.map((l) => ({
    id: l.id,
    player_id: l.playerId,
    group_code: groupCode,
    day: l.day,
    pushups: l.pushups,
    abs: l.abs,
    logged_at: l.at,
  }));
  await call('logs?on_conflict=id', {
    method: 'POST',
    headers: headers({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
    body: JSON.stringify(rows),
  });
}

export async function deleteLogs(ids: string[]) {
  if (ids.length === 0) return;
  await call(`logs?id=in.(${ids.join(',')})`, { method: 'DELETE', headers: headers() });
}

export async function fetchGroup(code: string): Promise<{ players: Player[]; logs: LogEntry[] }> {
  const c = encodeURIComponent(code);
  const players: PlayerRow[] = await call(`players?group_code=eq.${c}&select=id,name,group_code,ab_exercise,push_token`, { headers: headers() });
  // Page through logs: the server returns at most 1000 rows per request.
  const logs: LogEntry[] = [];
  const page = 1000;
  for (let offset = 0; offset < 100000; offset += page) {
    const rows: LogRow[] = await call(
      `logs?group_code=eq.${c}&select=*&order=logged_at.asc&limit=${page}&offset=${offset}`,
      { headers: headers() },
    );
    logs.push(...rows.map(toLog));
    if (rows.length < page) break;
  }
  return { players: players.map(toPlayer), logs };
}

/** Ask the server to alert the rest of the party (works for both app and web phones). */
export async function notifyCleared(groupCode: string, playerId: string) {
  if (!syncEnabled()) return;
  try {
    await fetch(`${SUPABASE_URL}/functions/v1/notify`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ type: 'cleared', group_code: groupCode, player_id: playerId }),
    });
  } catch {
    // Best effort: the rival still sees the result next time their app syncs.
  }
}

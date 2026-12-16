// Ascend "notify" function (Supabase Edge Function, Deno).
// - {type:"cleared", group_code, player_id}: alert the rest of the party that this player cleared today's quest.
// - {type:"reminders"}: called every 5 minutes by a schedule; sends the daily reminder to web (iPhone) players.
// Secrets to set in Supabase (Edge Functions > Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'jsr:@supabase/supabase-js@2';

const PUSHUP_GOAL = 20;
const ABS_GOAL = 30;

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT') ?? 'mailto:ascend-app@example.com',
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
);

type Player = {
  id: string;
  name: string;
  group_code: string | null;
  ab_exercise: string;
  push_token: string | null;
  web_push: webpush.PushSubscription | null;
  reminder_hour: number;
  reminder_minute: number;
  tz: string;
  last_reminded: string | null;
  last_cleared_alert: string | null;
};

/** Local date (YYYY-MM-DD) and minutes since midnight in a time zone. */
function localNow(tz: string) {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date());
  } catch {
    return localNow('UTC');
  }
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return { date: `${get('year')}-${get('month')}-${get('day')}`, minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

async function todayTotals(playerId: string, day: string) {
  const { data } = await db.from('logs').select('pushups, abs').eq('player_id', playerId).eq('day', day);
  return (data ?? []).reduce((t, r) => ({ pushups: t.pushups + r.pushups, abs: t.abs + r.abs }), { pushups: 0, abs: 0 });
}

async function send(players: Player[], title: string, body: string, tag: string) {
  const expo = players.filter((p) => p.push_token).map((p) => ({ to: p.push_token, title, body, sound: 'default', channelId: 'quest' }));
  if (expo.length) {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(expo),
    }).catch(() => {});
  }
  for (const p of players.filter((x) => x.web_push)) {
    try {
      await webpush.sendNotification(p.web_push!, JSON.stringify({ title, body, tag }), { TTL: 3600 });
    } catch (e) {
      // 404/410: the subscription is gone (app removed or notifications turned off).
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from('players').update({ web_push: null }).eq('id', p.id);
    }
  }
}

async function cleared(groupCode: string, playerId: string) {
  const { data } = await db.from('players').select('*').eq('group_code', groupCode);
  const players = (data ?? []) as Player[];
  const me = players.find((p) => p.id === playerId);
  if (!me) return { sent: false, reason: 'unknown player' };
  const { date } = localNow(me.tz);
  if (me.last_cleared_alert === date) return { sent: false, reason: 'already sent today' };
  const t = await todayTotals(me.id, date);
  if (t.pushups < PUSHUP_GOAL || t.abs < ABS_GOAL) return { sent: false, reason: 'not cleared yet' };
  await db.from('players').update({ last_cleared_alert: date }).eq('id', me.id);
  await send(
    players.filter((p) => p.id !== me.id),
    `[SYSTEM] ${me.name} cleared the Daily Quest`,
    `${t.pushups} pushups and ${t.abs} ${me.ab_exercise.toLowerCase()}. Your move.`,
    'cleared',
  );
  return { sent: true };
}

async function reminders() {
  // Only web players: the Android app schedules its own reminder on the phone.
  const { data } = await db.from('players').select('*').not('web_push', 'is', null);
  let sent = 0;
  for (const p of (data ?? []) as Player[]) {
    const { date, minutes } = localNow(p.tz);
    const due = p.reminder_hour * 60 + p.reminder_minute;
    if (minutes < due || minutes >= due + 30 || p.last_reminded === date) continue;
    await db.from('players').update({ last_reminded: date }).eq('id', p.id);
    const t = await todayTotals(p.id, date);
    if (t.pushups >= PUSHUP_GOAL && t.abs >= ABS_GOAL) continue; // already done today
    await send([p], '[SYSTEM] Daily Quest has arrived', '20 pushups and 30 ab reps await. Keep your streak alive.', 'reminder');
    sent++;
  }
  return { sent };
}

Deno.serve(async (req) => {
  try {
    const body = await req.json();
    let result: unknown;
    if (body.type === 'cleared') result = await cleared(String(body.group_code), String(body.player_id));
    else if (body.type === 'reminders') result = await reminders();
    else return new Response(JSON.stringify({ error: 'unknown type' }), { status: 400 });
    return new Response(JSON.stringify(result), { headers: { 'Content-Type': 'application/json' } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500 });
  }
});

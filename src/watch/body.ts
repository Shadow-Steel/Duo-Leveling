import { addDays, dayKey, parseDay, weekStart } from '../logic';
import type { ExtraEntry, SessionInfo } from '../types';
import { Activity, HITS, Kind, Reading, WatchData, WatchDay } from './data';

// What the numbers from the watch mean: a night, the player's own usual, and how today compares.

const MINUTE = 60000;
const HOUR = 60 * MINUTE;
const KEEP_DAYS = 120;

// ---- Taking new numbers in -------------------------------------------------------------

type Span = [from: number, to: number]; // ms

/** Everything one reading of the health app, or one paste, brings. */
export interface Haul {
  on: Reading[]; // what it holds; the rest stays as it was
  from: string; // the first day it knows completely
  asleep: Span[];
  rests: [at: number, bpm: number][]; // resting heart rate, when the watch app shares it
  beats: [at: number, bpm: number][]; // averages of half an hour or an hour, to find the quietest of the night
  steps: Record<string, number>;
  work: Omit<Activity, 'day'>[];
  weights: Record<string, number>; // kg
  sessions?: Record<string, number>; // average heart rate in guided sessions, by id
}

export const emptyHaul = (from: string): Haul => ({
  on: [],
  from,
  asleep: [],
  rests: [],
  beats: [],
  steps: {},
  work: [],
  weights: {},
});

/** Watches, phones and scales can all write down the same night, so what overlaps counts once. */
function merged(spans: Span[]): Span[] {
  const out: Span[] = [];
  for (const [from, to] of spans.filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0])) {
    const last = out[out.length - 1];
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else out.push([from, to]);
  }
  return out;
}

/** Sleep belongs to the day of waking up. From six in the evening it is the next night. */
const nightOf = (ms: number) => dayKey(new Date(ms + 6 * HOUR));
const SHORTEST_NIGHT = 120; // minutes; less is a nap, or a watch that was taken off

const share = (a: Span, b: Span) =>
  Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0])) / Math.max(1, Math.min(a[1] - a[0], b[1] - b[0]));
const spanOf = (a: Pick<Activity, 'at' | 'min'>): Span => [Date.parse(a.at), Date.parse(a.at) + a.min * MINUTE];

/** One workout that two apps wrote down is one workout. */
function single(work: Haul['work']): Activity[] {
  const out: Activity[] = [];
  const rich = (a: Haul['work'][number]) => (a.km ? 2 : 0) + (a.hr ? 1 : 0) + (a.kind === 'other' ? 0 : 1);
  for (const a of [...work].sort((x, y) => (x.at < y.at ? -1 : 1))) {
    if (a.min < 1) continue;
    const same = out.findIndex((b) => share(spanOf(a), spanOf(b)) > 0.5);
    const now = { ...a, day: dayKey(new Date(a.at)) };
    if (same < 0) out.push(now);
    else if (rich(a) > rich(out[same])) out[same] = now;
  }
  return out;
}

export function absorb(w: WatchData, haul: Haul, now = new Date()): WatchData {
  const today = dayKey(now);
  const oldest = addDays(today, -KEEP_DAYS);
  const has = (r: Reading) => haul.on.includes(r);
  const days: Record<string, WatchDay> = {};
  for (const [d, x] of Object.entries(w.days)) {
    if (d < oldest) continue;
    const keep = { ...x };
    if (d >= haul.from) {
      if (has('sleep')) delete keep.sleep;
      if (has('heart')) {
        delete keep.rest;
        delete keep.by;
      }
      if (has('steps')) delete keep.steps;
    }
    days[d] = keep;
  }
  const put = (d: string, x: WatchDay) => {
    if (d >= haul.from && d <= today) days[d] = { ...days[d], ...x };
  };

  const nights = new Map<string, Span[]>();
  for (const s of merged(haul.asleep)) nights.set(nightOf(s[1]), [...(nights.get(nightOf(s[1])) ?? []), s]);
  for (const [d, spans] of nights) {
    const sleep = Math.round(spans.reduce((n, [a, b]) => n + b - a, 0) / MINUTE);
    if (sleep >= SHORTEST_NIGHT) put(d, { sleep });
  }

  if (has('heart')) {
    const rests = new Map<string, number>();
    for (const [at, bpm] of [...haul.rests].sort((a, b) => a[0] - b[0]))
      if (plausible(bpm)) rests.set(dayKey(new Date(at)), Math.round(bpm));
    const quiet = new Map<string, number>();
    for (const [at, bpm] of haul.beats) {
      if (!plausible(bpm)) continue;
      const d = nightOf(at);
      const night = nights.get(d);
      const hour = new Date(at).getHours();
      if (night ? night.some(([a, b]) => at >= a - HOUR / 2 && at < b) : hour < 8)
        quiet.set(d, Math.min(quiet.get(d) ?? Infinity, Math.round(bpm)));
    }
    for (const [d, rest] of rests) put(d, { rest });
    for (const [d, rest] of quiet) if (!rests.has(d)) put(d, { rest, by: 'night' });
  }
  for (const [d, steps] of Object.entries(haul.steps)) if (steps > 0) put(d, { steps: Math.round(steps) });

  const fresh = has('work') ? single(haul.work).filter((a) => a.day >= haul.from && a.day <= today) : [];
  return {
    ...w,
    at: now.toISOString(),
    days: Object.fromEntries(Object.entries(days).filter(([, x]) => Object.keys(x).length)),
    activities: [...w.activities.filter((a) => a.day >= oldest && !(has('work') && a.day >= haul.from)), ...fresh],
    beats: { ...w.beats, ...haul.sessions },
  };
}

const plausible = (bpm: number) => bpm >= 25 && bpm <= 220;

/** Keeps only what the player lets the app read. */
export function only(w: WatchData, on: Reading[]): WatchData {
  const days: [string, WatchDay][] = Object.entries(w.days).map(([d, { sleep, rest, by, steps }]) => [
    d,
    {
      ...(sleep !== undefined && on.includes('sleep') ? { sleep } : {}),
      ...(rest !== undefined && on.includes('heart') ? { rest, ...(by ? { by } : {}) } : {}),
      ...(steps !== undefined && on.includes('steps') ? { steps } : {}),
    },
  ]);
  return {
    ...w,
    on,
    days: Object.fromEntries(days.filter(([, x]) => Object.keys(x).length)),
    activities: on.includes('work') ? w.activities : [],
    beats: on.includes('heart') ? w.beats : {},
  };
}

// ---- What is usual ---------------------------------------------------------------------

const median = (list: number[]) => {
  const s = [...list].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const LEAST = 5; // days, before anything counts as usual
const SHORT_NIGHT = 60; // minutes less than usual
const HIGH_REST = 5; // beats more than usual

export interface BodyNow {
  sleep?: number;
  usualSleep?: number;
  rest?: number;
  usualRest?: number;
  steps?: number;
  low: ('sleep' | 'heart')[]; // what says that the body is still catching up
  known: boolean; // there is enough to say how hard today should be
}

function usual(w: WatchData, today: string, back: number, value: (d: WatchDay) => number | undefined) {
  const list: number[] = [];
  for (let i = 1; i <= back; i++) {
    const v = value(w.days[addDays(today, -i)] ?? {});
    if (v !== undefined) list.push(v);
  }
  return list.length >= LEAST ? Math.round(median(list)) : undefined;
}

/** Last night and today, next to the player's own usual. */
export function bodyOn(w: WatchData, today: string): BodyNow {
  const d = w.days[today] ?? {};
  const usualSleep = usual(w, today, 14, (x) => x.sleep);
  // A value from the watch app and one that this app worked out don't compare.
  const usualRest = usual(w, today, 28, (x) => (x.by === d.by ? x.rest : undefined));
  const low: BodyNow['low'] = [];
  const nightKnown = d.sleep !== undefined && usualSleep !== undefined;
  const restKnown = d.rest !== undefined && usualRest !== undefined;
  if (nightKnown && d.sleep! < usualSleep! - SHORT_NIGHT) low.push('sleep');
  if (restKnown && d.rest! >= usualRest! + HIGH_REST) low.push('heart');
  return { ...d, usualSleep, usualRest, low, known: nightKnown || restKnown };
}

/** Hours of sleep for each of the last nights, this one last; nothing where the watch saw none. */
export const lastNights = (w: WatchData, today: string, n = 7) =>
  Array.from({ length: n }, (_, i) => addDays(today, i - n + 1)).map((day) => ({ day, min: w.days[day]?.sleep }));

/** The middle resting heart rate of each of the last weeks, this one last. */
export function restWeeks(w: WatchData, today: string, weeks = 8): (number | undefined)[] {
  const by =
    w.days[today]?.by ??
    Object.entries(w.days)
      .sort()
      .findLast(([, d]) => d.rest !== undefined)?.[1].by;
  return Array.from({ length: weeks }, (_, i) => {
    const end = addDays(today, 7 * (i - weeks + 1));
    const list = Array.from({ length: 7 }, (_, k) => w.days[addDays(end, -k)])
      .filter((d) => d?.rest !== undefined && d.by === by)
      .map((d) => d!.rest!);
    return list.length ? Math.round(median(list)) : undefined;
  });
}

// ---- Training the watch saw -------------------------------------------------------------

const TRAINING = 20; // minutes from which something counts as a training
const CARDIO: Kind[] = ['walk', 'run', 'ride', 'swim', 'sport'];
export const isCardio = (a: Activity) => CARDIO.includes(a.kind);
export const isTraining = (a: Activity) => a.kind !== 'walk' && a.min >= TRAINING;

type Guided = ExtraEntry & { session: SessionInfo };
const guided = (extras: ExtraEntry[]) => extras.filter((e): e is Guided => !!e.session);
const guidedSpan = (e: Guided): Span => {
  const end = Date.parse(e.at);
  return [e.session.from ? Date.parse(e.session.from) : end - e.amount * MINUTE, end];
};

/** The guided session that the watch recorded as this activity. */
export const sameAs = (a: Activity, extras: ExtraEntry[]) =>
  guided(extras).find((e) => share(spanOf(a), guidedSpan(e)) > 0.5);

/** The average heart rate in a guided session. */
export function beatsIn(e: ExtraEntry, w: WatchData): number | undefined {
  const seen =
    e.session && w.activities.find((a) => a.hr && a.day === e.day && share(spanOf(a), guidedSpan(e as Guided)) > 0.5);
  return seen?.hr ?? w.beats[e.id];
}

const KIND: Record<Kind, SessionInfo['kind']> = {
  walk: 'sport',
  run: 'run',
  ride: 'sport',
  swim: 'sport',
  sport: 'sport',
  lift: 'lift',
  move: 'move',
  other: 'sport',
};

/**
 * Guided sessions and extra workouts together with what only the watch saw. For the plan, recovery and Progress:
 * XP, the raid and the party's news never use this list, so they work the same with and without a watch.
 */
export function trainedWith(extras: ExtraEntry[], w: WatchData): ExtraEntry[] {
  const seen = w.activities.filter((a) => isTraining(a) && !sameAs(a, extras));
  if (!seen.length) return extras;
  return [
    ...extras,
    ...seen.map((a): ExtraEntry => ({
      id: `watch:${a.id}`,
      day: a.day,
      name: a.name,
      unit: 'min',
      amount: a.min,
      at: new Date(spanOf(a)[1]).toISOString(),
      session: { kind: KIND[a.kind], hits: HITS[a.kind], hard: false, share: 1 },
      watch: a,
    })),
  ];
}

/** The activity to show for a day: the longest that counts as training. */
export const activityOn = (w: WatchData, day: string, extras: ExtraEntry[] = []): Activity | undefined =>
  w.activities.filter((a) => a.day === day && isTraining(a) && !sameAs(a, extras)).sort((a, b) => b.min - a.min)[0];

export const CARDIO_GOAL = 150; // minutes a week, https://www.nhs.uk/live-well/exercise/

/** Minutes that made the heart work this week: what the watch saw, and guided runs it missed. */
export function cardioMinutes(w: WatchData, extras: ExtraEntry[], today: string): number {
  const from = weekStart(today);
  const inWeek = (d: string) => d >= from && d <= today;
  const seen = w.activities.filter((a) => inWeek(a.day) && isCardio(a) && a.min >= 5);
  const runs = guided(extras).filter(
    (e) => inWeek(e.day) && e.session.kind === 'run' && !seen.some((a) => share(spanOf(a), guidedSpan(e)) > 0.5),
  );
  return [...seen.map((a) => a.min), ...runs.map((e) => e.amount)].reduce((a, b) => a + b, 0);
}

/** 64 to 76 percent of the highest heart rate that is usual at this age (Harvard Health, moderate exercise). */
export const easyZone = (age: number): [number, number] => [
  Math.round(0.64 * (220 - age)),
  Math.round(0.76 * (220 - age)),
];

// ---- Words -----------------------------------------------------------------------------

export const hoursText = (min: number) => `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')}`;

const time = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** "Last update today, 07:12" */
export function updateText(w: WatchData, today: string): string {
  if (!w.at) return 'Nothing arrived yet';
  const at = new Date(w.at);
  const day = dayKey(at);
  const when =
    day === today
      ? 'today'
      : day === addDays(today, -1)
        ? 'yesterday'
        : parseDay(day).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
  return `Last update ${when}, ${time(at)}`;
}

/** Connected, but the watch app hasn't shared a single number. */
export const isSilent = (w: WatchData) => !!w.at && !Object.keys(w.days).length && !w.activities.length;

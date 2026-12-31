import { ABS_GOAL, PUSHUP_GOAL } from './config';
import { clearedDaysOf, encodeSeason, seasonFor } from './season';
import { extraXp, summarise } from './extras';
import { damageByDay, newsOf } from './fit/raid';
import { statPoints } from './coach/stats';
import { ExtraEntry, LogEntry, Notes, PlayerState, SharedExtra } from './types';

export interface DayTotal {
  pushups: number;
  abs: number;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  const d = parseDay(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

export function lastNDays(n: number, today = dayKey()): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(addDays(today, -i));
  return out;
}

/** Monday of the week that contains `today`. */
export function weekStart(today = dayKey()): string {
  const d = parseDay(today);
  const offset = (d.getDay() + 6) % 7; // Mon=0 … Sun=6
  return addDays(today, -offset);
}

/**
 * What counts since the player reset their stats (Profile.statsFrom). Only a player's own stats start over.
 * The journal and calendar keep every day, and so does what belongs to the party: its streak, week and raid.
 */
export const since = <T extends { day: string }>(list: T[], from?: string): T[] =>
  from ? list.filter((x) => x.day >= from) : list;

export const daysSince = (days: Map<string, DayTotal>, from?: string): Map<string, DayTotal> =>
  from ? new Map([...days].filter(([d]) => d >= from)) : days;

export function totalsByDay(logs: LogEntry[], playerId: string): Map<string, DayTotal> {
  const m = new Map<string, DayTotal>();
  for (const l of logs) {
    if (l.playerId !== playerId) continue;
    const t = m.get(l.day) ?? { pushups: 0, abs: 0 };
    t.pushups += l.pushups;
    t.abs += l.abs;
    m.set(l.day, t);
  }
  return m;
}

/** Days that count as cleared only because of reps logged the day after. */
export function lateDays(logs: LogEntry[], playerId: string): Set<string> {
  const onTime = totalsByDay(
    logs.filter((l) => !l.late),
    playerId,
  );
  const out = new Set<string>();
  for (const [d, t] of totalsByDay(logs, playerId)) if (isCleared(t) && !isCleared(onTime.get(d))) out.add(d);
  return out;
}

/** Days trained with a recovery quest instead of the usual one. */
export function recoveryDays(logs: LogEntry[], playerId: string): Set<string> {
  return new Set(logs.filter((l) => l.playerId === playerId && l.swap).map((l) => l.day));
}

export const isCleared = (t?: DayTotal) => !!t && t.pushups >= PUSHUP_GOAL && t.abs >= ABS_GOAL;

/** Days off for an injury: they neither add to a streak nor end it. */
export type RestDays = ReadonlySet<string>;
const NO_REST: RestDays = new Set();

/** Cleared days in a row ending on `from` (inclusive), walking backwards. */
export function runEndingAt(days: Map<string, DayTotal>, from: string, rest: RestDays, stopBefore?: string) {
  let cursor = from;
  let n = 0;
  while (isCleared(days.get(cursor)) || rest.has(cursor)) {
    if (isCleared(days.get(cursor))) n++;
    cursor = addDays(cursor, -1);
    if (stopBefore && cursor < stopBefore) return { n, hitStop: true };
  }
  return { n, hitStop: false };
}

/**
 * Days in a row with the quest cleared. Today still counts as "alive" until it ends.
 * For a rival we only know recent days; `pre` carries the run from before `windowStart`.
 */
export function currentStreak(
  days: Map<string, DayTotal>,
  today = dayKey(),
  rest = NO_REST,
  pre = 0,
  windowStart?: string,
): number {
  const from = isCleared(days.get(today)) ? today : addDays(today, -1);
  const r = runEndingAt(days, from, rest, windowStart);
  return r.hitStop ? r.n + pre : r.n;
}

export function bestStreak(days: Map<string, DayTotal>, rest = NO_REST): number {
  const cleared = [...days.entries()]
    .filter(([, t]) => isCleared(t))
    .map(([d]) => d)
    .sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of cleared) {
    let next = prev && addDays(prev, 1);
    while (next && next < d && rest.has(next)) next = addDays(next, 1);
    run = next === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export interface Stats {
  totalPushups: number;
  totalAbs: number;
  clearedDays: number;
  streak: number;
  best: number;
  xp: number;
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
  rank: Rank;
  today: DayTotal;
}

// XP: 2 per pushup, 1 per ab rep, 50 bonus for each cleared day.
export function xpFor(days: Map<string, DayTotal>): number {
  let xp = 0;
  for (const t of days.values()) {
    xp += t.pushups * 2 + t.abs;
    if (isCleared(t)) xp += 50;
  }
  return xp;
}

// Each level needs 25 more XP than the one before, starting at 100.
// A plain 20 + 30 day earns 120 XP: about level 10 after two weeks, S rank after about a year.
export function levelFromXp(xp: number) {
  let level = 1;
  let need = 100;
  let rest = xp;
  while (rest >= need) {
    rest -= need;
    level++;
    need = 100 + 25 * (level - 1);
  }
  return { level, xpIntoLevel: rest, xpForNext: need };
}

export type RankLetter = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
export interface Rank {
  letter: RankLetter;
  title: string;
}

const RANKS: { min: number; letter: RankLetter; title: string }[] = [
  { min: 55, letter: 'S', title: 'Sovereign' },
  { min: 35, letter: 'A', title: 'Champion' },
  { min: 20, letter: 'B', title: 'Elite' },
  { min: 10, letter: 'C', title: 'Vanguard' },
  { min: 5, letter: 'D', title: 'Initiate' },
  { min: 1, letter: 'E', title: 'Awakened' },
];

export function rankFor(level: number): Rank {
  const r = RANKS.find((x) => level >= x.min) ?? RANKS[RANKS.length - 1];
  return { letter: r.letter, title: r.title };
}

export function statsFor(
  logs: LogEntry[],
  playerId: string,
  today = dayKey(),
  extras: ExtraEntry[] = [],
  rest = NO_REST,
): Stats {
  const days = totalsByDay(logs, playerId);
  let totalPushups = 0;
  let totalAbs = 0;
  let clearedDays = 0;
  for (const t of days.values()) {
    totalPushups += t.pushups;
    totalAbs += t.abs;
    if (isCleared(t)) clearedDays++;
  }
  const xp = xpFor(days) + extraXp(extras);
  const lv = levelFromXp(xp);
  return {
    totalPushups,
    totalAbs,
    clearedDays,
    streak: currentStreak(days, today, rest),
    best: bestStreak(days, rest),
    xp,
    ...lv,
    rank: rankFor(lv.level),
    today: days.get(today) ?? { pushups: 0, abs: 0 },
  };
}

export function weekTotals(days: Map<string, DayTotal>, today = dayKey()) {
  const start = weekStart(today);
  let reps = 0;
  let cleared = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(start, i);
    if (d > today) break;
    const t = days.get(d);
    if (t) reps += t.pushups + t.abs;
    if (isCleared(t)) cleared++;
  }
  return { reps, cleared };
}

// ---- Snapshots shared with the party -------------------------------------------------

export const WINDOW_DAYS = 60;

// The relay refuses requests over 16 KB, and ten members read each other's snapshots.
const MAX_BYTES = 8000;
const SHARE_DAYS = 7;

function utf8Length(s: string): number {
  let n = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  return n;
}

/** Add recent extras and shared notes, newest day first, for as long as the snapshot stays small enough. */
function withJournal(state: PlayerState, extras: ExtraEntry[], notes: Notes, today: string): PlayerState {
  let out = state;
  const tryAdd = (next: PlayerState) => {
    const fits = utf8Length(JSON.stringify(next)) <= MAX_BYTES;
    if (fits) out = next;
    return fits;
  };
  const addExtras = (d: string, list: SharedExtra[]) =>
    !list.length || tryAdd({ ...out, extras: { ...out.extras, [d]: list } });
  for (let i = 0; i < SHARE_DAYS; i++) {
    const d = addDays(today, -i);
    // Too long with descriptions? Then share the workouts without them.
    if (!addExtras(d, summarise(extras, d))) addExtras(d, summarise(extras, d, false));
    const note = notes[d];
    if (note?.shared && note.text.trim()) tryAdd({ ...out, notes: { ...out.notes, [d]: note.text.trim() } });
  }
  return out;
}

/** Build the snapshot this phone publishes about its player. */
export function buildState(
  me: { id: string; name: string; abExercise: string; joinedAt?: string; statsFrom?: string },
  logs: LogEntry[],
  today = dayKey(),
  extras: ExtraEntry[] = [],
  notes: Notes = {},
  rest = NO_REST,
  cheers: string[] = [],
): PlayerState {
  const all = totalsByDay(logs, me.id);
  const windowStart = addDays(today, -(WINDOW_DAYS - 1));
  const days: Record<string, [number, number]> = {};
  for (const [d, t] of all) if (d >= windowStart && d <= today) days[d] = [t.pushups, t.abs];
  const from = me.statsFrom;
  const fresh = daysSince(all, from);
  const s = statsFor(since(logs, from), me.id, today, since(extras, from), rest);
  const { year } = seasonFor(today);
  const state: PlayerState = {
    v: 1,
    id: me.id,
    name: me.name,
    ab: me.abExercise,
    at: new Date().toISOString(),
    today,
    days,
    late: [...lateDays(logs, me.id)].filter((d) => d >= windowStart),
    season: { y: year, bits: encodeSeason(clearedDaysOf(all), year) },
    pre: runEndingAt(all, addDays(windowStart, -1), rest).n,
    joined: me.joinedAt,
    stats: statPoints(since(logs, from), since(extras, from), me.id),
    rec: [...recoveryDays(logs, me.id)].filter((d) => d >= windowStart),
    rest: [...rest].filter((d) => d >= windowStart),
    raid: damageByDay(extras, today),
    feed: newsOf(logs, extras, me.id, today, (d) => runEndingAt(fresh, d, rest).n),
    cheers,
    ...(from ? { fresh: { day: from, pre: runEndingAt(fresh, addDays(windowStart, -1), rest).n } } : {}),
    tot: { p: s.totalPushups, a: s.totalAbs, c: s.clearedDays, best: s.best, xp: s.xp },
  };
  return withJournal(state, extras, notes, today);
}

export function daysOf(state: PlayerState): Map<string, DayTotal> {
  const m = new Map<string, DayTotal>();
  for (const [d, [p, a]] of Object.entries(state.days)) m.set(d, { pushups: p, abs: a });
  return m;
}

/** Another member's stats from their latest snapshot. */
export function statsFromState(st: PlayerState, today = dayKey()): Stats {
  const days = daysSince(daysOf(st), st.fresh?.day);
  const windowStart = addDays(st.today, -(WINDOW_DAYS - 1));
  const lv = levelFromXp(st.tot.xp);
  return {
    totalPushups: st.tot.p,
    totalAbs: st.tot.a,
    clearedDays: st.tot.c,
    streak: currentStreak(days, today, new Set(st.rest), st.fresh?.pre ?? st.pre, windowStart),
    best: st.tot.best,
    xp: st.tot.xp,
    ...lv,
    rank: rankFor(lv.level),
    today: days.get(today) ?? { pushups: 0, abs: 0 },
  };
}

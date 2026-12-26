import { addDays, weekStart } from '../logic';
import type { ExtraEntry, LogEntry } from '../types';
import type { FitData } from './data';
import { MUSCLES, Muscle } from './exercises';
import { weekday } from './week';

// How rested each muscle is, and what the finished weeks say about the next one.

/** What a stand-in from a recovery quest works, where that isn't the same as the usual exercise. */
const STAND_INS: Record<string, Muscle[]> = { 'Glute bridges': ['Legs'], 'Slow squats': ['Legs'] };
const HOUR = 3600000;
const WINDOW_DAYS = 6; // even the hardest day has worn off by then

/** 0 to 100 for each muscle: a normal session takes two days to wear off, a light one a day and a hard one three. */
export function recovery(logs: LogEntry[], extras: ExtraEntry[], playerId: string, today: string, now = Date.now()) {
  const out = Object.fromEntries(MUSCLES.map((m) => [m, 100])) as Record<Muscle, number>;
  const from = addDays(today, -WINDOW_DAYS);
  const train = (muscles: readonly string[], at: string, hard: number) => {
    const hours = Math.max(0, (now - Date.parse(at)) / HOUR);
    const pct = Math.min(100, Math.round((100 * hours) / (24 + 24 * hard)));
    for (const m of muscles) if (m in out) out[m as Muscle] = Math.min(out[m as Muscle], pct);
  };

  const days = new Map<string, { push: number; abs: number; at: string; swap?: string }>();
  for (const l of logs) {
    if (l.playerId !== playerId || l.day < from) continue;
    const d = days.get(l.day) ?? { push: 0, abs: 0, at: l.at };
    // Reps written down the day after were still done on their own day.
    const at = l.late ? `${l.day}T20:00:00` : l.at;
    days.set(l.day, { push: d.push + l.pushups, abs: d.abs + l.abs, at, swap: l.swap?.[0] });
  }
  for (const { push, abs, at, swap } of days.values()) {
    if (push) train((swap && STAND_INS[swap]) || ['Chest', 'Shoulders', 'Arms'], at, push >= 120 ? 2 : push >= 50 ? 1 : 0);
    if (abs) train(['Core'], at, abs >= 150 ? 2 : abs >= 70 ? 1 : 0);
  }
  for (const { session: s, day, at, amount } of extras)
    if (s && day >= from && s.kind !== 'move')
      train(s.hits, at, Math.min(2, (s.hard && s.share >= 0.5 ? 1 : 0) + (s.felt === 'Hard' || amount >= 40 ? 1 : 0)));
  return out;
}

export const sessionsIn = (extras: ExtraEntry[], monday: string) =>
  extras.filter((e) => e.session && e.day >= monday && e.day < addDays(monday, 7)).length;

/** Sessions in each of the last weeks, this one last. */
export function sessionWeeks(extras: ExtraEntry[], today: string, weeks = 8): number[] {
  const monday = weekStart(today);
  return Array.from({ length: weeks }, (_, i) => sessionsIn(extras, addDays(monday, 7 * (i - weeks + 1))));
}

/** The Monday of the week to look back on: this week on Sunday, and last week until Tuesday if that was missed. */
export function weekToReview(f: FitData, extras: ExtraEntry[], today: string): string | null {
  const day = weekday(today);
  const monday = weekStart(today);
  const week = day === 6 ? monday : day < 2 ? addDays(monday, -7) : null;
  if (!week || !sessionsIn(extras, week)) return null;
  return week;
}

/** Reps added to every set after a week that felt like this. */
export const STEP_UP = { Easy: 2, Right: 1, Hard: 0 };

/** The Sunday check. Doing it again for the same week starts from the same place, so nothing adds up twice. */
export function review(f: FitData, week: string, felt: keyof typeof STEP_UP, used: boolean): Pick<FitData, 'review' | 'add'> {
  const before = f.review?.week === week ? f.review.before : f.add;
  return { review: { week, felt, used, before }, add: before + (used ? STEP_UP[felt] : 0) };
}

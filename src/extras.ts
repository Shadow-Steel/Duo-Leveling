import { ExtraEntry, SharedExtra, Unit } from './types';

// Workouts the players define themselves, beside the daily quest.
// They earn XP but never count towards clearing the day.

/** XP for one rep, second or minute. */
export const UNIT_XP: Record<Unit, number> = { reps: 1, sec: 0.5, min: 2 };

/** Extras can't outrun the quest: a plain 20 + 30 day is worth 120 XP. */
export const EXTRA_XP_CAP = 100;

export const NAME_MAX = 24;
export const DESC_MAX = 120;
export const NOTE_MAX = 280;

export function extraXpOn(extras: ExtraEntry[], day: string): number {
  let xp = 0;
  for (const e of extras) if (e.day === day) xp += e.amount * UNIT_XP[e.unit];
  return Math.min(EXTRA_XP_CAP, Math.floor(xp));
}

export function extraXp(extras: ExtraEntry[]): number {
  let xp = 0;
  for (const day of new Set(extras.map((e) => e.day))) xp += extraXpOn(extras, day);
  return xp;
}

/** One line per workout. Sets are added up only when the description matches too. */
export function summarise(extras: ExtraEntry[], day: string, withDesc = true): SharedExtra[] {
  const sum = new Map<string, SharedExtra>();
  for (const e of extras) {
    if (e.day !== day) continue;
    const desc = withDesc ? e.desc : undefined;
    const key = JSON.stringify([e.name.toLowerCase(), e.unit, desc]);
    const s = sum.get(key);
    if (s) s[1] += e.amount;
    else sum.set(key, desc ? [e.name, e.amount, e.unit, desc] : [e.name, e.amount, e.unit]);
  }
  return [...sum.values()];
}

export const extraText = ([name, amount, unit, desc]: SharedExtra) =>
  `${name}: ${amount} ${unit}${desc ? ` (${desc})` : ''}`;

/** The player's own workouts, most recently used first, for filling in the form again. */
export function recentWorkouts(extras: ExtraEntry[], max: number): ExtraEntry[] {
  const seen = new Map<string, ExtraEntry>();
  for (let i = extras.length - 1; i >= 0 && seen.size < max; i--) {
    const key = extras[i].name.toLowerCase();
    if (!seen.has(key)) seen.set(key, extras[i]);
  }
  return [...seen.values()];
}

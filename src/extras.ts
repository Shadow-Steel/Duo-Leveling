import { ExtraEntry, SharedExtra, Unit } from './types';

// Optional workouts beside the daily quest. They earn XP but never count towards clearing the day.

export interface ExtraKind {
  name: string;
  unit: Unit;
  xp: number; // XP for one unit
  start: number; // amount the stepper opens with
  step: number;
}

export const EXTRA_KINDS: ExtraKind[] = [
  { name: 'Squats', unit: 'reps', xp: 1, start: 20, step: 5 },
  { name: 'Lunges', unit: 'reps', xp: 1, start: 20, step: 5 },
  { name: 'Pull-ups', unit: 'reps', xp: 3, start: 5, step: 1 },
  { name: 'Dips', unit: 'reps', xp: 2, start: 10, step: 1 },
  { name: 'Burpees', unit: 'reps', xp: 3, start: 10, step: 1 },
  { name: 'Jumping jacks', unit: 'reps', xp: 0.5, start: 50, step: 10 },
  { name: 'Plank', unit: 'sec', xp: 0.5, start: 60, step: 10 },
  { name: 'Running', unit: 'min', xp: 5, start: 20, step: 5 },
  { name: 'Skipping rope', unit: 'min', xp: 5, start: 10, step: 1 },
  { name: 'Cycling', unit: 'min', xp: 4, start: 30, step: 5 },
  { name: 'Walking', unit: 'min', xp: 2, start: 30, step: 5 },
  { name: 'Stretching', unit: 'min', xp: 2, start: 10, step: 5 },
];

/** XP for one unit of a workout the player named themselves. */
export const CUSTOM_XP: Record<Unit, number> = { reps: 1, sec: 0.5, min: 2 };

/** Extras can't outrun the quest: a plain 20 + 30 day is worth 120 XP. */
export const EXTRA_XP_CAP = 100;

export const NAME_MAX = 24;
export const NOTE_MAX = 280;

const rate = (e: ExtraEntry) =>
  EXTRA_KINDS.find((k) => k.name === e.name && k.unit === e.unit)?.xp ?? CUSTOM_XP[e.unit];

export function extraXpOn(extras: ExtraEntry[], day: string): number {
  let xp = 0;
  for (const e of extras) if (e.day === day) xp += e.amount * rate(e);
  return Math.min(EXTRA_XP_CAP, Math.floor(xp));
}

export function extraXp(extras: ExtraEntry[]): number {
  let xp = 0;
  for (const day of new Set(extras.map((e) => e.day))) xp += extraXpOn(extras, day);
  return xp;
}

/** One line per workout: several sets of the same thing are added up. */
export function summarise(extras: ExtraEntry[], day: string): SharedExtra[] {
  const sum = new Map<string, SharedExtra>();
  for (const e of extras) {
    if (e.day !== day) continue;
    const key = `${e.name}|${e.unit}`;
    const s = sum.get(key);
    if (s) s[1] += e.amount;
    else sum.set(key, [e.name, e.amount, e.unit]);
  }
  return [...sum.values()];
}

export const extraText = ([name, amount, unit]: SharedExtra) =>
  unit === 'reps' ? `${amount} ${name.toLowerCase()}` : `${name.toLowerCase()} ${amount} ${unit}`;

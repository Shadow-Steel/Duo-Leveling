import { ABS_GOAL, PUSHUP_GOAL } from '../config';
import { isCleared, totalsByDay } from '../logic';
import { ExtraEntry, LogEntry, SessionInfo, Stat, STATS, Unit } from '../types';
import { EXERCISES } from './injury';

// Player stats. Training adds points and they never go down. Points are counted in daily quests:
// a plain 20 + 30 day gives one point of Strength, one of Core and one of Discipline.

type Weights = Partial<Record<Stat, number>>;

const PUSHUPS: Weights = { Strength: 1, Stamina: 0.15, Agility: 0.05 };
const ABS: Weights = { Core: 1, Stamina: 0.15, Agility: 0.05 };

/** What a workout trains, read from the name the player gave it. The first match wins. */
const KINDS: { match: RegExp; weights: Weights }[] = [
  { match: /sprint|interval|hiit/i, weights: { Speed: 2.2, Stamina: 0.8, Agility: 0.6, Strength: 0.4 } },
  { match: /skip|jump|rope|ladder|burpee|box(e|ing)|martial|dance|agil/i, weights: { Agility: 2, Stamina: 1.2, Speed: 0.8 } },
  { match: /plank|sit.?up|crunch|leg raise|flutter|dead ?bug|hollow|\babs?\b|core/i, weights: { Core: 1.6, Stamina: 0.2 } },
  { match: /yoga|stretch|mobility|pilates/i, weights: { Agility: 1.6, Core: 0.9, Strength: 0.3 } },
  { match: /\b(run|jog)|running|cycl|bike|swim|walk|row(ing)?\b|hik|treadmill|cardio|football|soccer|basketball|tennis/i, weights: { Stamina: 2, Speed: 0.7, Strength: 0.2 } },
  { match: /push|pull|squat|dip|curl|press|dead ?lift|weight|lunge|chin|bench|bridge|kettle|dumb|barbell|calf/i, weights: { Strength: 1.6, Stamina: 0.2, Core: 0.2 } },
];
const BY_UNIT: Record<Unit, Stat> = { reps: 'Strength', sec: 'Core', min: 'Stamina' };

/** This much of a workout is worth about one daily quest. */
const SESSION: Record<Unit, number> = { reps: 20, sec: 60, min: 20 };
/** A single day can't add more than this to a stat. */
const DAY_CAP = 4;

const kindOf = (name: string) => KINDS.find((k) => k.match.test(name))?.weights;

/** The stats a workout mostly trains, for showing and changing in the form. */
export function guessStats(name: string, unit: Unit): Stat[] {
  const kind = kindOf(name);
  return kind ? STATS.filter((s) => (kind[s] ?? 0) >= 0.8) : [BY_UNIT[unit]];
}

function weightsOf(e: Pick<ExtraEntry, 'name' | 'unit' | 'trains'>): Weights {
  if (e.trains?.length) return Object.fromEntries(e.trains.map((s) => [s, e.trains!.length > 2 ? 1 : 1.5]));
  return kindOf(e.name) ?? { [BY_UNIT[e.unit]]: 1 };
}

/** A guided session is worth about a day and a half of quests, however short the plan made it. */
const sessionWeights = ({ kind, hits }: SessionInfo): Weights =>
  kind === 'run'
    ? { Stamina: 1.4, Speed: 0.7 }
    : kind === 'move'
      ? { Agility: 1.2, Core: 0.3 }
      : { Strength: 1.4, Core: hits.includes('Core') ? 0.7 : 0.2, Stamina: 0.2 };

/** Training points in the order of STATS. */
export function statPoints(logs: LogEntry[], extras: ExtraEntry[], playerId: string): number[] {
  const days = new Map<string, number[]>();
  const add = (day: string, weights: Weights, amount: number) => {
    let sum = days.get(day);
    if (!sum) days.set(day, (sum = STATS.map(() => 0)));
    STATS.forEach((s, i) => (sum[i] += (weights[s] ?? 0) * amount));
  };
  for (const l of logs) {
    if (l.playerId !== playerId) continue;
    add(l.day, (l.swap && EXERCISES[l.swap[0]]?.trains) || PUSHUPS, l.pushups / PUSHUP_GOAL);
    add(l.day, (l.swap && EXERCISES[l.swap[1]]?.trains) || ABS, l.abs / ABS_GOAL);
  }
  for (const e of extras)
    if (e.session) add(e.day, sessionWeights(e.session), 1.5 * e.session.share);
    else add(e.day, weightsOf(e), e.amount / SESSION[e.unit]);
  for (const [d, t] of totalsByDay(logs, playerId)) if (isCleared(t)) add(d, { Discipline: 1 }, 1);
  const out = STATS.map(() => 0);
  for (const sum of days.values()) sum.forEach((n, i) => (out[i] += Math.min(DAY_CAP, n)));
  return out.map((n) => Math.round(n * 10) / 10);
}

/** 0 to 100. Quick at first, slower near the corner: a month is about 20, a year of daily quests about 73. */
export const statValue = (points: number) => 100 * (1 - Math.exp(-((Math.max(0, points) / 250) ** 0.7)));

export type StatLetter = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
export const statLetter = (value: number): StatLetter =>
  value >= 80 ? 'S' : value >= 62 ? 'A' : value >= 45 ? 'B' : value >= 28 ? 'C' : value >= 12 ? 'D' : 'E';

export const HOW: Record<Stat, string> = {
  Strength: 'pushups, squats, pull-ups and weights',
  Speed: 'sprints, intervals and fast runs',
  Agility: 'skipping, ladder drills, burpees and yoga',
  Stamina: 'runs, cycling, swimming and long sets',
  Core: 'sit-ups, planks and leg raises',
  Discipline: 'every day you clear the quest',
};

/** The stat that lags most. Discipline only grows with time, so it is never the answer. */
export function lowestStat(points: number[]): Stat {
  let low = 0;
  STATS.forEach((s, i) => {
    if (s !== 'Discipline' && points[i] < points[low]) low = i;
  });
  return STATS[low];
}

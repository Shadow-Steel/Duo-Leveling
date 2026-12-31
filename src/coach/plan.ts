import { ABS_GOAL, PUSHUP_GOAL } from '../config';
import type { FitData, NumberGoal } from '../fit/data';
import type { Area } from '../fit/exercises';
import { mainGoal, Measures, reached, tidy, valueNow } from '../fit/goals';
import { Session, sessionOn, todaysSession } from '../fit/week';
import { addDays, dayKey, isCleared, parseDay, recoveryDays, since, totalsByDay } from '../logic';
import { daysBetween } from '../season';
import { ExtraEntry, LogEntry, Profile, Stat, Swap, Unit } from '../types';
import { round1, weightNow } from './body';
import { CoachData, Trait } from './data';
import { needsRest, swapFor } from './injury';
import { activityOn } from '../watch/body';
import { emptyWatch, WatchData } from '../watch/data';
import { guessStats, lowestStat, statPoints } from './stats';

// What the coach works out from the player's own logs, and the plan it makes from that. All on this phone.

export interface Facts {
  today: string;
  profile: Profile;
  logs: LogEntry[];
  extras: ExtraEntry[];
  rest: ReadonlySet<string>;
  coach: CoachData;
  fit: FitData;
  watch?: WatchData; // what the watch said, once one is connected
}

export interface Learned {
  id: Trait;
  title: string;
  detail: string;
}

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKS = 6;
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The usual hour of training, from the last weeks of logs. */
function usualHour(f: Facts): number | null {
  const from = addDays(f.today, -WEEKS * 7);
  const hours = new Map<number, Set<string>>();
  const days = new Set<string>();
  for (const l of f.logs) {
    if (l.day < from || l.late) continue;
    const h = new Date(l.at).getHours();
    if (!hours.has(h)) hours.set(h, new Set());
    hours.get(h)!.add(l.day);
    days.add(l.day);
  }
  if (days.size < 5) return null;
  const [h, on] = [...hours].sort((a, b) => b[1].size - a[1].size)[0];
  return on.size * 3 >= days.size ? h : null; // no habit yet
}

/** The weekday this player misses most. */
function hardDay(f: Facts): { day: number; cleared: number; of: number } | null {
  const days = totalsByDay(f.logs, f.profile.id);
  const started = dayKey(new Date(f.profile.createdAt));
  const from = [addDays(f.today, -WEEKS * 7), started].sort()[1];
  if (daysBetween(from, f.today) < 14) return null;
  const weekdays = DAY_NAMES.map((_, day) => ({ day, cleared: 0, of: 0 }));
  for (let d = from; d < f.today; d = addDays(d, 1)) {
    if (f.rest.has(d)) continue;
    const w = weekdays[parseDay(d).getDay()];
    w.of++;
    if (isCleared(days.get(d))) w.cleared++;
  }
  const share = (w: { cleared: number; of: number }) => (w.of ? w.cleared / w.of : 1);
  const [worst, next] = [...weekdays].sort((a, b) => share(a) - share(b));
  return worst.of - worst.cleared >= 2 && share(worst) < share(next) ? worst : null;
}

/** Average pushups and ab reps on the first and the latest cleared days, without recovery days. */
function usualReps(f: Facts) {
  const recovery = recoveryDays(f.logs, f.profile.id);
  const done = [...totalsByDay(f.logs, f.profile.id)]
    .filter(([d, t]) => isCleared(t) && !recovery.has(d) && d < f.today)
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([, t]) => t);
  if (done.length < 5) return null;
  const mean = (list: typeof done) => ({ push: avg(list.map((t) => t.pushups)), abs: avg(list.map((t) => t.abs)) });
  return { first: mean(done.slice(0, 7)), now: mean(done.slice(-7)), grown: done.length >= 14 };
}

/** The player's own extra workout that comes back most. */
function favourite(f: Facts): { name: string; days: number } | null {
  const from = addDays(f.today, -WEEKS * 7);
  const seen = new Map<string, { name: string; days: Set<string> }>();
  for (const e of f.extras) {
    if (e.day < from || e.session) continue;
    const key = e.name.toLowerCase();
    if (!seen.has(key)) seen.set(key, { name: e.name, days: new Set() });
    seen.get(key)!.days.add(e.day);
  }
  const top = [...seen.values()].sort((a, b) => b.days.size - a.days.size)[0];
  return top && top.days.size >= 3 ? { name: top.name, days: top.days.size } : null;
}

/** Positive when recent workouts felt easy, negative when they felt hard. */
const easeOf = (feel: CoachData['feel']) =>
  feel.slice(-5).reduce((n, [, how]) => n + (how === 'Easy' ? 1 : how === 'Hard' ? -1 : 0), 0);

/** Training points as the player's stats show them. The rest of what the coach knows survives a stats reset. */
export const pointsOf = (f: Facts) =>
  statPoints(since(f.logs, f.profile.statsFrom), since(f.extras, f.profile.statsFrom), f.profile.id);

/** Everything the coach has noticed and may use. The player can make it forget any of it. */
export function insights(f: Facts) {
  const keep = <T>(id: Trait, value: T): T | null => (f.coach.forgot.includes(id) ? null : value);
  // Today's answer changes tomorrow's plan, not the one being trained now.
  const felt = f.coach.feel.filter(([d]) => d < f.today);
  const trained = new Set([...f.logs.map((l) => l.day), ...f.extras.map((e) => e.day)]).size;
  return {
    hour: keep('time', usualHour(f)),
    hard: keep('weak', hardDay(f)),
    reps: keep('best', usualReps(f)),
    lowest: keep('stat', trained >= 3 ? lowestStat(pointsOf(f)) : null),
    like: keep('like', favourite(f)),
    ease: keep('feel', felt.length ? { by: easeOf(felt) } : null),
  };
}
export type Insights = ReturnType<typeof insights>;

export function learned(i: Insights): Learned[] {
  const out: Learned[] = [];
  const add = (id: Trait, title: string, detail: string) => out.push({ id, title, detail });
  if (i.hour !== null) add('time', `You usually train around ${i.hour}:00`, 'After that hour I remind you on the plan');
  if (i.hard) add('weak', `${DAY_NAMES[i.hard.day]} is your hardest day`, `You cleared ${i.hard.cleared} of the last ${i.hard.of}`);
  if (i.reps) {
    const now = Math.round(i.reps.now.push);
    const first = Math.round(i.reps.first.push);
    add(
      'best',
      `You do about ${now} pushups a day`,
      i.reps.grown && now > first ? `Up from ${first} when you started` : 'So your target starts from there',
    );
  }
  if (i.lowest) add('stat', `${i.lowest} is your lowest stat`, 'So your extra workouts lean that way');
  if (i.like) add('like', `You like ${i.like.name}`, `On ${plural(i.like.days, 'day')} in the last six weeks`);
  if (i.ease) {
    const by = i.ease.by;
    add(
      'feel',
      by > 0 ? 'Recent workouts felt easy' : by < 0 ? 'Recent workouts felt hard' : 'Your workouts feel about right',
      by > 0 ? 'So I add reps' : by < 0 ? 'So I take reps off' : 'So I keep the target steady',
    );
  }
  return out;
}

export interface Extra {
  stat: Stat;
  name: string;
  unit: Unit;
  amount: number;
  desc?: string;
}

const EXTRAS: Record<Stat, Extra> = {
  Strength: { stat: 'Strength', name: 'Slow squats', unit: 'reps', amount: 15, desc: '3 seconds down each time' },
  Speed: { stat: 'Speed', name: 'Sprints on the spot', unit: 'sec', amount: 80, desc: '4 rounds of 20 seconds' },
  Agility: { stat: 'Agility', name: 'Skipping', unit: 'min', amount: 5, desc: 'With or without a rope' },
  Stamina: { stat: 'Stamina', name: 'Brisk walk or run', unit: 'min', amount: 20 },
  Core: { stat: 'Core', name: 'Plank', unit: 'sec', amount: 90, desc: '3 rounds of 30 seconds' },
  Discipline: { stat: 'Discipline', name: 'Stretching', unit: 'min', amount: 5 },
};

const FOCUS_STAT: Partial<Record<Area, Stat>> = {
  push: 'Strength',
  pull: 'Strength',
  legs: 'Strength',
  core: 'Core',
  run: 'Stamina',
  move: 'Agility',
};

/** The stat the main goal needs most, or the next goal when that one is reached. */
function goalStat(f: Facts): Stat | null {
  const main = mainGoal(f.fit.goals, f.fit.main);
  for (const g of main ? [main, ...f.fit.goals.filter((x) => x !== main)] : []) {
    if (reached(g, measuresOf(f))) continue;
    const stat = g.focus.map((a) => FOCUS_STAT[a]).find(Boolean);
    if (stat) return stat;
  }
  return null;
}

/** The player's own workout for this stat when there is one, otherwise a simple one without equipment. */
function extraFor(stat: Stat, extras: ExtraEntry[]): Extra {
  const own = extras.findLast((e) => !e.session && (e.trains ?? guessStats(e.name, e.unit)).includes(stat));
  return own ? { stat, name: own.name, unit: own.unit, amount: own.amount, desc: own.desc } : EXTRAS[stat];
}

export interface Plan {
  kind: 'normal' | 'recovery' | 'rest';
  pushups: number;
  abs: number;
  swap: Swap | null;
  session: Session | null; // the guided session of today's training plan
  extra: Extra | null; // something short on a day without a session
}

const STEP = 2; // reps added or taken off for each workout that felt easy or hard

export function planFor(f: Facts, i: Insights = insights(f)): Plan {
  const { injury } = f.coach;
  if (needsRest(injury)) return { kind: 'rest', pushups: 0, abs: 0, swap: null, session: null, extra: null };
  const { today, extras, watch = emptyWatch } = f;
  const session = todaysSession(f.fit, { today, injury, extras, watch }) ?? null;
  const swap = swapFor(injury, f.profile.abExercise);
  if (swap) return { kind: 'recovery', pushups: PUSHUP_GOAL, abs: ABS_GOAL, swap, session, extra: null };

  const by = Math.max(-3, Math.min(3, i.ease?.by ?? 0)) * STEP;
  const target = f.fit.goals.find((g): g is NumberGoal => g.kind === 'number' && g.auto === 'pushups')?.to ?? 0;
  const push = i.reps?.now.push ?? PUSHUP_GOAL;
  const abs = i.reps?.now.abs ?? ABS_GOAL;
  // A pushup goal adds a little more than usual each day, never a jump.
  const reach = push < target ? Math.min(STEP, target - push) : 0;

  // Turns between the lowest stat and the one the goals need.
  const wanted = [i.lowest, goalStat(f)].filter((s) => s !== null);
  const stat = wanted[daysBetween('2026-01-01', f.today) % Math.max(1, wanted.length)] ?? 'Stamina';
  return {
    kind: 'normal',
    pushups: Math.max(PUSHUP_GOAL, Math.round(push + by + reach)),
    abs: Math.max(ABS_GOAL, Math.round(abs + by)),
    swap: null,
    session,
    extra: session || sessionOn(extras, today) || activityOn(watch, today, extras) ? null : extraFor(stat, extras),
  };
}

// ---- Goals ----------------------------------------------------------------------------

export const measuresOf = (f: Facts): Measures => ({
  today: f.today,
  playerId: f.profile.id,
  logs: f.logs,
  coach: f.coach,
});

/** How the weight goal is going, at the pace the NHS calls safe. */
export function weightText(f: Facts): string | null {
  const now = weightNow(f.coach);
  const goal = f.fit.goals.find((g): g is NumberGoal => g.kind === 'number' && (g.auto === 'weight' || g.auto === 'lost'));
  if (!now || !goal) return null;
  const change = goal.auto === 'lost' ? valueNow(goal, measuresOf(f)) - goal.to : goal.to - now; // kilos still to go
  const losing = goal.auto === 'lost' ? goal.to > goal.from : goal.to < goal.from;
  const left = round1(losing ? -change : change);
  if (left <= 0) return `You are at your goal of ${tidy(goal.to)} ${goal.unit}. Now we hold it.`;
  if (losing) {
    const [quick, slow] = [Math.ceil(left), Math.ceil(left * 2)];
    return `You weigh ${now} kg, ${left} kg from your goal. At a safe half to one kilo a week, that is about ${quick === slow ? plural(quick, 'week') : `${quick} to ${slow} weeks`}.`;
  }
  return `You weigh ${now} kg, ${left} kg from your goal. Go slowly, eat enough protein and keep training, so most of it is muscle.`;
}

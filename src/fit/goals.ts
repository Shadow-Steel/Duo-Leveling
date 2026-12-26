import { bmiOf, inRange, isAdult, RANGE, round1, weightNow } from '../coach/body';
import type { CoachData } from '../coach/data';
import { uuid } from '../ids';
import { addDays, recoveryDays, totalsByDay, weekStart } from '../logic';
import { daysBetween } from '../season';
import type { LogEntry } from '../types';
import type { DaysGoal, Goal, NumberGoal, StepsGoal } from './data';
import type { Area } from './exercises';

// Goals in the player's own words: reading them, checking the pace, and seeing how far along they are.

/** What the goals that fill in by themselves are measured with. */
export interface Measures {
  today: string;
  playerId: string;
  logs: LogEntry[];
  coach: CoachData;
}

export const tidy = (n: number) => String(round1(n));
/** A decimal typed with a point or a comma, or NaN. */
export const toNumber = (text: string) => (text.trim() ? Number(text.trim().replace(',', '.')) : NaN);

// ---- Reading a goal --------------------------------------------------------------------

const HINTS: Record<Area, RegExp> = {
  pull: /pull|chin.?up|back\b(?! pain| without| hurt)|(?<!in a )\brow|climb(?!.*stair)|posture/,
  push: /push|chest|bench|shoulder|arms|press|dip/,
  legs: /leg|squat|jump|glute|knee|football|soccer|hik|stair|ski|lunge/,
  core: /core|back pain|abs\b|sit-?up|plank|stomach|belly|six.?pack|pull-?up|handstand/,
  run: /run|jog|\bkm\b|\d+k\b|tired|breath|football|soccer|walk|cardio|stamina|weigh|lose (?!my b)|slim|stair|cycl|bike|swim|hik|marathon|energy|fit\b/,
  rest: /sleep|recover|stress|relax/,
  move: /stretch|pain(?!t)|split|toes|flexib|mobil|yoga|stiff|posture/,
};

export interface Read {
  kind: Goal['kind'];
  from: string;
  to: string;
  unit: string;
  perWeek: number;
  steps: string[];
  focus: Area[];
}

const PUSHUPS_A_DAY = 'push-ups in a day';

/** A first guess at how to measure a goal and what to train for it. The player can change all of it. */
export function readGoal(text: string): Read {
  const s = text.toLowerCase().replace(/(\d),(\d)/g, '$1.$2');
  const out: Read = {
    kind: 'steps',
    from: '',
    to: '',
    unit: '',
    perWeek: 3,
    steps: ['', '', ''],
    focus: (Object.keys(HINTS) as Area[]).filter((k) => HINTS[k].test(s)).slice(0, 3),
  };
  if (/strong|muscle|strength/.test(s) && !out.focus.length) out.focus = ['push', 'pull', 'legs'];
  const number = (to: string, unit: string, from = '') => Object.assign(out, { kind: 'number', to, unit, from });

  const weekly = s.match(/(\d+|once|twice)\s*(?:x|times|days|nights|sessions)?\s*(?:a|per|every)\s*week/);
  const amount = s.match(
    /(\d+(?:\.\d+)?)\s*-?\s*(kg|kilos?|km|kilomet\w+|k\b|min\w*|sec\w*|hours?|pull-?\s?ups?|push-?\s?ups?|sit-?\s?ups?|chin-?\s?ups?|squats?|burpees?|dips?|steps?|reps?|cm\b|m\b|met\w+)?/,
  );
  const inMinutes = s.match(/in (?:under |less than |about )?(\d+(?:\.\d+)?)\s*min/);
  if (weekly) {
    out.kind = 'days';
    out.perWeek = Math.max(1, Math.min(7, { once: 1, twice: 2 }[weekly[1]] ?? Number(weekly[1])));
  } else if (amount && /^push/.test(amount[2] ?? '') && /\bday\b|daily/.test(s)) number(amount[1], PUSHUPS_A_DAY);
  else if (/(every|each|a|per) (day|night|morning|evening)\b|daily/.test(s)) {
    out.kind = 'days';
    out.perWeek = 7;
  } else if (inMinutes && /\d\s*k/.test(s)) number(inMinutes[1], 'minutes');
  else if (/lose|drop/.test(s) && /weight|kg|kilo/.test(s)) number(amount?.[1] ?? '', 'kg lost', '0');
  else if (amount) {
    const u = amount[2] ?? '';
    number(
      amount[1],
      /^k(m|\b|ilom)/.test(u)
        ? 'km'
        : /^k/.test(u)
          ? 'kg'
          : /^hour/.test(u)
            ? 'hours'
            : /^min/.test(u)
              ? 'minutes'
              : /^sec/.test(u)
                ? 'seconds'
                : /^m(et|$)/.test(u)
                  ? 'metres'
                  : u.replace(/([a-z])-?\s?ups?$/, '$1-ups') || 'reps',
    );
  }
  return out;
}

// ---- Writing a goal --------------------------------------------------------------------

/** A goal while it is being written, with every number still as typed. */
export interface Draft extends Read {
  id?: string;
  text: string;
  why: string;
  date: string; // '' for none
  main: boolean;
  watch: boolean; // let the watch fill it in
  seen: string | null; // the text that was read last, so a change is read again
}

export const newDraft = (today: string, first: boolean): Draft => ({
  ...readGoal(''),
  text: '',
  why: '',
  date: addDays(today, 84),
  main: first,
  watch: false,
  seen: null,
});

export const draftOf = (g: Goal, main: boolean): Draft => ({
  ...readGoal(''),
  id: g.id,
  text: g.text,
  why: g.why ?? '',
  date: g.date ?? '',
  main,
  watch: g.kind === 'number' ? g.auto === 'watch' : g.kind === 'days' && !!g.watch,
  seen: g.text,
  focus: g.focus,
  kind: g.kind,
  ...(g.kind === 'number'
    ? { from: tidy(g.from), to: tidy(g.to), unit: g.unit }
    : g.kind === 'days'
      ? { perWeek: g.perWeek }
      : { steps: g.steps.map((s) => s.text) }),
});

/** Whether this step of the four is filled in. */
export function complete(d: Draft, step: number, today: string): boolean {
  if (step === 1) return d.text.trim().length > 2;
  if (step === 2) {
    const [from, to] = [toNumber(d.from), toNumber(d.to)];
    if (d.kind === 'number') return Number.isFinite(from) && Number.isFinite(to) && from !== to;
    return d.kind === 'days' || d.steps.some((s) => s.trim());
  }
  if (step === 3) return !d.date || d.date > today;
  return d.focus.length > 0;
}

/** Does this goal ask the body to weigh less or more? */
export const isBodyWeight = (d: Pick<Draft, 'kind' | 'unit' | 'text'>) =>
  d.kind === 'number' && /kg/.test(d.unit) && (/lost/.test(d.unit) || /weigh|lose|gain/i.test(d.text));

const LOWEST_BMI = 18.5;
const HIGHEST_BMI = 30;

export interface Refusal {
  text: string;
  body?: true; // saving the numbers under Body solves it
}

/** Weight goals are for adults, and end at a healthy weight. Returns why this one can't be saved. */
export function refuseWeight(d: Draft, c: CoachData, today: string): Refusal | null {
  if (!isBodyWeight(d)) return null;
  const now = weightNow(c);
  if (!now || !c.height || !c.age)
    return { text: 'Save your weight, height and age first, so I can check that this goal is healthy for you.', body: true };
  if (!isAdult(c, today)) return { text: 'Weight goals are for adults. Talk to a parent or a clinic first.' };
  const lost = /lost/.test(d.unit);
  const target = lost ? now - toNumber(d.to) : toNumber(d.to);
  if (!inRange(target, RANGE.weight)) return { text: 'Check the numbers. The app coaches weights from 30 to 250 kg.' };
  const square = (c.height / 100) ** 2;
  if (target < now && bmiOf(target, c.height) < LOWEST_BMI)
    return { text: `${tidy(target)} kg would be underweight for your height. The lowest healthy goal is ${Math.ceil(LOWEST_BMI * square)} kg.` };
  if (target > now && bmiOf(target, c.height) > HIGHEST_BMI)
    return { text: `Gaining to ${tidy(target)} kg isn't a healthy goal for your height. The highest I can coach is ${Math.floor(HIGHEST_BMI * square)} kg.` };
  return null;
}

export const weeksUntil = (day: string, today: string) => daysBetween(today, day) / 7;

export interface Pace {
  ok: boolean;
  text: string;
  weight: boolean;
  date: string; // a date that is kind to the body
}

/**
 * Is the date kind to the body? Body weight changes by 1 kg a week at most (NHS), lifted weights by about 3 percent,
 * a first 5 km takes about 9 weeks, and everything else grows by about 10 percent a week.
 */
export function paceOf(d: Draft, today: string): Pace | null {
  if (d.kind !== 'number' || !d.date) return null;
  const [a, b] = [toNumber(d.from), toNumber(d.to)];
  const diff = Math.abs(b - a);
  if (!(diff > 0)) return null;
  const weeks = weeksUntil(d.date, today);
  const weight = isBodyWeight(d);
  const grow = (from: number, to: number, share: number) =>
    Math.log(to / Math.max(from, to * 0.2)) / Math.log(1 + share);
  const need = weight
    ? diff
    : d.unit === 'km' && b > a && b <= 5
      ? 9
      : b > a
        ? grow(a, b, /kg/.test(d.unit) ? 0.03 : 0.1)
        : grow(b, a, 0.03); // getting faster
  const each = diff / Math.max(weeks, 0.1);
  const unit = d.unit || 'steps';
  const one = unit.replace(/^(.*-up|rep|minute|second|metre|squat|hour)s\b/, '$1');
  const text =
    each >= 0.95
      ? `About ${tidy(each)} ${unit} a week.`
      : `About 1 ${one} every ${1 / each < 2.1 ? `${Math.round(7 / each)} days` : `${Math.round(1 / each)} weeks`}.`;
  const kind = Math.ceil(need + (weight ? diff * 0.35 : 1)) * 7;
  return { ok: weeks >= need - 0.2, text, weight, date: addDays(today, kind) };
}

/** Turns a finished draft into a goal, keeping what was already reached. */
export function goalFrom(d: Draft, old: Goal | undefined, today: string): Goal {
  const base = {
    id: old?.id ?? uuid(),
    text: d.text.trim(),
    focus: d.focus,
    since: old?.since ?? today,
    ...(d.why.trim() ? { why: d.why.trim() } : {}),
    ...(d.date ? { date: d.date } : {}),
  };
  if (d.kind === 'days') {
    const { did = [], not } = old?.kind === 'days' ? old : {};
    return {
      ...base,
      kind: 'days',
      perWeek: d.perWeek,
      did,
      ...(d.watch ? { watch: true as const, ...(not ? { not } : {}) } : {}),
    } satisfies DaysGoal;
  }
  if (d.kind === 'steps') {
    const before = old?.kind === 'steps' ? old.steps : [];
    const steps = d.steps
      .map((s) => s.trim())
      .filter(Boolean)
      .map((text) => before.find((s) => s.text === text) ?? { text, done: false });
    return { ...base, kind: 'steps', steps } satisfies StepsGoal;
  }
  const from = toNumber(d.from);
  const unit = d.unit.trim();
  const auto: NumberGoal['auto'] =
    unit === PUSHUPS_A_DAY
      ? 'pushups'
      : isBodyWeight(d)
        ? /lost/.test(unit)
          ? 'lost'
          : 'weight'
        : d.watch
          ? 'watch'
          : undefined;
  const same = old?.kind === 'number' && old.from === from && old.unit === unit;
  return {
    ...base,
    kind: 'number',
    unit,
    from,
    to: toNumber(d.to),
    log: same ? old.log : [[today, from]],
    ...(auto ? { auto } : {}),
  } satisfies NumberGoal;
}

// ---- How far along ----------------------------------------------------------------------

/** The measurements of a goal over time, starting from where it began. */
export function historyOf(g: NumberGoal, m: Measures): [day: string, value: number][] {
  if (g.auto === 'weight' || g.auto === 'lost') {
    const since = m.coach.weights.filter(([d]) => d >= g.since);
    const before = m.coach.weights.findLast(([d]) => d < g.since)?.[1] ?? since[0]?.[1] ?? 0;
    const values = since.map(([d, kg]): [string, number] => [d, g.auto === 'weight' ? kg : round1(before - kg)]);
    return values[0]?.[0] === g.since ? values : [[g.since, g.from], ...values];
  }
  if (g.auto === 'pushups') {
    // The best day of each week, so a rest day never looks like a step back.
    const recovery = recoveryDays(m.logs, m.playerId);
    const best = new Map<string, number>();
    for (const [d, t] of totalsByDay(m.logs, m.playerId)) {
      if (d < g.since || d > m.today || recovery.has(d)) continue;
      const week = weekStart(d);
      best.set(week, Math.max(best.get(week) ?? 0, t.pushups));
    }
    const weeks = [...best].sort((a, b) => (a[0] < b[0] ? -1 : 1));
    return [[g.since, g.from], ...weeks.map(([w, n]): [string, number] => [w < g.since ? g.since : w, n])];
  }
  return g.log.length ? g.log : [[g.since, g.from]];
}

/** Pushup goals count the best day of the last two weeks, so one light day doesn't undo them. */
export function valueNow(g: NumberGoal, m: Measures): number {
  if (g.auto !== 'pushups') return historyOf(g, m).at(-1)![1];
  const recovery = recoveryDays(m.logs, m.playerId);
  let best = g.from;
  for (const [d, t] of totalsByDay(m.logs, m.playerId))
    if (d >= addDays(m.today, -13) && d <= m.today && !recovery.has(d)) best = Math.max(best, t.pushups);
  return best;
}

export const doneThisWeek = (g: DaysGoal, today: string) =>
  g.did.filter((d) => d >= weekStart(today) && d <= today).length;

/** 0 to 100. */
export function goalShare(g: Goal, m: Measures): number {
  const share =
    g.kind === 'number'
      ? (valueNow(g, m) - g.from) / (g.to - g.from || 1)
      : g.kind === 'days'
        ? doneThisWeek(g, m.today) / g.perWeek
        : g.steps.filter((s) => s.done).length / (g.steps.length || 1);
  return Math.round(100 * Math.max(0, Math.min(1, share)));
}

/** A weekly goal is never finished: it starts again on Monday. */
export const reached = (g: Goal, m: Measures) => g.kind !== 'days' && goalShare(g, m) >= 100;

/** "2 of 5 pull-ups", or "82.5 kg, goal 78" on the way down. */
export const numberText = (g: NumberGoal, now: number) =>
  g.to < g.from ? `${tidy(now)} ${g.unit}, goal ${tidy(g.to)}` : `${tidy(now)} of ${tidy(g.to)} ${g.unit}`;

export function stateText(g: Goal, m: Measures): string {
  if (reached(g, m)) return 'Reached';
  if (g.kind === 'number') return numberText(g, valueNow(g, m));
  if (g.kind === 'days') return `${Math.min(g.perWeek, doneThisWeek(g, m.today))} of ${g.perWeek} this week`;
  return `${g.steps.filter((s) => s.done).length} of ${g.steps.length} steps`;
}

/** Where a goal with a number and a date should be by now. */
export function expected(g: NumberGoal, today: string): number | null {
  if (!g.date) return null;
  const all = daysBetween(g.since, g.date);
  if (all <= 0) return g.to;
  return g.from + ((g.to - g.from) * Math.min(all, daysBetween(g.since, today))) / all;
}

export function onTrack(g: Goal, m: Measures): boolean | null {
  if (g.kind !== 'number' || reached(g, m)) return null;
  const want = expected(g, m.today);
  if (want === null) return null;
  return (valueNow(g, m) - want) * Math.sign(g.to - g.from) >= -Math.abs(g.to - g.from) * 0.03;
}

export const mainGoal = (goals: Goal[], main: string | null) => goals.find((g) => g.id === main) ?? goals[0];

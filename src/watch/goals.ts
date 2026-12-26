import type { CoachData } from '../coach/data';
import { round1, withWeight } from '../coach/body';
import type { DaysGoal, FitData, Goal, NumberGoal } from '../fit/data';
import { addDays, weekStart } from '../logic';
import type { ExtraEntry } from '../types';
import { Activity, Kind, Phone, Reading, SPORT_NAMES, WatchData } from './data';

// Which goals the watch can fill in, and filling them in.

const KIND_WORDS: [Kind, RegExp][] = [
  ['swim', /swim|swum/],
  ['ride', /cycl|bik|\brid(e|ing)\b/],
  ['run', /\brun|\bjog|marathon/],
  ['walk', /walk|hik/],
];
const kindIn = (s: string) => KIND_WORDS.find(([, r]) => r.test(s))?.[0];
/** "10,000" and "10 000" are ten thousand. */
const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/(\d)[ ,.](\d{3})(?!\d)/g, '$1$2')
    .replace(/(\d),(\d)/g, '$1.$2');

// ---- One day or one step ---------------------------------------------------------------

/** What a day has to show for "Sleep 7 hours, 5 nights a week" or "Walk 30 minutes". */
export interface Rule {
  what: 'sleep' | 'steps' | 'train' | Kind;
  name?: string; // a sport, by the name the watch gives it
  least?: number; // minutes asleep, or steps
  km?: number;
  min?: number;
  within?: number; // minutes at most, for "5 km in 30 minutes"
}

const HEALTHY_SLEEP = 420;
const DAILY_STEPS = 8000;

export function ruleOf(text: string): Rule | null {
  const s = plain(text);
  const number = (r: RegExp) => {
    const n = s.match(r)?.[1];
    return n === undefined ? undefined : Number(n);
  };
  const hours = number(/(\d+(?:\.\d+)?)\s*-?\s*h(?:ours?|rs?)?\b/);
  if (/sleep/.test(s)) return { what: 'sleep', least: hours ? hours * 60 : HEALTHY_SLEEP };
  const steps = number(/(\d+)\s*(?:daily )?steps/);
  if (steps !== undefined || /\bsteps\b/.test(s)) return { what: 'steps', least: steps ?? DAILY_STEPS };
  const km = number(/(\d+(?:\.\d+)?)\s*-?\s*(?:km\b|kilomet|k\b)/);
  const min = number(/(\d+)\s*-?\s*min/) ?? (hours && hours * 60);
  const fast = km && min && /\b(in|within|under|below|less than)\b/.test(s);
  const amount = { ...(km ? { km } : {}), ...(fast ? { within: min } : min ? { min } : {}) };
  const kind = kindIn(s) ?? (km ? 'run' : undefined);
  if (kind) return { what: kind, ...amount };
  const name = SPORT_NAMES.find((n) => new RegExp(`\\b${n}`).test(s)) ?? (/soccer/.test(s) ? 'football' : undefined);
  if (name) return { what: 'sport', name, ...amount };
  return /\btrain|work ?out|exercis/.test(s) ? { what: 'train', ...amount } : null;
}

const NEEDS = (r: Rule): Reading => (r.what === 'sleep' || r.what === 'steps' ? r.what : 'work');
const SOME = 10; // minutes that count when the goal names none
const CLOSE = 0.98; // watches measure 4.95 km for a race of 5

const matches = (a: Activity, r: Rule) =>
  r.name
    ? a.name.toLowerCase() === r.name
    : r.what === 'train'
      ? a.kind !== 'walk'
      : a.kind === r.what || (r.what === 'walk' && a.name === 'Hiking');

export function metOn(r: Rule, day: string, w: WatchData, extras: ExtraEntry[]): boolean {
  const d = w.days[day];
  if (r.what === 'sleep') return (d?.sleep ?? 0) >= r.least!;
  if (r.what === 'steps') return (d?.steps ?? 0) >= r.least!;
  const enough = (min: number, km = 0) =>
    r.km
      ? km >= r.km * CLOSE && (!r.within || (min * r.km) / km <= r.within + 0.5)
      : min >= (r.min ?? (r.what === 'train' ? 20 : SOME));
  if (w.activities.some((a) => a.day === day && matches(a, r) && enough(a.min, a.km))) return true;
  // A guided session counts too, whether or not the watch saw it.
  return extras.some(
    ({ day: on, amount, session: s }) =>
      on === day && !!s && s.share >= 0.5 && (r.what === 'train' || r.what === s.kind) && enough(amount),
  );
}

// ---- Numbers ---------------------------------------------------------------------------

type Gauge = { what: 'steps' | 'sleep' } | { what: Kind; per: 'time' | 'week'; unit: number };

/** What the watch measures for a goal with a number, if anything. */
export function gaugeOf(g: { text: string; unit: string }): Gauge | null {
  const s = plain(g.text);
  if (/step/.test(g.unit)) return { what: 'steps' };
  if (/hour/.test(g.unit) && /sleep/.test(s)) return { what: 'sleep' };
  const unit = /^k(m|ilom)/i.test(g.unit.trim()) ? 1 : /^m(et|$)/i.test(g.unit.trim()) ? 1000 : 0;
  if (!unit) return null;
  return { what: kindIn(s) ?? 'run', per: /(a|per|every|each) week|weekly/.test(s) ? 'week' : 'time', unit };
}

/** The value of that measure on a day: the day's best, or what the week or the last nights add up to. */
function measure(g: Gauge, day: string, w: WatchData): number | undefined {
  if (g.what === 'steps') return w.days[day]?.steps;
  if (g.what === 'sleep') {
    const nights = Array.from({ length: 7 }, (_, i) => w.days[addDays(day, -i)]?.sleep).filter((n) => n !== undefined);
    return w.days[day]?.sleep === undefined || nights.length < 4
      ? undefined
      : round1(nights.reduce((a, b) => a + b, 0) / nights.length / 60);
  }
  if (!('per' in g)) return undefined;
  const from = g.per === 'week' ? weekStart(day) : day;
  const km = w.activities.filter((a) => a.day >= from && a.day <= day && matches(a, g) && a.km).map((a) => a.km!);
  if (!km.length) return undefined;
  return round1((g.per === 'week' ? km.reduce((a, b) => a + b, 0) : Math.max(...km)) * g.unit);
}

/** Can a goal like this fill in by itself? An iPhone's shortcut brings no distances. */
export function canFill(g: { kind: Goal['kind']; text: string; unit?: string }, w: WatchData, phone: Phone): boolean {
  if (!w.brand) return false;
  if (g.kind === 'number') {
    const gauge = gaugeOf({ text: g.text, unit: g.unit ?? '' });
    if (!gauge) return false;
    return 'per' in gauge ? phone === 'android' && w.on.includes('work') : w.on.includes(gauge.what as Reading);
  }
  const rule = g.kind === 'days' ? ruleOf(g.text) : null;
  return !!rule && w.on.includes(NEEDS(rule)) && !(rule.km && phone === 'iphone');
}

/** Does the watch fill this goal in right now? */
export const isFilled = (g: Goal, w: WatchData): boolean =>
  !!w.brand &&
  (g.kind === 'number'
    ? g.auto === 'watch' || ((g.auto === 'weight' || g.auto === 'lost') && Object.keys(w.weighed).length > 0)
    : g.kind === 'days' && !!g.watch);

// ---- Filling in ------------------------------------------------------------------------

const BACK = 14; // days to look back, for numbers that arrive late

function fillNumber(g: NumberGoal, w: WatchData, today: string): NumberGoal {
  const gauge = gaugeOf(g);
  if (!gauge) return g;
  const up = g.to >= g.from ? 1 : -1;
  let { log } = g;
  const [last] = log[log.length - 1] ?? [g.since];
  for (let d = [g.since, last, addDays(today, -BACK)].sort()[2]; d <= today; d = addDays(d, 1)) {
    const v = measure(gauge, d, w);
    if (v === undefined) continue;
    const now = log[log.length - 1]?.[1] ?? g.from;
    // The best run so far stays, however short the next one is. Sleep goes up and down.
    if (gauge.what === 'sleep' ? Math.abs(v - now) < 0.1 : (v - now) * up <= 0) continue;
    log = [...log.filter(([on], i) => !i || on !== d), [d, v]];
  }
  return log === g.log ? g : { ...g, log };
}

function fillDays(g: DaysGoal, w: WatchData, extras: ExtraEntry[], today: string): DaysGoal {
  const rule = ruleOf(g.text);
  if (!rule) return g;
  const more: string[] = [];
  for (let d = [g.since, addDays(today, -BACK)].sort()[1]; d <= today; d = addDays(d, 1))
    if (!g.did.includes(d) && !g.not?.includes(d) && metOn(rule, d, w, extras)) more.push(d);
  return more.length ? { ...g, did: [...g.did, ...more].sort() } : g;
}

/** Only a step that says how much can be seen by a watch: "Walk 30 minutes", not "Buy shoes". */
const stepRule = (text: string) => {
  const r = ruleOf(text);
  return r && (r.km || r.min || (/\d/.test(text) && r.least)) ? r : null;
};

export function fillGoals(f: FitData, w: WatchData, extras: ExtraEntry[], today: string): Partial<FitData> {
  if (!w.brand) return {};
  const goals = f.goals.map((g): Goal => {
    if (g.kind === 'number') return g.auto === 'watch' ? fillNumber(g, w, today) : g;
    if (g.kind === 'days') return g.watch ? fillDays(g, w, extras, today) : g;
    const steps = g.steps.map((s) => {
      const rule = !s.done && !s.seen && stepRule(s.text);
      if (!rule) return s;
      for (let d = [g.since, addDays(today, -BACK)].sort()[1]; d <= today; d = addDays(d, 1))
        if (metOn(rule, d, w, [])) return { ...s, done: true, seen: d };
      return s;
    });
    return steps.some((s, i) => s !== g.steps[i]) ? { ...g, steps } : g;
  });
  return goals.some((g, i) => g !== f.goals[i]) ? { goals } : {};
}

/** Brings weights from a scale over to the Body page. One that was typed, changed or removed by hand stays that way. */
export function fillWeight(
  c: CoachData,
  w: WatchData,
  weights: Record<string, number>,
): { weights: CoachData['weights']; weighed: WatchData['weighed'] } | null {
  let next = c;
  const weighed = { ...w.weighed };
  for (const [day, raw] of Object.entries(weights)) {
    const kg = round1(raw);
    const before = weighed[day];
    const now = next.weights.find(([d]) => d === day)?.[1];
    if (!(kg >= 30 && kg <= 250) || before === kg || now !== before) continue;
    next = { ...next, weights: withWeight(next, day, kg) };
    weighed[day] = kg;
  }
  return next === c ? null : { weights: next.weights, weighed };
}

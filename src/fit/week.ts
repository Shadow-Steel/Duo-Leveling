import { Injury, needsRest, spares } from '../coach/injury';
import { addDays, parseDay, weekStart } from '../logic';
import type { ExtraEntry, SessionInfo } from '../types';
import { bodyOn, isCardio, isTraining, sameAs, trainedWith } from '../watch/body';
import { Activity, emptyWatch, WatchData } from '../watch/data';
import type { FitData, Level, Place } from './data';
import {
  Area,
  AREA_NAMES,
  asksWeight,
  EXERCISE_IDS,
  ExerciseId,
  EXERCISES,
  isExercise,
  isLift,
  Kit,
  KIT,
  LIFT_AREAS,
  LiftArea,
  MUSCLES,
  Muscle,
  POOL,
  setupFor,
} from './exercises';
import { mainGoal, tidy } from './goals';

// The training week. It follows the main goal, the days and minutes the player has, and what they own.

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const LONG_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** 0 is Monday. */
export const weekday = (day: string) => (parseDay(day).getDay() + 6) % 7;

/** What the plan depends on beside the player's own choices. */
export interface Context {
  today: string;
  injury: Injury | null;
  extras: ExtraEntry[];
  watch?: WatchData;
}

/** One exercise as it is shown and trained: from the guides, or the player's own. */
export interface Move {
  slot: string; // what the plan chose, before any swap
  key: string; // what it is now, or nothing for one the player typed in
  id?: ExerciseId; // has a guide
  name: string;
  area: LiftArea;
  detail: string; // the muscles, or the player's own equipment
  hits: Muscle[];
  reps: number;
  hold?: true;
  sides?: true;
  link?: string;
}

export interface Part {
  kind: 'walk' | 'run' | 'stretch';
  name: string;
  seconds: number;
  how?: string;
}

export interface Session {
  day: number; // weekday, 0 is Monday
  kind: 'lift' | 'run' | 'move';
  name: string;
  minutes: number;
  moves: Move[]; // lift
  parts: Part[]; // run and move
  areas: Area[];
  cut?: Activity; // the cardio from this week that made this run shorter
}

// ---- Exercises -------------------------------------------------------------------------

export const placeOf = (f: FitData, day: number): Place => f.places.find((p) => p.id === f.at[day]) ?? f.places[0];

const areaMuscles: Record<LiftArea, Muscle[]> = {
  push: ['Chest', 'Shoulders', 'Arms'],
  pull: ['Back', 'Arms'],
  legs: ['Legs'],
  core: ['Core'],
};

/** An exercise by id: one of the guides, or the player's own. */
export function moveOf(f: FitData, slot: string, id = slot): Move {
  if (isExercise(id)) {
    const { name, area, muscles, hits, reps, hold, sides } = EXERCISES[id];
    return { slot, key: id, id, name, area, detail: muscles, hits, reps, hold, sides };
  }
  const own = f.own.find((o) => o.id === id);
  const area = own?.area ?? 'core';
  return { slot, key: id, name: own?.name ?? 'Your exercise', area, detail: own?.kit ?? '', hits: areaMuscles[area], reps: 10 };
}

const areaOf = (f: FitData, id: string): LiftArea => (isExercise(id) ? EXERCISES[id].area : moveOf(f, id).area);

/** The same, after the player's swaps. `ok` hears what it was swapped for: nothing means one the player typed in. */
export function swapped(f: FitData, slot: string, ok: (id: string) => boolean = () => true): Move {
  const s = f.swaps[slot];
  if (!s || !ok('to' in s ? s.to : '')) return moveOf(f, slot);
  if ('to' in s) return moveOf(f, slot, s.to);
  const area = areaOf(f, slot);
  return { slot, key: '', name: s.name, area, detail: AREA_NAMES[area], hits: areaMuscles[area], reps: 10, link: s.link };
}

/** Everything for this area that can be done at this place, and with this injury. */
export function choices(f: FitData, area: LiftArea, place: Place, injury: Injury | null): string[] {
  // Nobody knows how the player's own exercises load a sore spot, so they wait until it has healed.
  const own = injury ? [] : f.own.filter((o) => o.area === area && o.place === place.id).map((o) => o.id);
  return [
    ...own,
    ...POOL[area].filter((id) => setupFor(id, place.kit) !== null && spares(injury, EXERCISES[id].strain)),
  ];
}

export const possibleAt = (p: Place) => LIFT_AREAS.flatMap((a) => POOL[a].filter((id) => setupFor(id, p.kit) !== null));

const usesKit = (id: string) => !isExercise(id) || !!EXERCISES[id].needs;
const isSquat = (id: string) => isExercise(id) && !!EXERCISES[id].squat;

/** The exercise a goal names, such as "10 pull-ups in a row". */
export const namedIn = (text: string) =>
  EXERCISE_IDS.find((id) =>
    new RegExp(EXERCISES[id].name.toLowerCase().replace(/[- ]/g, '[- ]?')).test(text.toLowerCase()),
  );

const SIZE = { 15: 3, 25: 4, 40: 5 };
const listOf = (names: string[]) =>
  names.length < 2 ? names.join() : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1].toLowerCase()}`;

function lift(f: FitData, turn: number, strong: LiftArea[], day: number, injury: Injury | null): Session | null {
  const place = placeOf(f, day);
  const goal = mainGoal(f.goals, f.main);
  const turned = <T>(list: T[]) => list.map((_, i) => list[(i + turn) % list.length]);
  // Two strong areas come first every time; three or more take turns, and so does a week without any.
  const lead: LiftArea[] = strong.length
    ? strong.length > 2
      ? turned(strong)
      : strong
    : turned(goal?.focus.includes('run') ? ['legs', 'core', 'push', 'pull'] : ['push', 'pull', 'legs', 'core']);
  const others = turned((['legs', 'push', 'pull', 'core'] as LiftArea[]).filter((a) => !lead.includes(a)));
  const order = strong.length
    ? [lead[0], lead[1] ?? others[0], lead[2] ?? lead[0], ...others, ...lead, ...lead]
    : [...lead, ...lead];
  const named = goal && namedIn(goal.text);

  const list: string[] = [];
  for (const area of order) {
    if (list.length >= SIZE[f.minutes]) break;
    const free = choices(f, area, place, injury).filter(
      (id) => !list.includes(id) && !(isSquat(id) && list.some(isSquat)),
    );
    const withKit = free.filter(usesKit);
    const from = withKit.length ? withKit : free;
    if (!from.length) continue;
    const favourite = !list.length && from.find((id) => id === named);
    list.push(favourite || from[(strong.length && !list.length ? 0 : turn) % from.length]);
  }
  if (list.length < 2) return null; // not enough is left for a session
  // A swap counts where it can be done, and never puts an exercise into the session twice.
  const taken = [...list];
  const used = list.map((id) =>
    swapped(f, id, (to) => {
      // Nobody knows how an exercise the player typed in loads a sore spot.
      const ok = to ? !taken.includes(to) && choices(f, areaOf(f, id), place, injury).includes(to) : !injury;
      if (ok) taken.push(to);
      return ok;
    }),
  );
  const areas = [...new Set(used.map((m) => m.area))];
  return {
    day,
    kind: 'lift',
    name: listOf(areas.slice(0, 2).map((a) => AREA_NAMES[a])),
    minutes: f.minutes,
    moves: used,
    parts: [],
    areas,
  };
}

// ---- Running ---------------------------------------------------------------------------

// From the first minute to half an hour without a break, following the NHS plan "Couch to 5K".
const RUNS: { set: number[]; times: number }[] = [
  { set: [60, 90], times: 8 },
  { set: [90, 120], times: 6 },
  { set: [90, 90, 180, 180], times: 2 },
  { set: [180, 90, 300, 150, 180, 90, 300], times: 1 },
  { set: [300, 180, 300, 180, 300], times: 1 },
  { set: [480, 300, 480], times: 1 },
  { set: [600, 180, 600], times: 1 },
  { set: [1500], times: 1 },
  { set: [1680], times: 1 },
  { set: [1800], times: 1 },
];
const STEADY = 7; // from here on there are no walking breaks
const RUNS_A_STAGE = 3;
const RUN_STRAIN = { Knee: 3, Ankle: 3, Hip: 2, Chest: 2, 'Lower back': 1, 'Upper back': 1 };

/** Every three runs that were not too hard lead to the next stage. An easy one counts double. */
export function runStage(f: FitData, extras: ExtraEntry[]): number {
  const already = f.goals.some(
    (g) => g.kind === 'number' && g.unit === 'km' && g.focus.includes('run') && (g.log.at(-1)?.[1] ?? g.from) >= 3,
  );
  let points = 0;
  for (const { session: s } of extras)
    if (s?.kind === 'run' && s.share >= 1 && s.felt !== 'Hard') points += s.felt === 'Easy' ? 2 : 1;
  return Math.min(RUNS.length - 1, (already ? STEADY : 0) + Math.floor(points / RUNS_A_STAGE));
}

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.round(s % 60))).padStart(2, '0')}`;
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

/** The running part of a stage, cut down when there is less time or energy. Even positions run, odd ones walk. */
function intervals(stage: number, most: number): number[] {
  const { set, times } = RUNS[stage];
  if (set.length === 1) return [Math.min(set[0], most)];
  const all = Array.from({ length: times }, () => set).flat();
  if (sum(all) <= most) return all;
  const list: number[] = [];
  for (let i = 0; i < all.length; i += 2) {
    const walk = i ? all[i - 1] : 0;
    const left = Math.floor((most - sum(list) - walk) / 30) * 30;
    if (left < 60) break;
    if (i) list.push(walk);
    list.push(Math.min(all[i], left));
    if (left < all[i]) break;
  }
  return list;
}

function run(f: FitData, day: number, trained: ExtraEntry[], level: Level | null, cut?: Activity): Session {
  const stage = runStage(f, trained);
  const { set, times } = RUNS[stage];
  const short = f.minutes === 15;
  const usual = Math.min(short ? 600 : Infinity, sum(set) * times);
  const list = intervals(stage, level === 'less' || cut ? Math.max(420, usual * 0.67) : usual);
  const walk = short ? 150 : 300;
  const parts: Part[] = [
    { kind: 'walk', name: 'Warm-up walk', seconds: walk },
    ...list.map((seconds, i): Part => ({ kind: i % 2 ? 'walk' : 'run', name: i % 2 ? 'Walk' : 'Run', seconds })),
    { kind: 'walk', name: 'Cool-down walk', seconds: walk },
  ];
  return {
    day,
    kind: 'run',
    name: stage >= STEADY ? 'Easy run' : 'Run and walk',
    minutes: Math.round(sum(parts.map((p) => p.seconds)) / 60),
    moves: [],
    parts,
    areas: ['run'],
    ...(cut ? { cut } : {}),
  };
}

/** Football or a ride this week is cardio too, so the next planned run is shorter. By the day of that run. */
function cuts(runDays: number[], { today, extras, watch }: Context, trained: ExtraEntry[]): Map<number, Activity> {
  const out = new Map<number, Activity>();
  const monday = weekStart(today);
  for (const a of watch?.activities ?? []) {
    if (a.day < monday || a.day > today || !isTraining(a) || !isCardio(a) || sameAs(a, extras)) continue;
    const day = weekday(a.day);
    // A run on the day of a planned one is that run.
    if (a.kind === 'run' && runDays.includes(day)) continue;
    const before = sessionOn(trained, a.day, 'run');
    const next = runDays.find((d) => d > day || (d === day && !(before && before.at < a.at)));
    if (next !== undefined && (out.get(next)?.min ?? 0) < a.min) out.set(next, a);
  }
  return out;
}

/** "Tuesday's football" */
export const dayOf = (a: Activity) => `${LONG_DAYS[weekday(a.day)]}'s ${a.name.toLowerCase()}`;

/** "Run 1:30, walk 1:30, run 3:00, walk 3:00, twice." */
export function runText(s: Session): string {
  const inner = s.parts.slice(1, -1).map((p) => `${p.kind} ${clock(p.seconds)}`);
  const around = `${Math.round(s.parts[0].seconds / 6) / 10} minutes of walking before and after.`;
  if (inner.length === 1)
    return `Run ${Math.round(s.parts[1].seconds / 60)} minutes at a pace where you can still talk. ${around}`;
  // The shortest piece that, repeated, gives the whole run. The last walk may already be the cool-down.
  const size =
    [2, 4, 6].find((n) => inner.length > n && (inner.length + 1) % n < 2 && inner.every((x, i) => x === inner[i % n])) ??
    inner.length;
  const times = Math.ceil(inner.length / size);
  const text = inner.slice(0, size).join(', ') + (times === 1 ? '' : times === 2 ? ', twice' : `, ${times} times`);
  return `${text[0].toUpperCase()}${text.slice(1)}. ${around}`;
}

// ---- Mobility --------------------------------------------------------------------------

const STRETCHES: { name: string; how: string; strain: Partial<Record<string, number>> }[] = [
  {
    name: 'Hips',
    how: 'One knee on the floor, the other foot in front. Squeeze your glutes and move forward until the front of your hip pulls. Change sides halfway.',
    strain: { Hip: 1, Knee: 2, Ankle: 1 },
  },
  {
    name: 'Shoulders',
    how: 'Back against a wall, arms up like a cactus. Slide them up and down slowly, as far as feels easy.',
    strain: { Shoulder: 1, Neck: 1, 'Upper back': 1 },
  },
  {
    name: 'Back',
    how: 'On hands and knees. Breathe out and round your back like a cat, breathe in and let it sink.',
    strain: { 'Lower back': 1, 'Upper back': 1, Neck: 1, Wrist: 2, Knee: 1 },
  },
  {
    name: 'Ankles',
    how: 'Hands on a wall, one foot back with the heel down. Lean in until your calf pulls. Change sides halfway.',
    strain: { Ankle: 1 },
  },
];
export const MOBILITY = 'Mobility';
const MOBILITY_SECONDS = 900;

function mobility(day: number, injury: Injury | null, name = MOBILITY): Session {
  const list = STRETCHES.filter((s) => spares(injury, s.strain));
  return {
    day,
    kind: 'move',
    name,
    minutes: MOBILITY_SECONDS / 60,
    moves: [],
    parts: list.map(({ name: part, how }) => ({ kind: 'stretch', name: part, seconds: MOBILITY_SECONDS / list.length, how })),
    areas: ['move'],
  };
}

// ---- The week --------------------------------------------------------------------------

/** Every training day of the week, built from what the goals ask for. */
export function weekPlan(f: FitData, ctx: Context, level: Level | null = null): Session[] {
  const { injury, extras, watch = emptyWatch } = ctx;
  if (needsRest(injury)) return [];
  const days = [...f.days].sort((a, b) => a - b);
  const n = days.length;
  const focus = mainGoal(f.goals, f.main)?.focus ?? [];
  const wanted = f.goals.flatMap((g) => g.focus);
  const strong = focus.filter(isLift);
  const runs = focus.includes('run')
    ? strong.length
      ? Math.round(n / 2)
      : Math.max(1, n - (n > 2 ? 1 : 0))
    : wanted.includes('run') && n > 2
      ? 1
      : 0;
  const moves = focus.includes('move')
    ? strong.length || runs
      ? Math.min(1, n - runs)
      : Math.ceil(n / 2)
    : 0;
  const kinds: Session['kind'][] = Array(n).fill('lift');
  for (let c = 0; c < Math.min(runs, n); c++) kinds[Math.min(n - 1, Math.floor(((c + 0.5) * n) / runs))] = 'run';
  for (let c = 0, i = n - 1; c < moves && i >= 0; i--)
    if (kinds[i] === 'lift') {
      kinds[i] = 'move';
      c++;
    }
  let turn = 0;
  const trained = trainedWith(extras, watch);
  const cut = cuts(
    days.filter((_, i) => kinds[i] === 'run'),
    ctx,
    trained,
  );
  return days.map((day, i) => {
    if (kinds[i] === 'run' && spares(injury, RUN_STRAIN)) return run(f, day, trained, level, cut.get(day));
    const strength = kinds[i] === 'lift' ? lift(f, turn++, strong, day, injury) : null;
    return strength ?? mobility(day, injury);
  });
}

// ---- Today -----------------------------------------------------------------------------

/**
 * How hard today should be. What the player says comes first, then their three answers, then what the watch saw.
 * Nothing when none of them knows.
 */
export function levelOn(f: FitData, today: string, watch: WatchData = emptyWatch): Level | null {
  const c = f.check?.day === today ? f.check : null;
  if (c?.choice) return c.choice;
  if (c?.sleep !== undefined && c.energy !== undefined && c.sore !== undefined) {
    const n = c.sleep + c.energy + c.sore;
    return n >= 5 ? 'full' : n >= 3 ? 'less' : 'light';
  }
  const body = bodyOn(watch, today);
  return body.known ? (body.low.length ? 'less' : 'full') : null;
}

/** How the coach says it on Today and on its own page. */
export const LEVEL_TITLES: Record<Level, string> = {
  full: 'You are ready for today',
  less: 'Go a little easier today',
  light: 'An easy day today',
};

type Trained = ExtraEntry & { session: SessionInfo };
/** The session that was done on a day: a guided one, or one of the planned kind that only the watch saw. */
export const sessionOn = (trained: ExtraEntry[], day: string, planned?: Session['kind']): Trained | undefined =>
  trained.filter((e): e is Trained => e.day === day && !!e.session).find((e) => !e.watch || e.session.kind === planned);

/** Today's session, adjusted to how the player feels. */
export function todaysSession(f: FitData, ctx: Context): Session | undefined {
  const level = levelOn(f, ctx.today, ctx.watch);
  const planned = weekPlan(f, ctx, level).find((s) => s.day === weekday(ctx.today));
  return planned && level === 'light' ? mobility(planned.day, ctx.injury, 'Easy mobility') : planned;
}

/** The day of the next session after today, as a weekday. */
export function nextDay(week: Session[], today: string): number | undefined {
  const now = weekday(today);
  return (week.find((s) => s.day > now) ?? week[0])?.day;
}

// ---- Sets and weights ------------------------------------------------------------------

/** After a hard week the next one has a set less everywhere. */
export const easyWeek = (f: FitData, today: string) =>
  !!f.review?.used && f.review.felt === 'Hard' && addDays(f.review.week, 7) === weekStart(today);

export const setsFor = (f: FitData, today: string, level: Level | null) =>
  Math.max(1, (f.minutes === 15 ? 2 : 3) - (level === 'less' ? 1 : 0) - (easyWeek(f, today) ? 1 : 0));

export const weightsOf = (p: Place, k: Kit): number[] =>
  (p.weights[k] ?? '')
    .replace(/(\d),(5|25|75)(?!\d)/g, '$1.$2') // "7,5" is one weight, "7, 5" and "7,8" are two
    .split(/[^\d.]+/)
    .map(Number)
    .filter((n) => n > 0 && n <= 500)
    .sort((a, b) => a - b);

const REPS_BEFORE_HEAVIER = 6;

export interface Dose {
  reps: number;
  kg?: number;
  pick?: true; // needs a weight, but the player hasn't said which they have
}

/** How many reps today, and the weight to take from the ones the player owns. */
export function doseOf(m: Move, f: FitData, place: Place): Dose {
  const add = Math.max(0, f.add);
  if (m.hold) return { reps: m.reps + Math.min(60, add * 5) };
  const e = m.id && EXERCISES[m.id];
  const set = m.id && setupFor(m.id, place.kit);
  const tool = e && e.load !== undefined && set ? set.find((k) => asksWeight(k)) : undefined;
  if (!e || !tool) return { reps: m.reps + Math.min(15, m.reps <= 5 ? Math.floor(add / 2) : add) };
  const own = weightsOf(place, tool);
  if (!own.length) return { reps: m.reps, pick: true };
  // Six more reps, then the next weight up and back to the first number of reps.
  const start = Math.min(own.length - 1, e.load ?? 0);
  const index = Math.min(own.length - 1, start + Math.floor(add / REPS_BEFORE_HEAVIER));
  const left = add - (index - start) * REPS_BEFORE_HEAVIER;
  return { reps: m.reps + Math.min(10, left), kg: own[index] };
}

export const unitOf = (m: Move) => (m.hold ? 'seconds' : m.sides ? 'reps each side' : 'reps');

export function doseText(m: Move, f: FitData, place: Place, sets: number): string {
  const d = doseOf(m, f, place);
  return `${sets} ${sets === 1 ? 'set' : 'sets'} of ${d.reps}${m.hold ? ' seconds' : m.sides ? ' each side' : ''}${d.kg ? `, ${tidy(d.kg)} kg` : ''}`;
}

export const kitText = (f: FitData, p: Place): string => {
  const list = [...p.kit.map((k) => KIT[k].name), ...f.own.filter((o) => o.place === p.id).map((o) => o.kit)];
  return list.length
    ? list.map((x, i) => (i ? x.toLowerCase() : x)).join(', ')
    : 'No equipment, body weight only';
};

export const allMuscles = MUSCLES;

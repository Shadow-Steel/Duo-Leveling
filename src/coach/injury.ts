import { addDays } from '../logic';
import { Stat, Swap } from '../types';

// Training around pain. The coach never diagnoses: it takes load off the sore spot, and for strong pain or a
// warning sign it stops the training and sends the player to a professional.
// Warning signs, first aid and the two-week limit follow https://www.nhs.uk/conditions/sprains-and-strains/

export const AREAS = [
  'Neck',
  'Shoulder',
  'Chest',
  'Elbow',
  'Wrist',
  'Upper back',
  'Lower back',
  'Hip',
  'Knee',
  'Ankle',
] as const;
export type Area = (typeof AREAS)[number];
export type Pain = 'mild' | 'moderate' | 'strong';

export interface Injury {
  area: Area;
  pain: Pain;
  warning: boolean; // one of the warning signs is there
  since: string; // day
  checks: { day: string; how: 'better' | 'same' | 'worse' }[];
}

/** Days off for strong pain or a warning sign. The streak waits meanwhile. */
export interface RestSpan {
  from: string;
  to?: string; // the last day off; open while the player is still resting
}
export const MAX_REST_DAYS = 28;
export const SEE_SOMEONE_DAYS = 14;

export const WARNING_SIGNS = [
  'You heard a crack',
  'It is numb, tingling, blue, cold or a strange shape',
  "You can't put weight on it, or can hardly move it",
  'Pain or swelling is getting worse',
  'You have a fever or shivers',
];
export const CHEST_SIGN = 'Your chest feels tight, or breathing is hard';

interface Exercise {
  part: 'upper' | 'core';
  load: Partial<Record<Area, 1 | 2 | 3>>; // how hard it works each area; missing means hardly at all
  trains: Partial<Record<Stat, number>>;
  how: string;
}

const UPPER = { Strength: 1, Stamina: 0.15 };
const CORE = { Core: 1, Stamina: 0.1 };

/** The quest's own exercises and what can stand in for them, from most to least like the original. */
export const EXERCISES: Record<string, Exercise> = {
  Pushups: {
    part: 'upper',
    load: { Shoulder: 2, Elbow: 2, Wrist: 3, Chest: 2, Neck: 1, 'Upper back': 1, 'Lower back': 1 },
    trains: UPPER,
    how: 'Your normal pushups, slow and controlled.',
  },
  'Fist pushups': {
    part: 'upper',
    load: { Shoulder: 2, Elbow: 2, Wrist: 1, Chest: 2, Neck: 1, 'Upper back': 1, 'Lower back': 1 },
    trains: UPPER,
    how: 'On your fists on a soft surface, so your wrists stay straight.',
  },
  'Wall pushups': {
    part: 'upper',
    load: { Shoulder: 1, Elbow: 1, Wrist: 2, Chest: 1 },
    trains: UPPER,
    how: 'Hands on a wall, body straight. Step closer to make it easier.',
  },
  'Glute bridges': {
    part: 'upper',
    load: { 'Lower back': 1, Hip: 1, Knee: 1, Neck: 1 },
    trains: UPPER,
    how: 'On your back with bent knees. Lift your hips, squeeze, lower slowly.',
  },
  'Slow squats': {
    part: 'upper',
    load: { Knee: 2, Hip: 2, Ankle: 1, 'Lower back': 1 },
    trains: UPPER,
    how: 'Three seconds down, only as deep as it feels good.',
  },
  'Sit-ups': {
    part: 'core',
    load: { 'Lower back': 2, Neck: 2, Hip: 2, 'Upper back': 1 },
    trains: CORE,
    how: 'Your normal ab reps, slow and controlled.',
  },
  'Dead bugs': {
    part: 'core',
    load: { Hip: 1, Shoulder: 1 },
    trains: CORE,
    how: 'On your back, lower the opposite arm and leg while your back stays flat.',
  },
  'Heel slides': {
    part: 'core',
    load: { Hip: 1, Knee: 1, Ankle: 1 },
    trains: CORE,
    how: 'On your back with a tight belly, slide one heel out and back.',
  },
  'Belly braces': {
    part: 'core',
    load: {},
    trains: CORE,
    how: 'On your back, tighten your belly for two seconds, then let go.',
  },
};

/** The player's own ab exercise counts as sit-ups. */
export const exerciseOf = (name: string) => EXERCISES[name] ?? EXERCISES['Sit-ups'];

const LIMIT = { mild: 1, moderate: 0 };

export const needsRest = (i: Injury | null): boolean => !!i && (i.warning || i.pain === 'strong');

/** Whether something that strains these areas is still all right with this injury. */
export const spares = (i: Injury | null, strain: Partial<Record<Area, number>>): boolean =>
  !i || (!needsRest(i) && (strain[i.area] ?? 0) <= LIMIT[i.pain as keyof typeof LIMIT]);

/** The safest closest replacements, or null when the player shouldn't train at all. */
export function swapFor(i: Injury | null, abExercise: string): Swap | null {
  if (!i || i.warning || i.pain === 'strong') return null;
  const limit = LIMIT[i.pain];
  const pick = (part: Exercise['part']) =>
    Object.keys(EXERCISES).find((k) => EXERCISES[k].part === part && (EXERCISES[k].load[i.area] ?? 0) <= limit)!;
  const core = pick('core');
  return [pick('upper'), core === 'Sit-ups' && abExercise !== 'Other' ? abExercise : core];
}

/** Whether the exercise works the sore area a little, or not at all. */
export const touches = (exercise: string, area: Area) => (exerciseOf(exercise).load[area] ?? 0) > 0;

/** Every day the streak is on hold. */
export function restDays(spans: RestSpan[], today: string): Set<string> {
  const out = new Set<string>();
  for (const s of spans) {
    const end = s.to && s.to < today ? s.to : today;
    for (let d = s.from, n = 0; d <= end && n < MAX_REST_DAYS; d = addDays(d, 1), n++) out.add(d);
  }
  return out;
}

/** Keep the days off in step with the injury. Returns the same list when nothing changes. */
export function updateRest(spans: RestSpan[], resting: boolean, today: string): RestSpan[] {
  const open = spans.find((s) => !s.to);
  if (resting) return open ? spans : [...spans, { from: today }];
  if (!open) return spans;
  if (open.from === today) return spans.filter((s) => s !== open); // changed their mind within the day
  // Today was already a day off, so it stays one: nobody has to train the moment they feel better.
  return spans.map((s) => (s === open ? { ...s, to: today } : s));
}

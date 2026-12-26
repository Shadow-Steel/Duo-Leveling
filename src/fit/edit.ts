import { addDays } from '../logic';
import { FitData, Goal, HabitDay, HOME, OwnExercise, Place } from './data';

// Changes to the plan. Each returns only what changed. Swapped exercises stay swapped whatever else changes: the week
// only uses a swap where it fits.

type Patch = Partial<FitData>;

export function saveGoal(f: FitData, goal: Goal, main: boolean): Patch {
  const known = f.goals.some((g) => g.id === goal.id);
  const goals = known ? f.goals.map((g) => (g.id === goal.id ? goal : g)) : [goal, ...f.goals];
  const other = goals.find((g) => g.id !== goal.id)?.id;
  // Taking the lead away from the main goal hands it to the next one.
  const lead = main || !other ? goal.id : f.main === goal.id ? other : f.main;
  return { goals, main: lead };
}

export function removeGoal(f: FitData, id: string): Patch {
  const goals = f.goals.filter((g) => g.id !== id);
  return { goals, ...(f.main === id ? { main: goals[0]?.id ?? null } : {}) };
}

const changeGoal = <K extends Goal['kind']>(
  f: FitData,
  id: string,
  kind: K,
  change: (g: Extract<Goal, { kind: K }>) => Goal,
): Patch => ({ goals: f.goals.map((g) => (g.id === id && g.kind === kind ? change(g as Extract<Goal, { kind: K }>) : g)) });

/** One value a day; the last one entered counts. */
export const logGoal = (f: FitData, id: string, day: string, value: number) =>
  changeGoal(f, id, 'number', (g) => ({
    ...g,
    // The start stays, even when the first progress is made on the same day.
    log: [...g.log.filter(([d], i) => !i || d !== day), [day, value]],
  }));

export const toggleGoalDay = (f: FitData, id: string, day: string) =>
  changeGoal(f, id, 'days', (g) => {
    const undo = g.did.includes(day);
    const did = undo ? g.did.filter((d) => d !== day) : [...g.did, day].sort();
    if (!g.watch) return { ...g, did };
    const not = (g.not ?? []).filter((d) => d !== day);
    return { ...g, did, not: undo ? [...not, day] : not };
  });

export const toggleGoalStep = (f: FitData, id: string, index: number) =>
  changeGoal(f, id, 'steps', (g) => ({
    ...g,
    steps: g.steps.map((s, i) => (i === index ? { ...s, done: !s.done } : s)),
  }));

export const savePlace = (f: FitData, place: Place): Patch => ({
  places: f.places.some((p) => p.id === place.id)
    ? f.places.map((p) => (p.id === place.id ? place : p))
    : [...f.places, place],
});

/** The first place is where training happens unless a day says otherwise, so one always stays. */
export function removePlace(f: FitData, id: string): Patch {
  if (id === HOME || f.places.length < 2) return {};
  return {
    places: f.places.filter((p) => p.id !== id),
    own: f.own.filter((o) => o.place !== id),
    at: Object.fromEntries(Object.entries(f.at).filter(([, p]) => p !== id)),
  };
}

export const addOwn = (f: FitData, own: OwnExercise): Patch => ({ own: [...f.own, own] });
export const removeOwn = (f: FitData, id: string): Patch => ({ own: f.own.filter((o) => o.id !== id) });

const KEEP_HABITS = 400; // days

export function setHabit(f: FitData, day: string, change: HabitDay): Patch {
  const oldest = addDays(day, -KEEP_HABITS);
  const kept = Object.fromEntries(Object.entries(f.habits).filter(([d]) => d >= oldest));
  return { habits: { ...kept, [day]: { ...f.habits[day], ...change } } };
}

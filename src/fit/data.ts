import type { CoachData, Feel } from '../coach/data';
import type { Area, Kit, LiftArea } from './exercises';

/** Goals, equipment, the weekly plan and habits. Like the coach's data, it never leaves this phone. */
export interface FitData {
  goals: Goal[];
  main: string | null; // the goal that leads the week
  days: number[]; // training days, 0 is Monday
  minutes: Minutes;
  places: Place[];
  at: Record<number, string>; // the place for a day; missing means the first one
  own: OwnExercise[];
  swaps: Record<string, Swapped>; // by the exercise the plan chose
  check: Check | null;
  health: 'ok' | 'ask' | null; // the questions before the first session
  habits: Record<string, HabitDay>; // by day
  ownHabits: { id: string; text: string }[];
  rest: number; // seconds between sets
  add: number; // reps added since the start, one or two after a good week
  review: Review | null;
  cheers: string[]; // news this player cheered for, see raid.ts
}

export const MINUTES = [15, 25, 40] as const;
export type Minutes = (typeof MINUTES)[number];

interface GoalBase {
  id: string;
  text: string;
  why?: string;
  focus: Area[];
  since: string; // day
  date?: string; // the day to reach it
}
export interface NumberGoal extends GoalBase {
  kind: 'number';
  unit: string;
  from: number;
  to: number;
  log: [day: string, value: number][];
  /** Fills in by itself: the best day of pushups, the weight, the kilos lost, or what the watch sees. */
  auto?: 'pushups' | 'weight' | 'lost' | 'watch';
}
export interface DaysGoal extends GoalBase {
  kind: 'days';
  perWeek: number;
  did: string[]; // days
  watch?: true; // the watch fills it in
  not?: string[]; // days the player took back, so the watch leaves them alone
}
export interface StepsGoal extends GoalBase {
  kind: 'steps';
  steps: { text: string; done: boolean; seen?: string }[]; // `seen` is the day the watch saw it done
}
export type Goal = NumberGoal | DaysGoal | StepsGoal;

export interface Place {
  id: string;
  name: string;
  kit: Kit[];
  weights: Partial<Record<Kit, string>>; // as typed: "5, 8, 12"
}

/** Something the app doesn't know, with an exercise the player does with it. */
export interface OwnExercise {
  id: string;
  kit: string;
  name: string;
  area: LiftArea;
  place: string;
}

export type Swapped = { to: string } | { name: string; link?: string };

export type Level = 'full' | 'less' | 'light';
export interface Check {
  day: string;
  sleep?: number; // 0 bad, 1 okay, 2 good
  energy?: number;
  sore?: number;
  choice?: Level; // the player knows better
}

export interface HabitDay {
  water?: number;
  protein?: number;
  sleep?: number;
  steps?: number;
  own?: string[]; // ids of the player's own habits done that day
}

/** The Sunday check: how the week felt, and whether the next one follows the suggestion. */
export interface Review {
  week: string; // the Monday of the week it looks back on
  felt: Feel;
  used: boolean;
  before: number; // `add` before this check
}

export const HOME = 'home';
export const MAX_PLACES = 6;
export const MAX_FOCUS = 3;

export const emptyFit: FitData = {
  goals: [],
  main: null,
  days: [0, 2, 4],
  minutes: 25,
  places: [
    { id: HOME, name: 'Home', kit: [], weights: {} },
    { id: 'gym', name: 'Gym', kit: ['dumbbell', 'kettlebell', 'bar', 'bench', 'barbell', 'cardio'], weights: {} },
    { id: 'outside', name: 'Outside', kit: [], weights: {} },
  ],
  at: {},
  own: [],
  swaps: {},
  check: null,
  health: null,
  habits: {},
  ownHabits: [],
  rest: 60,
  add: 0,
  review: null,
  cheers: [],
};

/** Goals from before the weekly plan existed. The ones people marked by hand were kept in percent. */
export function goalsFromCoach(c: CoachData, today: string, read: (text: string) => { focus: Area[] }): Goal[] {
  return c.goals.map((g): Goal => {
    const base = { id: g.id, text: g.text, since: today, kind: 'number' as const };
    const focus = read(g.text).focus;
    if (g.auto?.what === 'pushups')
      return { ...base, focus: ['push'], unit: 'push-ups in a day', from: g.auto.from, to: g.auto.to, log: [], auto: 'pushups' };
    if (g.auto) {
      // It started on the day of its first weight, so the way so far still counts.
      const { from, to } = g.auto;
      const since = (c.weights.find(([, kg]) => kg === from) ?? c.weights[0])?.[0] ?? today;
      return { ...base, since, focus: ['run', 'legs'], unit: 'kg', from, to, log: [], auto: 'weight' };
    }
    return { ...base, focus: focus.length ? focus : ['push', 'pull', 'legs'], unit: 'percent', from: 0, to: 100, log: [[today, g.done]] };
  });
}

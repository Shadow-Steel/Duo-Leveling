import { Injury, RestSpan } from './injury';

/** Everything the coach keeps about the player. It never leaves this phone. */
export interface CoachData {
  height?: number; // cm
  age?: { years: number; on: string }; // as entered, with the day it was entered
  lowBmi?: boolean; // use the lower limits for people at risk at a lower BMI
  weights: [day: string, kg: number][];
  goals: Goal[];
  injury: Injury | null;
  rests: RestSpan[];
  feel: [day: string, how: Feel][];
  forgot: Trait[];
  voice: boolean;
}

export type Feel = 'Easy' | 'Right' | 'Hard';
export type Trait = 'time' | 'weak' | 'best' | 'stat' | 'like' | 'feel';

export const GOAL_KINDS = ['Fitness', 'Looks', 'Weight', 'Habit'] as const;
export interface Goal {
  id: string;
  kind: (typeof GOAL_KINDS)[number];
  text: string;
  /** Weight and pushup goals fill in by themselves; the player marks the others. */
  auto?: { what: 'weight' | 'pushups'; from: number; to: number };
  done: number; // 0 to 100, for goals the player marks
}

export const emptyCoach: CoachData = {
  weights: [],
  goals: [],
  injury: null,
  rests: [],
  feel: [],
  forgot: [],
  voice: true,
};

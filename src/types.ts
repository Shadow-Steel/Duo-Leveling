import type { Activity } from './watch/data';

export type AbExercise = 'Sit-ups' | 'Crunches' | 'Leg raises' | 'Bicycle crunches' | 'Flutter kicks' | 'Other';

export const AB_EXERCISES: AbExercise[] = [
  'Sit-ups',
  'Crunches',
  'Leg raises',
  'Bicycle crunches',
  'Flutter kicks',
  'Other',
];

export interface Profile {
  id: string; // random id made on this phone; there is no account
  name: string;
  groupCode: string | null;
  joinedAt?: string; // when this player entered the party
  reminderHour: number;
  reminderMinute: number;
  abExercise: AbExercise;
  createdAt: string;
  statsFrom?: string; // the day the player reset their stats; earlier days are history and no longer count
}

/** One check-in: a set of reps logged at one moment. A day can have many. */
export interface LogEntry {
  id: string;
  playerId: string;
  day: string; // YYYY-MM-DD in the phone's local time
  pushups: number;
  abs: number;
  at: string; // ISO timestamp
  late?: boolean; // logged the day after
  swap?: Swap; // a recovery quest: what was done instead (see coach/injury.ts)
}

/** What stands in for pushups and for the ab exercise while something hurts. */
export type Swap = [upper: string, core: string];

export type Unit = 'reps' | 'sec' | 'min';

export const STATS = ['Strength', 'Speed', 'Agility', 'Stamina', 'Core', 'Discipline'] as const;
export type Stat = (typeof STATS)[number];

/** A workout the player defined, beside the quest (see extras.ts). */
export interface ExtraEntry {
  id: string;
  day: string;
  name: string;
  unit: Unit;
  amount: number;
  desc?: string; // variation, added weight...
  trains?: Stat[]; // set when the player chose the stats; otherwise the name decides
  at: string;
  session?: SessionInfo; // a guided session from the weekly plan
  watch?: Activity; // only in the lists of watch/body.ts, never saved or shared
}

/** What a guided session was, beside its name and minutes. */
export interface SessionInfo {
  kind: 'lift' | 'run' | 'move' | 'sport'; // sport only comes from a watch
  hits: string[]; // the muscles it worked
  hard: boolean; // a full session, not a shortened one
  share: number; // 0 to 1, less when it was ended early
  felt?: 'Easy' | 'Right' | 'Hard';
  from?: string; // when it started, ISO
}

export interface Note {
  text: string;
  shared: boolean; // the party may read it; otherwise it never leaves this phone
}
export type Notes = Record<string, Note>; // by day

export type SharedExtra = [name: string, amount: number, unit: Unit, desc?: string];

/**
 * What each phone publishes about itself to the party. It is a full snapshot,
 * so a missed message never matters: the next one replaces it.
 */
export interface PlayerState {
  v: 1;
  id: string;
  name: string;
  ab: string;
  at: string; // when it was published (ISO)
  today: string; // the publisher's local date when published
  days: Record<string, [number, number]>; // recent days: [pushups, abs]
  pre: number; // cleared-day run that ends just before the oldest day in `days`
  late?: string[]; // recent days that were only cleared by logging late
  season?: { y: number; bits: string }; // every cleared day of season `y` (see season.ts)
  extras?: Record<string, SharedExtra[]>; // other workouts of the last few days
  notes?: Record<string, string>; // shared notes of the last few days
  joined?: string; // ISO time this player entered the party; missing from versions for two players
  stats?: number[]; // training points in the order of STATS
  rec?: string[]; // recent days cleared with a recovery quest
  rest?: string[]; // recent days the streak was paused
  raid?: Record<string, number>; // recent days: damage from guided sessions
  feed?: News[]; // the latest things the party may cheer for
  cheers?: string[]; // the news of others this player cheered for (see fit/raid.ts)
  /** After a reset: the first day that counts for this player's own stats, and the `pre` run from there. */
  fresh?: { day: string; pre: number };
  tot: { p: number; a: number; c: number; best: number; xp: number };
}

/** Something a member did: when (in seconds), what, and a detail such as the session's name or the streak's days. */
export type News = [at: number, kind: 'quest' | 'session' | 'streak', detail?: string | number];

export interface GroupState {
  players: PlayerState[]; // the other members, latest snapshot of each
  lastSync: string | null;
  rev?: number; // the relay's counter at the last sync, to fetch only what is new
  alerts?: boolean; // the relay can reach this phone
}

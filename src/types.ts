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
  reminderHour: number;
  reminderMinute: number;
  abExercise: AbExercise;
  createdAt: string;
  alertsSetUp?: boolean; // the person confirmed they subscribed in the ntfy app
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
}

/**
 * What each phone publishes about itself to the party. It is a full snapshot,
 * so a missed message never matters: the next one replaces it.
 */
export interface PlayerState {
  v: 1;
  id: string;
  name: string;
  ab: string;
  topic: string; // this player's personal alert topic
  at: string; // when it was published (ISO)
  today: string; // the publisher's local date when published
  days: Record<string, [number, number]>; // recent days: [pushups, abs]
  pre: number; // cleared-day run that ends just before the oldest day in `days`
  late?: string[]; // recent days that were only cleared by logging late
  season?: { y: number; bits: string }; // every cleared day of season `y` (see season.ts)
  tot: { p: number; a: number; c: number; best: number; xp: number };
}

export interface GroupState {
  players: PlayerState[]; // the other members, latest snapshot of each
  lastSync: string | null;
}

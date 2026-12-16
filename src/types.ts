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
}

/** One check-in: a set of reps logged at one moment. A day can have many. */
export interface LogEntry {
  id: string;
  playerId: string;
  day: string; // YYYY-MM-DD in the phone's local time
  pushups: number;
  abs: number;
  at: string; // ISO timestamp
  synced?: boolean;
}

export interface Player {
  id: string;
  name: string;
  abExercise: string;
  pushToken: string | null;
}

export interface GroupState {
  players: Player[];
  logs: LogEntry[]; // logs of the other players
  lastSync: string | null;
}

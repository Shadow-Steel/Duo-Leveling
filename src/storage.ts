import AsyncStorage from '@react-native-async-storage/async-storage';
import { CoachData, emptyCoach } from './coach/data';
import { DuelHistory } from './duo';
import { ExtraEntry, GroupState, LogEntry, Notes, Profile } from './types';

const K = {
  profile: 'duolvl.profile.v1',
  logs: 'duolvl.logs.v1',
  extras: 'duolvl.extras.v1',
  notes: 'duolvl.notes.v1',
  group: 'duolvl.group.v2',
  meta: 'duolvl.meta.v1',
  duels: 'duolvl.duels.v1',
  seen: 'duolvl.seen.v1',
  training: 'duolvl.training.v1',
  coach: 'duolvl.coach.v1',
};

async function read<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const write = (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value));

export const loadProfile = () => read<Profile | null>(K.profile, null);
export const saveProfile = (p: Profile) => write(K.profile, p);

export const loadLogs = () => read<LogEntry[]>(K.logs, []);
export const saveLogs = (l: LogEntry[]) => write(K.logs, l);

export const loadExtras = () => read<ExtraEntry[]>(K.extras, []);
export const saveExtras = (e: ExtraEntry[]) => write(K.extras, e);

export const loadNotes = () => read<Notes>(K.notes, {});
export const saveNotes = (n: Notes) => write(K.notes, n);

export const emptyGroup: GroupState = { players: [], lastSync: null };
export const loadGroup = () => read<GroupState>(K.group, emptyGroup);
export const saveGroup = (g: GroupState) => write(K.group, g);

/** Bookkeeping for the relay: what was last published, alerts not yet sent, etc. */
export interface Meta {
  lastPublishedHash?: string;
  pushKey?: string; // the reminder and subscription the relay knows (web version only)
  pendingAlertDay?: string;
  pendingLateDay?: string; // yesterday, cleared late, party not told yet
  leaving?: string; // code of a party that hasn't heard yet that this player left
}
export const loadMeta = () => read<Meta>(K.meta, {});
export const saveMeta = (m: Meta) => write(K.meta, m);

export const loadDuels = () => read<DuelHistory>(K.duels, {});
export const saveDuels = (d: DuelHistory) => write(K.duels, d);

/** Celebrations that were already shown. */
export interface Seen {
  duoDay?: string;
  trophies: string[];
}
export const loadSeen = () => read<Seen>(K.seen, { trophies: [] });
export const saveSeen = (s: Seen) => write(K.seen, s);

/** Choices remembered from the last training: seconds per rep, seconds of rest, and the coach's voice. */
export interface TrainingPrefs {
  pace: number;
  rest: number;
  voice: boolean;
}
export const loadTraining = () => read<TrainingPrefs>(K.training, { pace: 2.5, rest: 120, voice: true });
export const saveTraining = (t: TrainingPrefs) => write(K.training, t);

export const loadCoach = async () => ({ ...emptyCoach, ...(await read<Partial<CoachData>>(K.coach, {})) });
export const saveCoach = (c: CoachData) => write(K.coach, c);

export async function resetAll() {
  await AsyncStorage.multiRemove(Object.values(K));
}

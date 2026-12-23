import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExtraEntry, GroupState, LogEntry, Notes, Profile } from './types';

const K = {
  profile: 'duolvl.profile.v1',
  logs: 'duolvl.logs.v1',
  extras: 'duolvl.extras.v1',
  notes: 'duolvl.notes.v1',
  group: 'duolvl.group.v2',
  meta: 'duolvl.meta.v1',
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
  lastPublishedAt?: string;
  remindersKey?: string;
  pendingAlertDay?: string;
  pendingLateDay?: string; // yesterday, cleared late, rival not told yet
}
export const loadMeta = () => read<Meta>(K.meta, {});
export const saveMeta = (m: Meta) => write(K.meta, m);

export async function resetAll() {
  await AsyncStorage.multiRemove(Object.values(K));
}

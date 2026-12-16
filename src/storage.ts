import AsyncStorage from '@react-native-async-storage/async-storage';
import { GroupState, LogEntry, Profile } from './types';

const K = {
  profile: 'ascend.profile.v1',
  logs: 'ascend.logs.v1',
  deletes: 'ascend.pendingDeletes.v1',
  group: 'ascend.group.v1',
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

export const loadPendingDeletes = () => read<string[]>(K.deletes, []);
export const savePendingDeletes = (ids: string[]) => write(K.deletes, ids);

export const emptyGroup: GroupState = { players: [], logs: [], lastSync: null };
export const loadGroup = () => read<GroupState>(K.group, emptyGroup);
export const saveGroup = (g: GroupState) => write(K.group, g);

export async function resetAll() {
  await AsyncStorage.multiRemove(Object.values(K));
}

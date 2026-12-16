import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as backend from './backend';
import { syncEnabled } from './config';
import { groupCode as newGroupCode, uuid } from './ids';
import { dayKey, isCleared, statsFor, totalsByDay } from './logic';
import { alertStatus, AlertStatus, enableWebPush, getPushToken, getWebPushSubscription, scheduleDailyReminder } from './notifications';
import * as store from './storage';
import { AbExercise, GroupState, LogEntry, Profile } from './types';

export type JoinMode = 'create' | 'join' | 'solo';

export interface LogResult {
  clearedNow: boolean;
  levelBefore: number;
  levelAfter: number;
  streak: number;
}

export function useApp() {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [group, setGroup] = useState<GroupState>(store.emptyGroup);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [news, setNews] = useState<string | null>(null);
  const [pushReady, setPushReady] = useState(false);
  const [alerts, setAlerts] = useState<AlertStatus>(alertStatus());

  // Refs keep the latest values for async work that outlives a render.
  const logsRef = useRef<LogEntry[]>([]);
  const profileRef = useRef<Profile | null>(null);
  const groupRef = useRef<GroupState>(store.emptyGroup);
  const tokenRef = useRef<string | null>(null);

  const commitLogs = useCallback((next: LogEntry[]) => {
    logsRef.current = next;
    setLogs(next);
    store.saveLogs(next);
  }, []);

  const commitProfile = useCallback((p: Profile | null) => {
    profileRef.current = p;
    setProfile(p);
    if (p) store.saveProfile(p);
  }, []);

  const commitGroup = useCallback((g: GroupState) => {
    groupRef.current = g;
    setGroup(g);
    store.saveGroup(g);
  }, []);

  const syncOnce = useCallback(async () => {
    const p = profileRef.current;
    if (!p?.groupCode || !syncEnabled()) return;
    setSyncing(true);
    try {
      if (!tokenRef.current) tokenRef.current = await getPushToken();
      const webPush = await getWebPushSubscription();
      setPushReady(!!tokenRef.current || !!webPush);
      setAlerts(alertStatus());
      await backend.upsertPlayer(p, tokenRef.current, webPush);

      const deletes = await store.loadPendingDeletes();
      if (deletes.length) {
        await backend.deleteLogs(deletes);
        await store.savePendingDeletes([]);
      }

      const unsynced = logsRef.current.filter((l) => !l.synced);
      if (unsynced.length) {
        await backend.pushLogs(unsynced, p.groupCode);
        const done = new Set(unsynced.map((l) => l.id));
        commitLogs(logsRef.current.map((l) => (done.has(l.id) ? { ...l, synced: true } : l)));
      }

      const fresh = await backend.fetchGroup(p.groupCode);
      const otherLogs = fresh.logs.filter((l) => l.playerId !== p.id);

      // Spot a rival who cleared today since the last sync, for an in-app banner.
      const today = dayKey();
      for (const rival of fresh.players.filter((x) => x.id !== p.id)) {
        const before = totalsByDay(groupRef.current.logs, rival.id).get(today);
        const after = totalsByDay(otherLogs, rival.id).get(today);
        if (groupRef.current.lastSync && !isCleared(before) && isCleared(after)) {
          setNews(`${rival.name} cleared today's Daily Quest.`);
        }
      }

      commitGroup({ players: fresh.players, logs: otherLogs, lastSync: new Date().toISOString() });
      setSyncError(null);
    } catch (e: any) {
      setSyncError(e?.name === 'AbortError' ? 'No connection' : String(e?.message ?? e));
    } finally {
      setSyncing(false);
    }
  }, [commitGroup, commitLogs]);

  // One sync at a time; a request made during a sync runs again right after it,
  // so the returned promise always covers everything logged before the call.
  const syncPromise = useRef<Promise<void> | null>(null);
  const syncAgain = useRef(false);
  const sync = useCallback((): Promise<void> => {
    if (syncPromise.current) {
      syncAgain.current = true;
      return syncPromise.current;
    }
    const run = async () => {
      do {
        syncAgain.current = false;
        await syncOnce();
      } while (syncAgain.current);
    };
    syncPromise.current = run().finally(() => {
      syncPromise.current = null;
    });
    return syncPromise.current;
  }, [syncOnce]);

  // Load saved data once.
  useEffect(() => {
    (async () => {
      const [p, l, g] = await Promise.all([store.loadProfile(), store.loadLogs(), store.loadGroup()]);
      profileRef.current = p;
      logsRef.current = l;
      groupRef.current = g;
      setProfile(p);
      setLogs(l);
      setGroup(g);
      setReady(true);
      if (p) {
        scheduleDailyReminder(p.reminderHour, p.reminderMinute).catch(() => {});
        sync();
      }
    })();
  }, [sync]);

  // Sync whenever the app comes back to the foreground, and every minute while open.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && sync());
    const timer = setInterval(() => AppState.currentState === 'active' && sync(), 60000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [sync]);

  const setupGroup = useCallback(async (mode: JoinMode, code: string): Promise<string | null> => {
    if (mode === 'solo' || !syncEnabled()) return null;
    if (mode === 'create') return newGroupCode();
    const clean = code.trim().toUpperCase();
    if (clean.length !== 6) throw new Error('Group codes have 6 characters.');
    const exists = await backend.groupExists(clean);
    if (!exists) throw new Error('No group found with that code. Check it with your friend.');
    return clean;
  }, []);

  /** Returns an error message to show, or null on success. */
  const onboard = useCallback(
    async (fields: { name: string; abExercise: AbExercise; reminderHour: number; reminderMinute: number }, mode: JoinMode, code: string) => {
      try {
        const groupCode = await setupGroup(mode, code);
        const p: Profile = { id: uuid(), createdAt: new Date().toISOString(), groupCode, ...fields };
        commitProfile(p);
        await scheduleDailyReminder(p.reminderHour, p.reminderMinute).catch(() => false);
        sync();
        return null;
      } catch (e: any) {
        return e?.name === 'AbortError' ? 'No connection. Try again.' : String(e?.message ?? e);
      }
    },
    [commitProfile, setupGroup, sync],
  );

  const changeGroup = useCallback(
    async (mode: JoinMode, code: string) => {
      const p = profileRef.current;
      if (!p) return 'No profile';
      try {
        const groupCode = await setupGroup(mode, code);
        commitProfile({ ...p, groupCode });
        // Re-send all of our own history to the new group.
        commitLogs(logsRef.current.map((l) => ({ ...l, synced: false })));
        commitGroup(store.emptyGroup);
        sync();
        return null;
      } catch (e: any) {
        return String(e?.message ?? e);
      }
    },
    [commitGroup, commitLogs, commitProfile, setupGroup, sync],
  );

  const updateProfile = useCallback(
    async (patch: Partial<Profile>) => {
      const p = profileRef.current;
      if (!p) return;
      const next = { ...p, ...patch };
      commitProfile(next);
      if (patch.reminderHour !== undefined || patch.reminderMinute !== undefined) {
        await scheduleDailyReminder(next.reminderHour, next.reminderMinute).catch(() => false);
      }
      sync();
    },
    [commitProfile, sync],
  );

  const logSet = useCallback(
    (pushups: number, abs: number): LogResult | null => {
      const p = profileRef.current;
      if (!p || (pushups <= 0 && abs <= 0)) return null;
      const before = statsFor(logsRef.current, p.id);
      const entry: LogEntry = {
        id: uuid(),
        playerId: p.id,
        day: dayKey(),
        pushups: Math.max(0, Math.round(pushups)),
        abs: Math.max(0, Math.round(abs)),
        at: new Date().toISOString(),
        synced: false,
      };
      commitLogs([...logsRef.current, entry]);
      const after = statsFor(logsRef.current, p.id);
      const clearedNow = !isCleared(before.today) && isCleared(after.today);
      if (clearedNow && p.groupCode) {
        // Upload first so the server can confirm the quest is cleared, then alert the party.
        const code = p.groupCode;
        sync().then(() => backend.notifyCleared(code, p.id));
      } else {
        sync();
      }
      return { clearedNow, levelBefore: before.level, levelAfter: after.level, streak: after.streak };
    },
    [commitLogs, sync],
  );

  const undoLast = useCallback(async () => {
    const today = dayKey();
    const mine = logsRef.current.filter((l) => l.day === today);
    const last = mine[mine.length - 1];
    if (!last) return;
    commitLogs(logsRef.current.filter((l) => l.id !== last.id));
    if (last.synced) {
      const pending = await store.loadPendingDeletes();
      await store.savePendingDeletes([...pending, last.id]);
    }
    sync();
  }, [commitLogs, sync]);

  /** Web only: turn on notifications (needs a tap on iPhone). */
  const enableAlerts = useCallback(async () => {
    const sub = await enableWebPush();
    setAlerts(alertStatus());
    if (sub) {
      setPushReady(true);
      await sync();
    }
  }, [sync]);

  const resetEverything = useCallback(async () => {
    await store.resetAll();
    profileRef.current = null;
    logsRef.current = [];
    groupRef.current = store.emptyGroup;
    setProfile(null);
    setLogs([]);
    setGroup(store.emptyGroup);
  }, []);

  return {
    ready,
    profile,
    logs,
    group,
    syncing,
    syncError,
    pushReady,
    alerts,
    enableAlerts,
    news,
    clearNews: () => setNews(null),
    sync,
    onboard,
    changeGroup,
    updateProfile,
    logSet,
    undoLast,
    resetEverything,
  };
}

export type AppModel = ReturnType<typeof useApp>;

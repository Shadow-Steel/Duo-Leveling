import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { groupCode as newGroupCode, normalizeCode, uuid } from './ids';
import { addDays, buildState, dayKey, DayTotal, isCleared, parseDay, statsFor, statsFromState, totalsByDay } from './logic';
import { localReminders, scheduleDailyReminder } from './notifications';
import * as relay from './relay';
import * as store from './storage';
import { AbExercise, ExtraEntry, GroupState, LogEntry, Notes, PlayerState, Profile, Unit } from './types';

export type JoinMode = 'create' | 'join' | 'solo';

export interface LogResult {
  clearedNow: boolean;
  levelBefore: number;
  levelAfter: number;
  streak: number;
  late: boolean; // the reps were for yesterday
  day: DayTotal; // that day's reps so far
}

const REPUBLISH_MS = 4 * 60 * 60 * 1000; // relay keeps ~12h; re-post well within that
const reminderSeq = (day: string) => `rem-${day.replace(/-/g, '')}`;

export function useApp() {
  const [today, setToday] = useState(dayKey());
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [extras, setExtras] = useState<ExtraEntry[]>([]);
  const [notes, setNotes] = useState<Notes>({});
  const [group, setGroup] = useState<GroupState>(store.emptyGroup);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [news, setNews] = useState<string | null>(null);

  // Refs keep the latest values for async work that outlives a render.
  const logsRef = useRef<LogEntry[]>([]);
  const extrasRef = useRef<ExtraEntry[]>([]);
  const notesRef = useRef<Notes>({});
  const noteSync = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const profileRef = useRef<Profile | null>(null);
  const groupRef = useRef<GroupState>(store.emptyGroup);
  const metaRef = useRef<store.Meta>({}); // one shared copy, so concurrent updates don't overwrite each other

  const commitLogs = useCallback((next: LogEntry[]) => {
    logsRef.current = next;
    setLogs(next);
    store.saveLogs(next);
  }, []);

  const commitExtras = useCallback((next: ExtraEntry[]) => {
    extrasRef.current = next;
    setExtras(next);
    store.saveExtras(next);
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

  /** Web only: keep the next 3 days of reminders scheduled on the relay (it allows up to 3 days ahead). */
  const syncReminders = useCallback(async (p: Profile, topic: string, meta: store.Meta) => {
    if (localReminders) return;
    const today = dayKey();
    const clearedToday = isCleared(statsFor(logsRef.current, p.id).today);
    const key = `${today}|${p.reminderHour}:${p.reminderMinute}|${clearedToday}`;
    if (meta.remindersKey === key) return;
    for (let i = 0; i < 3; i++) {
      const day = addDays(today, i);
      const at = parseDay(day);
      at.setHours(p.reminderHour, p.reminderMinute, 0, 0);
      const seq = reminderSeq(day);
      if (i === 0 && (clearedToday || at.getTime() < Date.now() + 15000)) {
        if (clearedToday) await relay.cancelReminder(topic, seq).catch(() => {});
        continue;
      }
      await relay.scheduleReminder(
        topic,
        seq,
        at,
        '[SYSTEM] Daily Quest has arrived',
        '20 pushups and 30 ab reps await. Complete the quest to keep your streak.',
      );
    }
    meta.remindersKey = key;
  }, []);

  const syncOnce = useCallback(async () => {
    const p = profileRef.current;
    if (!p) return;
    const meta = metaRef.current;
    setSyncing(true);
    try {
      // Reminders for the web version work even when training solo.
      const myTopic = relay.personalTopic(p.groupCode ?? 'SOLO' + p.id.slice(0, 8), p.id);
      await syncReminders(p, myTopic, meta);
      const code = p.groupCode;
      if (code) {
        // 1. Post my snapshot if it changed, or every few hours so it stays on the relay.
        const mine = buildState(p, myTopic, logsRef.current, dayKey(), extrasRef.current, notesRef.current);
        const hash = JSON.stringify({ ...mine, at: '' });
        const stale = !meta.lastPublishedAt || Date.now() - Date.parse(meta.lastPublishedAt) > REPUBLISH_MS;
        if (hash !== meta.lastPublishedHash || stale) {
          await relay.publishState(code, mine);
          meta.lastPublishedHash = hash;
          meta.lastPublishedAt = new Date().toISOString();
        }

        // 2. Read everyone else's latest snapshot; keep older ones we already have.
        const fresh = (await relay.fetchStates(code)).filter((s) => s.id !== p.id);
        const merged = new Map<string, PlayerState>(groupRef.current.players.map((s) => [s.id, s]));
        const today = dayKey();
        for (const s of fresh) {
          const prev = merged.get(s.id);
          if (prev && prev.at >= s.at) continue;
          if (prev && !isCleared(statsFromState(prev, today).today) && isCleared(statsFromState(s, today).today)) {
            setNews(`${s.name} cleared today's Daily Quest.`);
          }
          merged.set(s.id, s);
        }
        commitGroup({ players: [...merged.values()], lastSync: new Date().toISOString() });

        // 3. Alert rivals if I cleared today and that alert hasn't gone out yet.
        if (meta.pendingAlertDay === today) {
          const s = statsFor(logsRef.current, p.id);
          const title = `[SYSTEM] ${p.name} cleared the Daily Quest`;
          const body = `${s.today.pushups} pushups and ${s.today.abs} ${p.abExercise.toLowerCase()}. Streak: ${s.streak}. Your move.`;
          for (const r of merged.values()) await relay.sendAlert(r.topic, title, body);
          meta.pendingAlertDay = undefined;
        } else if (meta.pendingAlertDay) {
          meta.pendingAlertDay = undefined; // a day late is no longer news
        }

        // 4. Tell rivals openly when yesterday was filled in late (unless it was undone since).
        const lateDay = meta.pendingLateDay;
        if (lateDay) {
          const t = totalsByDay(logsRef.current, p.id).get(lateDay);
          if (lateDay === addDays(today, -1) && isCleared(t)) {
            const title = `[SYSTEM] ${p.name} logged yesterday's quest late`;
            const body = `${t!.pushups} pushups and ${t!.abs} ${p.abExercise.toLowerCase()} for yesterday. It is marked as late.`;
            for (const r of merged.values()) await relay.sendAlert(r.topic, title, body);
          }
          meta.pendingLateDay = undefined;
        }
      }
      setSyncError(null);
    } catch (e: any) {
      setSyncError(e?.name === 'AbortError' ? 'No connection' : String(e?.message ?? e));
    } finally {
      await store.saveMeta(meta);
      setSyncing(false);
    }
  }, [commitGroup, syncReminders]);

  // One sync at a time; a request made during a sync runs again right after it.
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
      const [p, l, x, n, g, m] = await Promise.all([
        store.loadProfile(),
        store.loadLogs(),
        store.loadExtras(),
        store.loadNotes(),
        store.loadGroup(),
        store.loadMeta(),
      ]);
      metaRef.current = m;
      profileRef.current = p;
      logsRef.current = l;
      extrasRef.current = x;
      notesRef.current = n;
      groupRef.current = g;
      setProfile(p);
      setLogs(l);
      setExtras(x);
      setNotes(n);
      setGroup(g);
      setReady(true);
      if (p) {
        scheduleDailyReminder(p.reminderHour, p.reminderMinute).catch(() => {});
        sync();
      }
    })();
  }, [sync]);

  // Sync when the app comes to the foreground, and every 2 minutes while open.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && sync());
    const timer = setInterval(() => AppState.currentState === 'active' && sync(), 120000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [sync]);

  // Notice midnight while the app stays open, and when it returns to the foreground.
  useEffect(() => {
    const check = () => setToday(dayKey());
    const sub = AppState.addEventListener('change', check);
    const timer = setInterval(check, 15000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  const resolveCode = (mode: JoinMode, code: string): string | null => {
    if (mode === 'solo') return null;
    if (mode === 'create') return newGroupCode();
    const clean = normalizeCode(code);
    if (!clean) throw new Error('Party codes have 10 characters, like K7QX2-MPA9R. Check it with your friend.');
    return clean;
  };

  /** Returns an error message to show, or null on success. */
  const onboard = useCallback(
    async (
      fields: { name: string; abExercise: AbExercise; reminderHour: number; reminderMinute: number },
      mode: JoinMode,
      code: string,
    ) => {
      try {
        const groupCode = resolveCode(mode, code);
        const p: Profile = { id: uuid(), createdAt: new Date().toISOString(), groupCode, ...fields };
        commitProfile(p);
        await scheduleDailyReminder(p.reminderHour, p.reminderMinute).catch(() => false);
        sync();
        return null;
      } catch (e: any) {
        return String(e?.message ?? e);
      }
    },
    [commitProfile, sync],
  );

  const changeGroup = useCallback(
    async (mode: JoinMode, code: string) => {
      const p = profileRef.current;
      if (!p) return 'No profile';
      try {
        const groupCode = resolveCode(mode, code);
        commitProfile({ ...p, groupCode, alertsSetUp: false });
        commitGroup(store.emptyGroup);
        metaRef.current = {};
        await store.saveMeta(metaRef.current);
        sync();
        return null;
      } catch (e: any) {
        return String(e?.message ?? e);
      }
    },
    [commitGroup, commitProfile, sync],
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
    (pushups: number, abs: number, late = false): LogResult | null => {
      const p = profileRef.current;
      if (!p || (pushups <= 0 && abs <= 0)) return null;
      const day = late ? addDays(dayKey(), -1) : dayKey();
      const clearedBefore = isCleared(totalsByDay(logsRef.current, p.id).get(day));
      const before = statsFor(logsRef.current, p.id, dayKey(), extrasRef.current);
      const entry: LogEntry = {
        id: uuid(),
        playerId: p.id,
        day,
        pushups: Math.max(0, Math.round(pushups)),
        abs: Math.max(0, Math.round(abs)),
        at: new Date().toISOString(),
        ...(late ? { late: true } : {}),
      };
      commitLogs([...logsRef.current, entry]);
      const after = statsFor(logsRef.current, p.id, dayKey(), extrasRef.current);
      const total = totalsByDay(logsRef.current, p.id).get(day)!;
      const clearedNow = !clearedBefore && isCleared(total);
      if (clearedNow && p.groupCode) {
        // Queue the rival alert; the sync sends it now, or once back online today.
        if (late) metaRef.current.pendingLateDay = day;
        else metaRef.current.pendingAlertDay = day;
        store.saveMeta(metaRef.current).then(() => sync());
      } else {
        sync();
      }
      return { clearedNow, levelBefore: before.level, levelAfter: after.level, streak: after.streak, late, day: total };
    },
    [commitLogs, sync],
  );

  /** Undo the last set logged for today, or the last late set logged for yesterday. */
  const undoLast = useCallback(
    async (late = false) => {
      const day = late ? addDays(dayKey(), -1) : dayKey();
      const mine = logsRef.current.filter((l) => l.day === day && !!l.late === late);
      const last = mine[mine.length - 1];
      if (!last) return;
      commitLogs(logsRef.current.filter((l) => l.id !== last.id));
      sync();
    },
    [commitLogs, sync],
  );

  const addExtra = useCallback(
    (day: string, name: string, unit: Unit, amount: number, desc = ''): LogResult | null => {
      const p = profileRef.current;
      if (!p || !name || amount <= 0) return null;
      const before = statsFor(logsRef.current, p.id, dayKey(), extrasRef.current);
      const entry: ExtraEntry = { id: uuid(), day, name, unit, amount, at: new Date().toISOString() };
      if (desc) entry.desc = desc;
      commitExtras([...extrasRef.current, entry]);
      const after = statsFor(logsRef.current, p.id, dayKey(), extrasRef.current);
      sync();
      return {
        clearedNow: false,
        levelBefore: before.level,
        levelAfter: after.level,
        streak: after.streak,
        late: false,
        day: after.today,
      };
    },
    [commitExtras, sync],
  );

  const removeExtra = useCallback(
    (id: string) => {
      commitExtras(extrasRef.current.filter((e) => e.id !== id));
      sync();
    },
    [commitExtras, sync],
  );

  /** Saved on every keystroke; the rival's copy (shared notes only) follows once typing pauses. */
  const setNote = useCallback(
    (day: string, text: string, shared: boolean) => {
      const next = { ...notesRef.current };
      if (text) next[day] = { text, shared };
      else delete next[day];
      notesRef.current = next;
      setNotes(next);
      store.saveNotes(next);
      clearTimeout(noteSync.current);
      noteSync.current = setTimeout(sync, 3000);
    },
    [sync],
  );

  const resetEverything = useCallback(async () => {
    clearTimeout(noteSync.current);
    await store.resetAll();
    profileRef.current = null;
    logsRef.current = [];
    extrasRef.current = [];
    notesRef.current = {};
    groupRef.current = store.emptyGroup;
    metaRef.current = {};
    setProfile(null);
    setLogs([]);
    setExtras([]);
    setNotes({});
    setGroup(store.emptyGroup);
  }, []);

  const myTopic = profile
    ? relay.personalTopic(profile.groupCode ?? 'SOLO' + profile.id.slice(0, 8), profile.id)
    : null;

  return {
    today,
    ready,
    profile,
    logs,
    extras,
    notes,
    group,
    syncing,
    syncError,
    news,
    myTopic,
    clearNews: () => setNews(null),
    sync,
    onboard,
    changeGroup,
    updateProfile,
    logSet,
    undoLast,
    addExtra,
    removeExtra,
    setNote,
    resetEverything,
  };
}

export type AppModel = ReturnType<typeof useApp>;

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { groupCode as newGroupCode, normalizeCode, uuid } from './ids';
import { CoachData, emptyCoach } from './coach/data';
import { MAX_REST_DAYS, needsRest, restDays, swapFor, updateRest } from './coach/injury';
import { emptyFit, FitData } from './fit/data';
import { MAX_CHEERS, newCheers } from './fit/raid';
import { Session } from './fit/week';
import { addDays, buildState, dayKey, DayTotal, isCleared, statsFor, statsFromState, totalsByDay } from './logic';
import { cancelDailyReminder, scheduleDailyReminder } from './notifications';
import { pushSubscription } from './push';
import * as relay from './relay';
import * as store from './storage';
import { AbExercise, ExtraEntry, GroupState, LogEntry, Notes, PlayerState, Profile, SessionInfo, Stat, Swap, Unit } from './types';
import { useWatch } from './watch/useWatch';

export type JoinMode = 'create' | 'join' | 'solo';

export interface LogResult {
  clearedNow: boolean;
  levelBefore: number;
  levelAfter: number;
  streak: number;
  late: boolean; // the reps were for yesterday
  day: DayTotal; // that day's reps so far
  swap?: Swap; // it was a recovery quest
}

export interface SessionResult extends LogResult {
  id: string;
  xp: number;
}

const listOf = (names: string[]) =>
  names.length < 2 ? names.join() : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

const offline = (e: any) => e?.name === 'AbortError' || e instanceof TypeError;

/** What the relay needs to remind this phone, if its owner turned alerts on. Android has its own reminders. */
async function pushSetup(p: Profile, done: string): Promise<relay.PushSetup | null> {
  const sub = await pushSubscription();
  if (!sub) return null;
  return {
    sub,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    hour: p.reminderHour,
    minute: p.reminderMinute,
    done,
  };
}

/** Set or silence the phone's own daily reminder: nobody should be called to train while resting an injury. */
const remind = (p: Profile, c: CoachData) =>
  (needsRest(c.injury) ? cancelDailyReminder() : scheduleDailyReminder(p.reminderHour, p.reminderMinute)).catch(() => {});

export function useApp() {
  const [today, setToday] = useState(dayKey());
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [extras, setExtras] = useState<ExtraEntry[]>([]);
  const [notes, setNotes] = useState<Notes>({});
  const [group, setGroup] = useState<GroupState>(store.emptyGroup);
  const [coach, setCoachState] = useState<CoachData>(emptyCoach);
  const [fit, setFitState] = useState<FitData>(emptyFit);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [news, setNews] = useState<string | null>(null);

  // Refs keep the latest values for async work that outlives a render.
  const logsRef = useRef<LogEntry[]>([]);
  const extrasRef = useRef<ExtraEntry[]>([]);
  const notesRef = useRef<Notes>({});
  const coachRef = useRef<CoachData>(emptyCoach);
  const fitRef = useRef<FitData>(emptyFit);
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

  const syncAgain = useRef(false);
  const restRef = () => restDays(coachRef.current.rests, dayKey());

  const syncOnce = useCallback(async () => {
    const p = profileRef.current;
    if (!p) return;
    const meta = metaRef.current;
    setSyncing(true);
    try {
      if (meta.leaving) {
        await relay.leaveParty(meta.leaving, p.id);
        meta.leaving = undefined;
      }
      const today = dayKey();
      // No reminder today once the quest is cleared, and none at all while resting an injury.
      const resting = needsRest(coachRef.current.injury);
      const cleared = isCleared(totalsByDay(logsRef.current, p.id).get(today));
      const push = await pushSetup(p, resting ? addDays(today, MAX_REST_DAYS) : cleared ? today : '');
      const pushKey = push && JSON.stringify(push);
      // Training alone needs no relay, except for the reminders of the web version.
      const code = p.groupCode ?? (push || meta.pushKey ? relay.soloCode(p.id) : null);
      if (code) {
        const body: relay.SyncRequest = { id: p.id, rev: groupRef.current.rev ?? 0 };
        if (pushKey !== (meta.pushKey ?? null)) body.push = push;
        let hash: string | undefined;
        if (p.groupCode) {
          const mine = buildState(p, logsRef.current, today, extrasRef.current, notesRef.current, restRef(), fitRef.current.cheers);
          hash = JSON.stringify({ ...mine, at: '' });
          if (hash !== meta.lastPublishedHash) body.state = mine;
        }
        const reply = await relay.syncParty(code, body);
        // The party changed while this was on its way: the next round handles the new one.
        if (profileRef.current?.groupCode !== p.groupCode) return;
        if (body.push !== undefined) meta.pushKey = pushKey ?? undefined;
        if (hash) meta.lastPublishedHash = hash;
        if (reply.rev < body.rev) {
          // The relay was set up anew and knows less than this phone.
          meta.lastPublishedHash = undefined;
          meta.pushKey = undefined;
          syncAgain.current = true;
        }

        const merged = new Map<string, PlayerState>(groupRef.current.players.map((s) => [s.id, s]));
        for (const id of reply.gone) merged.delete(id);
        const news: string[] = [];
        const cheers: string[] = [];
        for (const s of reply.members) {
          if (s.id === p.id || !s.name || !s.days || !s.tot) continue;
          const prev = merged.get(s.id);
          if (prev && prev.at >= s.at) continue;
          if (prev && !isCleared(statsFromState(prev, today).today) && isCleared(statsFromState(s, today).today))
            news.push(s.name);
          if (newCheers(p.id, prev, s)) cheers.push(s.name);
          merged.set(s.id, s);
        }
        if (news.length) setNews(`${listOf(news)} cleared today's Daily Quest.`);
        else if (cheers.length) setNews(`${listOf(cheers)} cheered for you.`);
        commitGroup({
          players: [...merged.values()],
          lastSync: new Date().toISOString(),
          rev: reply.rev < body.rev ? 0 : reply.rev,
          alerts: reply.alerts,
        });
      }

      if (p.groupCode) {
        const tell = (key: string, title: string, body: string) =>
          relay.alertParty(p.groupCode!, p.id, key, title, body);
        // Tell the party if I cleared today and that alert hasn't gone out yet.
        if (meta.pendingAlertDay === today) {
          const s = statsFor(logsRef.current, p.id, today, [], restRef());
          const [upper, core] = logsRef.current.findLast((l) => l.day === today)?.swap ?? ['Pushups', p.abExercise];
          const done = await tell(
            `clear-${today}`,
            `[SYSTEM] ${p.name} cleared the Daily Quest`,
            `${s.today.pushups} ${upper.toLowerCase()} and ${s.today.abs} ${core.toLowerCase()}. Streak: ${s.streak}. Your move.`,
          );
          if (done) meta.pendingAlertDay = undefined;
        } else meta.pendingAlertDay = undefined; // a day late is no longer news

        // Tell the party openly when yesterday was filled in late (unless it was undone since).
        const lateDay = meta.pendingLateDay;
        const t = lateDay && totalsByDay(logsRef.current, p.id).get(lateDay);
        if (!t || lateDay !== addDays(today, -1) || !isCleared(t)) meta.pendingLateDay = undefined;
        else if (
          await tell(
            `late-${lateDay}`,
            `[SYSTEM] ${p.name} logged yesterday's quest late`,
            `${t.pushups} pushups and ${t.abs} ${p.abExercise.toLowerCase()} for yesterday. It is marked as late.`,
          )
        )
          meta.pendingLateDay = undefined;
      }
      setSyncError(null);
    } catch (e: any) {
      setSyncError(offline(e) ? 'No connection' : String(e?.message ?? e));
    } finally {
      if (metaRef.current === meta) await store.saveMeta(meta);
      setSyncing(false);
    }
  }, [commitGroup]);

  // One sync at a time; a request made during a sync runs again right after it.
  const syncPromise = useRef<Promise<void> | null>(null);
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

  /** Changes what the coach knows. An injury that needs rest also puts the streak on hold. */
  const setCoach = useCallback(
    (patch: Partial<CoachData>) => {
      const next = { ...coachRef.current, ...patch };
      const rests = updateRest(next.rests, needsRest(next.injury), dayKey());
      const changed = rests !== next.rests;
      coachRef.current = { ...next, rests };
      setCoachState(coachRef.current);
      store.saveCoach(coachRef.current);
      if (changed) {
        if (profileRef.current) remind(profileRef.current, coachRef.current);
        sync();
      }
    },
    [sync],
  );
  /** Changes goals, equipment, the plan or habits. Only cheers ever leave this phone. */
  const setFit = useCallback((change: Partial<FitData> | ((f: FitData) => Partial<FitData>)) => {
    const patch = typeof change === 'function' ? change(fitRef.current) : change;
    fitRef.current = { ...fitRef.current, ...patch };
    setFitState(fitRef.current);
    store.saveFit(fitRef.current);
  }, []);

  const watch = useWatch({ today, extras, coach, fit, setCoach, setFit });
  const { load: loadWatch, disconnect: forgetWatch } = watch;

  // Load saved data once.
  useEffect(() => {
    (async () => {
      const [p, l, x, n, g, m, c, w] = await Promise.all([
        store.loadProfile(),
        store.loadLogs(),
        store.loadExtras(),
        store.loadNotes(),
        store.loadGroup(),
        store.loadMeta(),
        store.loadCoach(),
        store.loadWatch(),
      ]);
      const f = await store.loadFit(c);
      loadWatch(w);
      fitRef.current = f;
      setFitState(f);
      metaRef.current = m;
      profileRef.current = p;
      logsRef.current = l;
      extrasRef.current = x;
      notesRef.current = n;
      groupRef.current = g;
      coachRef.current = c;
      setCoachState(c);
      setProfile(p);
      setLogs(l);
      setExtras(x);
      setNotes(n);
      setGroup(g);
      setReady(true);
      if (p) {
        remind(p, c);
        sync();
      }
    })();
  }, [sync, loadWatch]);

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
    if (!clean) throw new Error('Party codes have 10 characters, like K7QX2-MPA9R. Check it with the friend who sent it.');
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
        const now = new Date().toISOString();
        const p: Profile = { id: uuid(), createdAt: now, groupCode, ...(groupCode ? { joinedAt: now } : {}), ...fields };
        commitProfile(p);
        await remind(p, coachRef.current);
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
        if (groupCode && groupCode === p.groupCode) return null; // already in it
        const joinedAt = groupCode ? new Date().toISOString() : undefined;
        commitProfile({ ...p, groupCode, joinedAt });
        commitGroup(store.emptyGroup);
        metaRef.current = { leaving: p.groupCode ?? metaRef.current.leaving };
        await store.saveMeta(metaRef.current);
        sync();
        return null;
      } catch (e: any) {
        return String(e?.message ?? e);
      }
    },
    [commitGroup, commitProfile, sync],
  );

  /** Takes a profile that was left behind out of the party, for everyone. Returns an error message, or null. */
  const removeMember = useCallback(
    async (member: string) => {
      const p = profileRef.current;
      if (!p?.groupCode) return 'You are not in a party';
      try {
        await relay.removeMember(p.groupCode, p.id, member);
        if (profileRef.current?.groupCode !== p.groupCode) return null; // switched parties meanwhile
        const g = groupRef.current;
        commitGroup({ ...g, players: g.players.filter((x) => x.id !== member) });
        sync();
        return null;
      } catch (e: any) {
        return offline(e) ? 'No connection. Try again when you are online.' : String(e?.message ?? e);
      }
    },
    [commitGroup, sync],
  );

  const updateProfile = useCallback(
    async (patch: Partial<Profile>) => {
      const p = profileRef.current;
      if (!p) return;
      const next = { ...p, ...patch };
      commitProfile(next);
      if (patch.reminderHour !== undefined || patch.reminderMinute !== undefined) {
        await remind(next, coachRef.current);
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
      const before = statsFor(logsRef.current, p.id, dayKey(), extrasRef.current, restRef());
      const swap = swapFor(coachRef.current.injury, p.abExercise);
      const entry: LogEntry = {
        id: uuid(),
        playerId: p.id,
        day,
        pushups: Math.max(0, Math.round(pushups)),
        abs: Math.max(0, Math.round(abs)),
        at: new Date().toISOString(),
        ...(late ? { late: true } : {}),
        ...(!late && swap ? { swap } : {}),
      };
      commitLogs([...logsRef.current, entry]);
      const after = statsFor(logsRef.current, p.id, dayKey(), extrasRef.current, restRef());
      const total = totalsByDay(logsRef.current, p.id).get(day)!;
      const clearedNow = !clearedBefore && isCleared(total);
      if (clearedNow && p.groupCode) {
        // Queue the party alert; the sync sends it now, or once back online today.
        if (late) metaRef.current.pendingLateDay = day;
        else metaRef.current.pendingAlertDay = day;
        store.saveMeta(metaRef.current).then(() => sync());
      } else {
        sync();
      }
      return {
        clearedNow,
        levelBefore: before.level,
        levelAfter: after.level,
        streak: after.streak,
        late,
        day: total,
        swap: entry.swap,
      };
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
    (day: string, name: string, unit: Unit, amount: number, desc = '', trains?: Stat[]): LogResult | null => {
      const p = profileRef.current;
      if (!p || !name || amount <= 0) return null;
      const before = statsFor(logsRef.current, p.id, dayKey(), extrasRef.current, restRef());
      const entry: ExtraEntry = { id: uuid(), day, name, unit, amount, at: new Date().toISOString() };
      if (desc) entry.desc = desc;
      if (trains?.length) entry.trains = trains;
      commitExtras([...extrasRef.current, entry]);
      const after = statsFor(logsRef.current, p.id, dayKey(), extrasRef.current, restRef());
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

  /** Saved on every keystroke; the party's copy (shared notes only) follows once typing pauses. */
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

  const cheer = useCallback(
    (id: string) => {
      const { cheers } = fitRef.current;
      setFit({ cheers: cheers.includes(id) ? cheers.filter((c) => c !== id) : [...cheers, id].slice(-MAX_CHEERS) });
      sync();
    },
    [setFit, sync],
  );

  /** Saves a guided session, or the part of it that was done. */
  const finishSession = useCallback(
    (s: Session, share: number, hard: boolean, from: string): SessionResult | null => {
      const p = profileRef.current;
      if (!p || share <= 0) return null;
      const before = statsFor(logsRef.current, p.id, dayKey(), extrasRef.current, restRef());
      const hits = s.kind === 'run' ? ['Legs'] : [...new Set(s.moves.flatMap((m) => m.hits))];
      const entry: ExtraEntry = {
        id: uuid(),
        day: dayKey(),
        name: s.name,
        unit: 'min',
        amount: Math.max(1, Math.round(s.minutes * share)),
        at: new Date().toISOString(),
        session: { kind: s.kind, hits, hard, share: Math.min(1, Math.round(share * 100) / 100), from },
      };
      commitExtras([...extrasRef.current, entry]);
      const after = statsFor(logsRef.current, p.id, dayKey(), extrasRef.current, restRef());
      sync();
      return {
        id: entry.id,
        xp: after.xp - before.xp,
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

  const rateSession = useCallback(
    (id: string, felt: SessionInfo['felt']) =>
      commitExtras(extrasRef.current.map((e) => (e.id === id && e.session ? { ...e, session: { ...e.session, felt } } : e))),
    [commitExtras],
  );

  const rest = useMemo(() => restDays(coach.rests, today), [coach.rests, today]);

  const resetEverything = useCallback(async () => {
    clearTimeout(noteSync.current);
    const p = profileRef.current;
    if (p?.groupCode) relay.leaveParty(p.groupCode, p.id).catch(() => {});
    forgetWatch();
    await store.resetAll();
    profileRef.current = null;
    logsRef.current = [];
    extrasRef.current = [];
    notesRef.current = {};
    groupRef.current = store.emptyGroup;
    coachRef.current = emptyCoach;
    fitRef.current = emptyFit;
    metaRef.current = {};
    setCoachState(emptyCoach);
    setFitState(emptyFit);
    setProfile(null);
    setLogs([]);
    setExtras([]);
    setNotes({});
    setGroup(store.emptyGroup);
  }, [forgetWatch]);

  return {
    today,
    ready,
    profile,
    logs,
    extras,
    notes,
    group,
    coach,
    rest,
    setCoach,
    fit,
    setFit,
    watch,
    cheer,
    finishSession,
    rateSession,
    syncing,
    syncError,
    news,
    clearNews: () => setNews(null),
    sync,
    onboard,
    changeGroup,
    removeMember,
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

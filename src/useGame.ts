import { useCallback, useEffect, useMemo, useState } from 'react';
import { duelFor, duoStreak, settleDuels, trophiesFor, Trophy, DuelHistory } from './duo';
import { addDays, daysOf, statsFor, totalsByDay, weekStart } from './logic';
import * as store from './storage';
import { AppModel, LogResult } from './useApp';

export type Step =
  | { kind: 'cleared'; result: LogResult }
  | { kind: 'level'; from: number; to: number }
  | { kind: 'duo'; days: number; form: number; newForm: boolean; rival?: string }
  | { kind: 'trophies'; trophies: Trophy[] };

const ORDER = ['cleared', 'level', 'duo', 'trophies'];

/** Everything built on top of the logs: duo streak, weekly duel, trophies, and which celebrations are due. */
export function useGame(app: AppModel) {
  const { today, profile } = app;
  const id = profile?.id ?? '';
  const rival = app.group.players[0];

  const myDays = useMemo(() => totalsByDay(app.logs, id), [app.logs, id]);
  const me = useMemo(() => statsFor(app.logs, id, today, app.extras), [app.logs, app.extras, id, today]);
  const duo = useMemo(() => duoStreak(myDays, rival, today), [myDays, rival, today]);
  const duel = useMemo(() => (rival ? duelFor(myDays, daysOf(rival), weekStart(today)) : null), [myDays, rival, today]);

  const [saved, setSaved] = useState<{ id: string; duels: DuelHistory; seen: store.Seen } | null>(null);
  useEffect(() => {
    let live = true;
    setSaved(null);
    setSteps([]);
    if (id)
      Promise.all([store.loadDuels(), store.loadSeen()]).then(([duels, seen]) => live && setSaved({ id, duels, seen }));
    return () => {
      live = false;
    };
  }, [id]);

  const duels = useMemo(
    () => settleDuels(saved?.duels ?? {}, myDays, app.group.players, today),
    [saved?.duels, myDays, app.group.players, today],
  );
  const trophies = useMemo(() => trophiesFor(myDays, me, duels), [myDays, me, duels]);

  const [steps, setSteps] = useState<Step[]>([]);
  const enqueue = useCallback((more: Step[]) => {
    if (more.length) setSteps((now) => [...now, ...more].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)));
  }, []);

  useEffect(() => {
    if (!saved || saved.id !== id) return;
    if (duels !== saved.duels) store.saveDuels(duels);
    const due: Step[] = [];
    const seen = { ...saved.seen };
    if (duo.today && seen.duoDay !== today) {
      const before = duoStreak(myDays, rival, addDays(today, -1));
      due.push({
        kind: 'duo',
        days: duo.days,
        form: duo.form,
        newForm: duo.form > before.form,
        rival: rival?.name,
      });
      seen.duoDay = today;
    }
    const fresh = trophies.filter((t) => t.earned && !seen.trophies.includes(t.id));
    if (fresh.length) {
      due.push({ kind: 'trophies', trophies: fresh });
      seen.trophies = [...seen.trophies, ...fresh.map((t) => t.id)];
    }
    if (due.length) {
      store.saveSeen(seen);
      enqueue(due);
    }
    if (due.length || duels !== saved.duels) setSaved({ id, duels, seen });
  }, [saved, id, duels, duo, trophies, today, myDays, rival, enqueue]);

  const celebrate = useCallback(
    (r: LogResult) => {
      const due: Step[] = [];
      if (r.clearedNow) due.push({ kind: 'cleared', result: r });
      if (r.levelAfter > r.levelBefore) due.push({ kind: 'level', from: r.levelBefore, to: r.levelAfter });
      enqueue(due);
    },
    [enqueue],
  );
  const next = useCallback(() => setSteps((s) => s.slice(1)), []);

  return { me, myDays, rival, duo, duel, duels, trophies, steps, celebrate, next };
}

export type Game = ReturnType<typeof useGame>;

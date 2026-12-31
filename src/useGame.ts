import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  duelFor,
  DuelHistory,
  leagueFor,
  neighbourOf,
  partyStreak,
  settleDuels,
  trophiesFor,
  Trophy,
  weeksWon,
} from './duo';
import { addDays, daysOf, daysSince, since, statsFor, totalsByDay, weekStart } from './logic';
import * as store from './storage';
import { AppModel, LogResult } from './useApp';

export type Step =
  | { kind: 'cleared'; result: LogResult }
  | { kind: 'level'; from: number; to: number }
  | { kind: 'duo'; days: number; form: number; newForm: boolean; members: string[] }
  | { kind: 'trophies'; trophies: Trophy[] };

const ORDER = ['cleared', 'level', 'duo', 'trophies'];

/** Everything built on top of the logs: party streak, weekly league, trophies, and which celebrations are due. */
export function useGame(app: AppModel) {
  const { today, profile } = app;
  const id = profile?.id ?? '';
  const others = app.group.players;

  const from = profile?.statsFrom;
  const myDays = useMemo(() => totalsByDay(app.logs, id), [app.logs, id]);
  /** The days that count since the player last reset their stats. */
  const freshDays = useMemo(() => daysSince(myDays, from), [myDays, from]);
  const me = useMemo(
    () => statsFor(since(app.logs, from), id, today, since(app.extras, from), app.rest),
    [app.logs, app.extras, id, today, app.rest, from],
  );
  const joined = profile?.joinedAt;
  // The party keeps its streak when a member resets their stats. Alone, it is the player's own.
  const streakDays = others.length ? myDays : freshDays;
  const streakOn = useCallback(
    (day: string) => partyStreak({ days: streakDays, rest: app.rest, joined }, others, day),
    [streakDays, app.rest, joined, others],
  );
  const duo = useMemo(() => streakOn(today), [streakOn, today]);
  const name = profile?.name ?? '';
  const league = useMemo(() => {
    const mine = duelFor(myDays, new Map(), weekStart(today)).mine;
    return leagueFor({ id, name, points: mine }, others, weekStart(today));
  }, [myDays, others, today, id, name]);
  /** The player next to this one in the weekly league: the opponent in the beam battle. */
  const rival = useMemo(() => {
    const next = neighbourOf(league, id);
    return others.find((o) => o.id === next);
  }, [league, others, id]);
  const duel = useMemo(() => (rival ? duelFor(myDays, daysOf(rival), weekStart(today)) : null), [myDays, rival, today]);

  const [saved, setSaved] = useState<{ id: string; duels: DuelHistory; seen: store.Seen } | null>(null);
  useEffect(() => {
    let live = true;
    setSaved(null);
    setSteps([]);
    if (id)
      Promise.all([store.loadDuels(), store.loadSeen()]).then(([duels, seen]) => {
        // Trophies can be earned, and celebrated, again after a reset.
        if (live) setSaved({ id, duels, seen: seen.from === from ? seen : { ...seen, trophies: [], from } });
      });
    return () => {
      live = false;
    };
  }, [id, from]);

  const duels = useMemo(
    () => settleDuels(saved?.duels ?? {}, myDays, others, today),
    [saved?.duels, myDays, others, today],
  );
  const won = useMemo(() => weeksWon(duels, others, today, from), [duels, others, today, from]);
  const trophies = useMemo(() => trophiesFor(freshDays, me, won), [freshDays, me, won]);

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
      const before = streakOn(addDays(today, -1));
      due.push({
        kind: 'duo',
        days: duo.days,
        form: duo.form,
        newForm: duo.form > before.form,
        members: others.map((o) => o.name),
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
  }, [saved, id, duels, duo, trophies, today, streakOn, others, enqueue]);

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

  return { me, myDays, freshDays, others, rival, duo, duel, league, won, trophies, steps, celebrate, next };
}

export type Game = ReturnType<typeof useGame>;

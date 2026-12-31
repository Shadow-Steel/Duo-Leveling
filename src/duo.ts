import { ABS_GOAL, PUSHUP_GOAL } from './config';
import { FORMS } from './fx/engine';
import { addDays, dayKey, DayTotal, daysOf, RestDays, Stats, weekStart, WINDOW_DAYS } from './logic';
import { blocksFor, clearedDaysOf, clearedFromState, countBetween, seasonFor } from './season';
import { PlayerState } from './types';

// ---- Party streak: days in a row that enough of the party cleared ---------------------

export interface PartyStreak {
  days: number;
  today: boolean; // today already counts
  form: number; // power-up form of the streak fighter (index into FORMS)
  done: number; // members who cleared today
  of: number; // members who count today
  need: number; // clears needed today
}

/** Two thirds of the party. With two members that is both. */
export const neededOf = (members: number) => Math.ceil((2 * members) / 3);

/** A phone that hasn't shared anything for this long stops counting, so one lost phone can't end the streak. */
const SILENT_DAYS = 7;

export const formFor = (days: number) =>
  Math.max(
    0,
    FORMS.findLastIndex((f) => days >= f.n),
  );

export interface Me {
  days: Map<string, DayTotal>;
  rest: RestDays;
  joined?: string; // ISO time
}

/** Every cleared day we know of for another member, including the run just before their 60-day window. */
function clearedBy(st: PlayerState): Set<string> {
  const out = clearedFromState(st);
  const windowStart = addDays(st.today, -(WINDOW_DAYS - 1));
  const rest = new Set(st.rest);
  for (let i = 1, left = st.pre; left > 0; i++) {
    const d = addDays(windowStart, -i);
    if (rest.has(d)) continue;
    out.add(d);
    left--;
  }
  return out;
}

const joinedDay = (iso?: string) => (iso ? dayKey(new Date(iso)) : '');

/** Someone training alone powers the fighter with their own streak. */
export function partyStreak(me: Me, others: PlayerState[], today: string): PartyStreak {
  const party = [
    { cleared: clearedDaysOf(me.days), rest: me.rest, from: joinedDay(me.joined), until: '9999' },
    ...others.map((o) => ({
      cleared: clearedBy(o),
      rest: new Set(o.rest) as RestDays,
      from: joinedDay(o.joined),
      until: addDays(o.today, SILENT_DAYS),
    })),
  ];
  const on = (day: string) => {
    // Without others there is no party to join: every day counts.
    const members = others.length ? party.filter((p) => p.from <= day && day <= p.until) : party;
    // Someone who clears on a day off still counts.
    const training = members.filter((p) => !p.rest.has(day) || p.cleared.has(day));
    const done = training.filter((p) => p.cleared.has(day)).length;
    const need = neededOf(training.length);
    const alone = others.length > 0 && members.length < 2;
    return { done, need, of: training.length, met: need > 0 && done >= need && !alone, off: !alone && need === 0 };
  };
  const now = on(today);
  let days = 0;
  for (let d = now.met ? today : addDays(today, -1); ; d = addDays(d, -1)) {
    const { met, off } = on(d);
    if (met) days++;
    else if (!off) break;
  }
  return { days, today: now.met, form: formFor(days), done: now.done, of: now.of, need: now.need };
}

// ---- Weekly duel: up to 100 points a day for quest progress, Monday to Sunday --------

export const dayPoints = (t?: DayTotal) =>
  t ? Math.round(50 * Math.min(1, t.pushups / PUSHUP_GOAL) + 50 * Math.min(1, t.abs / ABS_GOAL)) : 0;

export interface Duel {
  days: { day: string; mine: number; theirs: number }[];
  mine: number;
  theirs: number;
}

export function duelFor(mine: Map<string, DayTotal>, theirs: Map<string, DayTotal>, monday: string): Duel {
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const day = addDays(monday, i);
    return { day, mine: dayPoints(mine.get(day)), theirs: dayPoints(theirs.get(day)) };
  });
  const sum = (k: 'mine' | 'theirs') => days.reduce((n, d) => n + d[k], 0);
  return { days, mine: sum('mine'), theirs: sum('theirs') };
}

export function duelLine(d: Duel, name: string): string {
  const gap = d.mine - d.theirs;
  if (gap === 0) return `You and ${name} are level.`;
  const by = `by ${Math.abs(gap)} points`;
  return gap > 0 ? `You lead ${by}.` : `${name} leads ${by}.`;
}

// ---- Weekly league: everyone's points this week, highest first -----------------------

export interface LeagueRow {
  id: string;
  name: string;
  points: number;
}

export function leagueFor(me: LeagueRow, others: PlayerState[], monday: string): LeagueRow[] {
  const rows = others.map((o) => {
    const days = daysOf(o);
    let points = 0;
    for (let i = 0; i < 7; i++) points += dayPoints(days.get(addDays(monday, i)));
    return { id: o.id, name: o.name, points };
  });
  // Equal points: the others in a fixed order, so every phone shows the same table.
  return [me, ...rows].sort((a, b) => b.points - a.points || (a.id < b.id ? -1 : 1));
}

/** This week's beam battle: the player one place above, or below for whoever leads. */
export function neighbourOf(league: LeagueRow[], id: string): string | undefined {
  const i = league.findIndex((r) => r.id === id);
  return (league[i - 1] ?? league[i + 1])?.id;
}

/** Results of finished duels, by rival and by the Monday they started. */
export type DuelHistory = Record<string, Record<string, [mine: number, theirs: number]>>;

/**
 * Record the duels that are over. A week is over once the rival has shared a state from two days after it,
 * because its Sunday can still be logged late on Monday. Returns the same object when nothing is new.
 */
export function settleDuels(history: DuelHistory, mine: Map<string, DayTotal>, rivals: PlayerState[], today: string) {
  let out = history;
  for (const r of rivals) {
    const theirs = daysOf(r);
    const first = [...theirs.keys()].sort()[0];
    const known = first && [first, joinedDay(r.joined)].sort()[1]; // weeks before they joined don't count
    const windowStart = addDays(r.today, -(WINDOW_DAYS - 1));
    const now = r.today < today ? r.today : today;
    for (let w = addDays(weekStart(now), -7); known && w >= windowStart && addDays(w, 6) >= known; w = addDays(w, -7)) {
      if (now < addDays(w, 8)) continue;
      const d = duelFor(mine, theirs, w);
      const old = out[r.id]?.[w];
      if (old && old[0] === d.mine && old[1] === d.theirs) continue;
      out = { ...out, [r.id]: { ...out[r.id], [w]: [d.mine, d.theirs] } };
    }
  }
  return out;
}

/**
 * Finished weeks in which this player beat everyone. A week waits until every active member's result is in.
 * After a reset, weeks that ended before `from` no longer count.
 */
export function weeksWon(history: DuelHistory, others: PlayerState[], today: string, from = ''): number {
  const active = others
    .filter((o) => addDays(o.today, SILENT_DAYS) >= today)
    .map((o) => ({ id: o.id, from: [joinedDay(o.joined), Object.keys(o.days).sort()[0] ?? '9999'].sort()[1] }));
  let won = 0;
  for (const w of new Set(Object.values(history).flatMap((weeks) => Object.keys(weeks)))) {
    const results = Object.values(history).flatMap((weeks) => (weeks[w] ? [weeks[w]] : []));
    if (addDays(w, 6) < from) continue;
    const waiting = active.some((o) => o.from <= addDays(w, 6) && !history[o.id]?.[w]);
    if (!waiting && results.every(([mine, theirs]) => mine > theirs)) won++;
  }
  return won;
}

// ---- Trophies -------------------------------------------------------------------------

export interface Trophy {
  id: string;
  name: string;
  how: string;
  earned: boolean;
}

export function trophiesFor(mine: Map<string, DayTotal>, s: Stats, won: number): Trophy[] {
  const cleared = clearedDaysOf(mine);
  const years = [...new Set([...cleared].map((d) => d.slice(0, 4)))];
  const block = years.some((y) => blocksFor(cleared, `${y}-12-31`).some((b) => b.state === 'complete'));
  const year = years.some((y) => {
    const season = seasonFor(`${y}-01-01`);
    return !season.warmup && countBetween(cleared, season.first, season.last) === season.length;
  });
  return [
    { id: 'first', name: 'First clear', how: 'Clear your first quest', earned: s.clearedDays >= 1 },
    { id: 'streak7', name: '7-day streak', how: 'Clear 7 days in a row', earned: s.best >= 7 },
    { id: 'push1000', name: '1,000 pushups', how: 'Do 1,000 pushups in total', earned: s.totalPushups >= 1000 },
    { id: 'duel1', name: 'Week won', how: 'Finish a week first in your party', earned: won >= 1 },
    { id: 'streak30', name: '30-day streak', how: 'Clear 30 days in a row', earned: s.best >= 30 },
    { id: 'block', name: 'Perfect block', how: 'Clear every day of a two-month block', earned: block },
    { id: 'streak100', name: '100-day streak', how: 'Clear 100 days in a row', earned: s.best >= 100 },
    { id: 'duel10', name: '10 weeks won', how: 'Finish 10 weeks first in your party', earned: won >= 10 },
    { id: 'year', name: 'Full year', how: 'Clear every day of a season', earned: year },
  ];
}

import { ABS_GOAL, PUSHUP_GOAL } from './config';
import { FORMS } from './fx/engine';
import { addDays, DayTotal, daysOf, isCleared, Stats, weekStart, WINDOW_DAYS } from './logic';
import { blocksFor, clearedDaysOf, clearedFromState, countBetween, seasonFor } from './season';
import { PlayerState } from './types';

// ---- Duo streak: days in a row that both players cleared ------------------------------

export interface DuoStreak {
  days: number;
  today: boolean; // both have cleared today
  form: number; // power-up form of the streak fighter (index into FORMS)
}

export const formFor = (days: number) =>
  Math.max(
    0,
    FORMS.findLastIndex((f) => days >= f.n),
  );

/** Every cleared day we know of for the rival, including the run just before their 60-day window. */
function rivalCleared(st: PlayerState): Set<string> {
  const out = clearedFromState(st);
  const windowStart = addDays(st.today, -(WINDOW_DAYS - 1));
  for (let i = 1; i <= st.pre; i++) out.add(addDays(windowStart, -i));
  return out;
}

/** Without a rival, the player's own streak powers the fighter. */
export function duoStreak(mine: Map<string, DayTotal>, rival: PlayerState | undefined, today: string): DuoStreak {
  const me = clearedDaysOf(mine);
  const them = rival ? rivalCleared(rival) : me;
  const both = (d: string) => me.has(d) && them.has(d);
  let days = 0;
  for (let d = both(today) ? today : addDays(today, -1); both(d); d = addDays(d, -1)) days++;
  return { days, today: both(today), form: formFor(days) };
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
    const known = [...theirs.keys()].sort()[0];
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

export const duelsWon = (history: DuelHistory) =>
  Object.values(history).reduce((n, weeks) => n + Object.values(weeks).filter(([a, b]) => a > b).length, 0);

// ---- Trophies -------------------------------------------------------------------------

export interface Trophy {
  id: string;
  name: string;
  how: string;
  earned: boolean;
}

export function trophiesFor(mine: Map<string, DayTotal>, s: Stats, history: DuelHistory): Trophy[] {
  const cleared = clearedDaysOf(mine);
  const won = duelsWon(history);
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
    { id: 'duel1', name: 'Duel won', how: 'Win a weekly duel', earned: won >= 1 },
    { id: 'streak30', name: '30-day streak', how: 'Clear 30 days in a row', earned: s.best >= 30 },
    { id: 'block', name: 'Perfect block', how: 'Clear every day of a two-month block', earned: block },
    { id: 'streak100', name: '100-day streak', how: 'Clear 100 days in a row', earned: s.best >= 100 },
    { id: 'duel10', name: '10 duels won', how: 'Win 10 weekly duels', earned: won >= 10 },
    { id: 'year', name: 'Full year', how: 'Clear every day of a season', earned: year },
  ];
}

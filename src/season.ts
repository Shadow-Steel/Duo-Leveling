import { SEASON_FIRST_YEAR } from './config';
import { addDays, DayTotal, daysOf, isCleared, parseDay } from './logic';
import { PlayerState } from './types';

// A season is one calendar year. Days before the first season are the warm-up.

export interface Season {
  year: number;
  first: string;
  last: string;
  length: number;
  warmup: boolean;
  startsIn: number; // days until the season starts (0 once it is running)
  day: number; // today's day number in the season, from 1 (0 during the warm-up)
}

/** Whole days from `a` to `b`. Rounding absorbs daylight-saving hours. */
export const daysBetween = (a: string, b: string) =>
  Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86400000);

export function seasonFor(today: string): Season {
  const year = Math.max(SEASON_FIRST_YEAR, Number(today.slice(0, 4)));
  const first = `${year}-01-01`;
  const last = `${year}-12-31`;
  const warmup = today < first;
  return {
    year,
    first,
    last,
    length: daysBetween(first, last) + 1,
    warmup,
    startsIn: warmup ? daysBetween(today, first) : 0,
    day: warmup ? 0 : daysBetween(first, today) + 1,
  };
}

export function clearedDaysOf(days: Map<string, DayTotal>): Set<string> {
  const out = new Set<string>();
  for (const [d, t] of days) if (isCleared(t)) out.add(d);
  return out;
}

export function countBetween(cleared: Set<string>, from: string, to: string): number {
  let n = 0;
  for (const d of cleared) if (d >= from && d <= to) n++;
  return n;
}

// ---- A whole season as one short string (one bit per day, 4 days per hex digit) ------

export function encodeSeason(cleared: Set<string>, year: number): string {
  const { first, length } = seasonFor(`${year}-01-01`);
  let hex = '';
  for (let i = 0; i < length; i += 4) {
    let nibble = 0;
    for (let b = 0; b < 4; b++) if (cleared.has(addDays(first, i + b))) nibble |= 1 << b;
    hex += nibble.toString(16);
  }
  return hex;
}

export function decodeSeason(hex: string, year: number): Set<string> {
  const out = new Set<string>();
  const first = `${year}-01-01`;
  for (let i = 0; i < hex.length; i++) {
    const nibble = parseInt(hex[i], 16) || 0;
    for (let b = 0; b < 4; b++) if (nibble & (1 << b)) out.add(addDays(first, i * 4 + b));
  }
  return out;
}

/** Every cleared day we know of for a rival: the recent window plus their season so far. A reset leaves them all in. */
export function clearedFromState(st: PlayerState): Set<string> {
  const out = clearedDaysOf(daysOf(st));
  if (st.season) for (const d of decodeSeason(st.season.bits, st.season.y)) out.add(d);
  return out;
}

export const clearedSince = (cleared: Set<string>, from?: string): Set<string> =>
  from ? new Set([...cleared].filter((d) => d >= from)) : cleared;

// ---- Perfect blocks: two-month stretches with every single day cleared ---------------

export interface Block {
  label: string;
  first: string;
  last: string;
  length: number;
  cleared: number;
  state: 'complete' | 'live' | 'missed' | 'upcoming';
}

const BLOCK_LABELS = ['JAN–FEB', 'MAR–APR', 'MAY–JUN', 'JUL–AUG', 'SEP–OCT', 'NOV–DEC'];

export function blocksFor(cleared: Set<string>, today: string): Block[] {
  const { year } = seasonFor(today);
  return BLOCK_LABELS.map((label, i) => {
    const first = `${year}-${String(i * 2 + 1).padStart(2, '0')}-01`;
    const next = i === 5 ? `${year + 1}-01-01` : `${year}-${String(i * 2 + 3).padStart(2, '0')}-01`;
    const last = addDays(next, -1);
    const length = daysBetween(first, next);
    const n = countBetween(cleared, first, last);
    // Yesterday can still be logged late, so only days before it are final.
    const settled = addDays(today, -2) < last ? addDays(today, -2) : last;
    const settledDays = settled < first ? 0 : daysBetween(first, settled) + 1;
    const missed = countBetween(cleared, first, settled) < settledDays;
    const state = n === length ? 'complete' : missed ? 'missed' : today < first ? 'upcoming' : 'live';
    return { label, first, last, length, cleared: n, state };
  });
}

/** One line on who is in front, counted in cleared days. */
export function leadLine(mine: number, theirs: number, name: string): string {
  const gap = Math.abs(mine - theirs);
  if (gap === 0) return `You and ${name} are level.`;
  const days = `${gap} day${gap === 1 ? '' : 's'}`;
  return mine > theirs ? `You are ${days} ahead of ${name}.` : `${name} is ${days} ahead of you.`;
}

import { emptyCoach } from '../src/coach/data';
import { emptyFit, FitData, Goal, NumberGoal } from '../src/fit/data';
import { goalFrom, newDraft, readGoal } from '../src/fit/goals';
import type { ExtraEntry, LogEntry, SessionInfo } from '../src/types';

export const ME = 'aaaaaaaa-1111';
export const WED = '2026-12-23';
export const coach = emptyCoach;

/** A goal as the wizard would save it. */
export function goal(text: string, over: Partial<ReturnType<typeof newDraft>> = {}, today = WED): Goal {
  return goalFrom({ ...newDraft(today, true), ...readGoal(text), text, ...over }, undefined, today);
}
export const fitWith = (goals: Goal[], over: Partial<FitData> = {}): FitData => ({
  ...emptyFit,
  goals,
  main: goals[0]?.id ?? null,
  ...over,
});
export const numbers = (g: Goal, log: NumberGoal['log']): Goal => ({ ...(g as NumberGoal), log });

let n = 0;
export const log = (day: string, pushups: number, abs: number, over: Partial<LogEntry> = {}): LogEntry => ({
  id: `l${n++}`,
  playerId: ME,
  day,
  pushups,
  abs,
  at: `${day}T18:00:00`,
  ...over,
});
export const session = (day: string, over: Partial<SessionInfo> = {}, name = 'Push and pull', amount = 25): ExtraEntry => ({
  id: `s${n++}`,
  day,
  name,
  unit: 'min',
  amount,
  at: `${day}T18:30:00`,
  session: { kind: 'lift', hits: ['Chest', 'Back'], hard: true, share: 1, ...over },
});

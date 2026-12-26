import { useMemo } from 'react';
import { ageOn } from '../coach/body';
import { mainGoal, Measures } from '../fit/goals';
import { levelOn, nextDay, sessionOn, setsFor, todaysSession, weekPlan } from '../fit/week';
import type { AppModel } from '../useApp';
import { bodyOn, easyZone, trainedWith } from '../watch/body';

/** The heart rates of an easy run, or 'age' when only the player's age is missing. */
export type Zone = [number, number] | 'age' | null;

/** The training week as it stands now, with today adjusted to how the player feels and what their watch saw. */
export function usePlan(app: AppModel) {
  const { today, fit, extras, coach, logs } = app;
  const playerId = app.profile!.id;
  const watch = app.watch.data;
  return useMemo(() => {
    const ctx = { today, injury: coach.injury, extras, watch };
    const measures: Measures = { today, playerId, logs, coach };
    const level = levelOn(fit, today, watch);
    const week = weekPlan(fit, ctx);
    const session = todaysSession(fit, ctx);
    const trained = trainedWith(extras, watch);
    const age = ageOn(coach, today);
    const zone: Zone = !watch.on.includes('heart') ? null : age ? easyZone(age) : 'age';
    return {
      ctx,
      measures,
      level,
      week,
      session,
      /** Guided sessions, extra workouts and what only the watch saw. */
      trained,
      done: sessionOn(trained, today, session?.kind),
      sets: setsFor(fit, today, level),
      next: nextDay(week, today),
      goal: mainGoal(fit.goals, fit.main),
      /** Last night and today, next to what is usual for this player. */
      body: bodyOn(watch, today),
      zone,
    };
  }, [today, fit, extras, coach, logs, watch, playerId]);
}

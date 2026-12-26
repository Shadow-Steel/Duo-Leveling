import { useMemo } from 'react';
import { mainGoal, Measures } from '../fit/goals';
import { levelOn, nextDay, sessionOn, setsFor, todaysSession, weekPlan } from '../fit/week';
import type { AppModel } from '../useApp';

/** The training week as it stands now, with today adjusted to how the player feels. */
export function usePlan(app: AppModel) {
  const { today, fit, extras, coach, logs } = app;
  const playerId = app.profile!.id;
  return useMemo(() => {
    const ctx = { today, injury: coach.injury, extras };
    const measures: Measures = { today, playerId, logs, coach };
    const level = levelOn(fit, today);
    const week = weekPlan(fit, ctx);
    return {
      ctx,
      measures,
      level,
      week,
      session: todaysSession(fit, ctx),
      done: sessionOn(extras, today),
      sets: setsFor(fit, today, level),
      next: nextDay(week, today),
      goal: mainGoal(fit.goals, fit.main),
    };
  }, [today, fit, extras, coach, logs, playerId]);
}

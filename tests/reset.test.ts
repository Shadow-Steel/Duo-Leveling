import assert from 'node:assert/strict';
import { test } from 'node:test';
import { partyStreak, settleDuels, weeksWon } from '../src/duo';
import { addDays, buildState, since, statsFor, statsFromState, totalsByDay } from '../src/logic';
import type { PlayerState } from '../src/types';
import { log, ME, session } from './helpers';

const NEW_YEAR = '2027-01-01';
const me = { id: ME, name: 'Me', abExercise: 'Sit-ups', joinedAt: '2026-09-01T08:00:00' };
const reset = { ...me, statsFrom: NEW_YEAR };
/** A cleared quest on every one of the `n` days up to `last`. */
const daily = (last: string, n: number) => Array.from({ length: n }, (_, i) => log(addDays(last, i - n + 1), 20, 30));
const old = daily('2026-12-31', 90);
const workouts = [session('2026-12-30')];
const none: ReadonlySet<string> = new Set();
const state = (p: typeof me & { statsFrom?: string }, logs = old, today = NEW_YEAR): PlayerState =>
  buildState(p, logs, today, workouts, { '2026-12-30': { text: 'Felt strong', shared: true } });

test('a reset takes the shared stats to zero, however long the streak was', () => {
  assert.equal(statsFromState(state(me), NEW_YEAR).streak, 90);
  const s = state(reset);
  assert.deepEqual(s.tot, { p: 0, a: 0, c: 0, best: 0, xp: 0 });
  assert.deepEqual(s.stats, [0, 0, 0, 0, 0, 0]);
  const seen = statsFromState(s, NEW_YEAR);
  assert.equal(seen.streak, 0);
  assert.equal(seen.level, 1);
});

test('a reset keeps the workouts and notes', () => {
  const s = state(reset);
  assert.equal(s.notes?.['2026-12-30'], 'Felt strong');
  assert.equal(s.extras?.['2026-12-30'].length, 1);
});

test('both phones agree on the stats after a reset, also once it is older than the shared days', () => {
  for (const n of [1, 5, 60, 61, 100]) {
    const today = addDays(NEW_YEAR, n - 1);
    const logs = [...old, ...daily(today, n)];
    const mine = statsFor(since(logs, NEW_YEAR), ME, today, since(workouts, NEW_YEAR));
    const theirs = statsFromState(state(reset, logs, today), today);
    assert.equal(mine.streak, n);
    assert.equal(theirs.streak, n);
    assert.equal(theirs.xp, mine.xp);
    assert.equal(theirs.xp, n * 120);
  }
});

test("a reset leaves the party's streak, week and raid alone", () => {
  const party = (p: PlayerState) =>
    partyStreak({ days: totalsByDay(old, ME), rest: none, joined: me.joinedAt }, [p], '2026-12-31').days;
  assert.equal(party(state(me)), 90);
  assert.equal(party(state(reset)), party(state(me)));
  assert.deepEqual(state(reset).days, state(me).days);
  assert.deepEqual(state(reset).raid, state(me).raid);
});

test('weeks won before the reset no longer count, the running week does', () => {
  const today = '2027-01-05';
  const friend = { ...buildState(me, [log('2026-12-14', 1, 1)], today), id: 'bbbbbbbb-2222' };
  const history = settleDuels({}, totalsByDay(old, ME), [friend], today);
  assert.equal(weeksWon(history, [friend], today), 3); // from 14, 21 and 28 December
  assert.equal(weeksWon(history, [friend], today, NEW_YEAR), 1);
});

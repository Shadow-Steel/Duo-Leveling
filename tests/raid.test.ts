import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extraXpOn, recentWorkouts } from '../src/extras';
import { emptyFit } from '../src/fit/data';
import { BOSSES, bossOf, cheeredBy, cheerId, damageByDay, feedOf, newCheers, newsOf, newsText, raidOf } from '../src/fit/raid';
import { recovery, review, sessionWeeks, weekToReview } from '../src/fit/recovery';
import { addDays, buildState, daysOf, totalsByDay } from '../src/logic';
import type { PlayerState } from '../src/types';
import { log, ME, session, WED } from './helpers';

const me = { id: ME, name: 'Me', abExercise: 'Sit-ups' };
const none = new Set<string>();

test('the raid counts quests and sessions from Monday', () => {
  const logs = ['2026-12-20', '2026-12-21', '2026-12-22'].map((d) => log(d, 20, 30));
  const extras = [session('2026-12-20'), session('2026-12-21'), session('2026-12-21'), session(WED, { share: 0.5 })];
  const raid = damageByDay(extras, WED);
  assert.deepEqual(raid, { '2026-12-20': 30, '2026-12-21': 30, [WED]: 15 });
  const r = raidOf([{ id: ME, name: 'Me', days: totalsByDay(logs, ME), raid, rest: none }], WED);
  assert.deepEqual(r.damage, [{ id: ME, name: 'Me', points: 65 }]);
  assert.deepEqual([r.hp, r.left, r.daysLeft], [120, 55, 5]);
  // Older versions of the app don't share sessions.
  const old = raidOf([{ id: 'b', name: 'Sam', days: totalsByDay(logs, ME), rest: new Set(['2026-12-21']) }], WED);
  assert.equal(old.damage[0].points, 20);
  assert.equal(old.hp, 100);
  assert.equal(raidOf([{ id: 'b', name: 'S', days: new Map(), raid: { [WED]: 9999 }, rest: none }], WED).damage[0].points, 30);
});

test('a new boss every week', () => {
  const four = [0, 7, 14, 21].map((n) => bossOf(addDays(WED, n)));
  assert.equal(new Set(four).size, BOSSES.length);
  assert.equal(bossOf('2026-12-21'), bossOf('2026-12-27'));
  assert.ok(bossOf('2025-01-01') >= 0);
});

test('the snapshot carries news, damage and cheers, and stays small', () => {
  const logs = [log('2026-12-22', 20, 10), log('2026-12-22', 0, 20), log('2026-12-21', 20, 30, { late: true })];
  const st = buildState(me, logs, WED, [session(WED, {}, 'Legs and core')], {}, none, ['bbbbbbbb:1']);
  assert.deepEqual(st.feed!.map(newsText), ['trained legs and core', 'cleared the daily quest']);
  assert.deepEqual(st.raid, { [WED]: 30 });
  assert.deepEqual(st.cheers, ['bbbbbbbb:1']);
  assert.deepEqual(daysOf(st).get('2026-12-22'), { pushups: 20, abs: 30 });
  const many = Array.from({ length: 60 }, (_, i) => log(addDays(WED, -i), 25, 35));
  const lots = Array.from({ length: 60 }, (_, i) => session(addDays(WED, -i)));
  assert.ok(JSON.stringify(buildState(me, many, WED, lots)).length < 4500);
});

test('news: milestones, runs, and nothing private', () => {
  const logs = [log(WED, 20, 30)];
  const news = newsOf(logs, [session('2026-12-22', { kind: 'run' }, 'Run and walk')], ME, WED, () => 30);
  assert.deepEqual(news.map(newsText), ['reached a 30 day streak', 'finished a run']);
});

test('cheers find their way back', () => {
  const now = Date.parse(`${WED}T20:00:00`);
  const theirs = buildState({ ...me, id: 'bbbbbbbb-2222', name: 'Sam' }, [log(WED, 20, 30, { playerId: 'bbbbbbbb-2222' })], WED);
  const mine = newsOf([log(WED, 20, 30)], [], ME, WED, () => 1);
  const feed = feedOf({ id: ME, name: 'Me', feed: mine }, [theirs], now);
  assert.deepEqual(feed.map((f) => f.name).sort(), ['Me', 'Sam']);
  const id = cheerId(ME, mine[0][0]);
  const cheering: PlayerState = { ...theirs, cheers: [id] };
  assert.deepEqual(cheeredBy(id, [cheering]), ['Sam']);
  assert.equal(newCheers(ME, theirs, cheering), true);
  assert.equal(newCheers(ME, cheering, cheering), false);
  assert.equal(newCheers(ME, undefined, cheering), false);
  assert.equal(feedOf({ id: ME, name: 'Me', feed: [] }, [{ ...theirs, feed: 'x' as never }], now).length, 0);
});

test('sessions earn XP inside the daily limit, and are not own workouts', () => {
  assert.equal(extraXpOn([session(WED)], WED), 60);
  assert.equal(extraXpOn([session(WED, { share: 0.5 })], WED), 30);
  assert.equal(extraXpOn([session(WED), session(WED)], WED), 100);
  assert.deepEqual(recentWorkouts([session(WED)], 5), []);
});

test('muscles recover with time', () => {
  const at = (h: string) => Date.parse(`${WED}T${h}:00:00`);
  const logs = [log('2026-12-22', 20, 30)];
  const now = recovery(logs, [], ME, WED, at('06'));
  assert.equal(now.Chest, 50);
  assert.equal(now.Core, 50);
  assert.equal(now.Legs, 100);
  const legs = recovery([], [session('2026-12-22', { hits: ['Legs'], felt: 'Hard' })], ME, WED, at('18'));
  assert.equal(legs.Legs, Math.round((23.5 / 72) * 100));
  assert.equal(recovery([], [session(WED, { kind: 'move', hits: [] })], ME, WED, at('20')).Legs, 100);
});

test('the Sunday check', () => {
  const extras = [session('2026-12-21'), session('2026-12-14')];
  assert.equal(weekToReview(emptyFit, extras, WED), null);
  assert.equal(weekToReview(emptyFit, extras, '2026-12-27'), '2026-12-21');
  assert.equal(weekToReview(emptyFit, extras, '2026-12-28'), '2026-12-21');
  assert.equal(weekToReview(emptyFit, [], '2026-12-27'), null);
  assert.deepEqual(sessionWeeks(extras, WED, 3), [0, 1, 1]);
  const easy = { ...emptyFit, ...review({ ...emptyFit, add: 3 }, '2026-12-21', 'Easy', true) };
  assert.equal(easy.add, 5);
  assert.equal(review(easy, '2026-12-21', 'Right', true).add, 4);
  assert.equal(review(easy, '2026-12-21', 'Easy', false).add, 3);
  assert.equal(review(easy, '2026-12-28', 'Right', true).add, 6);
});

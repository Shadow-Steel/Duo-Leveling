import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyCoach } from '../src/coach/data';
import { goalsFromCoach } from '../src/fit/data';
import { complete, doneThisWeek, draftOf, goalFrom, goalShare, newDraft, onTrack, paceOf, reached, readGoal, refuseWeight, stateText } from '../src/fit/goals';
import { coach, goal, log, ME, numbers, WED } from './helpers';

const m = { today: WED, playerId: ME, logs: [], coach };

test('reads goals in the player\'s own words', () => {
  const read = (t: string) => {
    const r = readGoal(t);
    return [r.kind, r.kind === 'days' ? r.perWeek : r.to, r.unit, r.focus.join()];
  };
  assert.deepEqual(read('Do 10 pull-ups in a row'), ['number', '10', 'pull-ups', 'pull,core']);
  assert.deepEqual(read('Run 5 km'), ['number', '5', 'km', 'run']);
  assert.deepEqual(read('Run 5k in 30 minutes'), ['number', '30', 'minutes', 'run']);
  assert.deepEqual(read('Lose 6 kg'), ['number', '6', 'kg lost', 'run']);
  assert.deepEqual(read('Bench 62,5 kg'), ['number', '62.5', 'kg', 'push']);
  assert.deepEqual(read('100 push-ups in a day'), ['number', '100', 'push-ups in a day', 'push']);
  assert.deepEqual(read('Sleep 7 hours, 5 nights a week'), ['days', 5, '', 'rest']);
  assert.deepEqual(read('Stretch every morning'), ['days', 7, '', 'move']);
  assert.deepEqual(read('Train twice a week')[1], 2);
  assert.equal(readGoal('Play football with my kids without getting tired').kind, 'steps');
  assert.deepEqual(readGoal('Get stronger').focus, ['push', 'pull', 'legs']);
  assert.deepEqual(readGoal('Learn to paint').focus, []);
});

test('the wizard only lets a finished step pass', () => {
  const d = { ...newDraft(WED, true), kind: 'number' as const };
  assert.equal(complete({ ...d, text: 'ab' }, 1, WED), false);
  assert.equal(complete({ ...d, from: '2', to: '' }, 2, WED), false);
  assert.equal(complete({ ...d, from: '5', to: '5' }, 2, WED), false);
  assert.equal(complete({ ...d, from: '2,5', to: '5' }, 2, WED), true);
  assert.equal(complete({ ...d, from: 'two', to: '5' }, 2, WED), false);
  assert.equal(complete({ ...d, date: WED }, 3, WED), false);
  assert.equal(complete({ ...d, date: '' }, 3, WED), true);
  assert.equal(complete({ ...d, focus: [] }, 4, WED), false);
});

test('a hasty date gets a kinder one', () => {
  const draft = (text: string, from: string, date: string) => ({ ...newDraft(WED, true), ...readGoal(text), text, from, date });
  assert.equal(paceOf(draft('Lose 10 kg', '0', '2027-01-20'), WED)?.ok, false);
  const kind = paceOf(draft('Lose 10 kg', '0', '2027-01-20'), WED)!.date;
  assert.equal(paceOf(draft('Lose 10 kg', '0', kind), WED)?.ok, true);
  assert.equal(paceOf(draft('Run 5 km', '0', '2027-01-13'), WED)?.ok, false);
  assert.equal(paceOf(draft('Do 10 pull-ups', '2', '2027-06-23'), WED)?.ok, true);
  assert.equal(paceOf(draft('Do 10 pull-ups', '2', ''), WED), null);
});

test('weight goals are only for adults, and end at a healthy weight', () => {
  const body = (years: number, kg: number) => ({ ...emptyCoach, height: 180, age: { years, on: WED }, weights: [[WED, kg]] as [string, number][] });
  const draft = { ...newDraft(WED, true), ...readGoal('Lose 6 kg'), text: 'Lose 6 kg', from: '0' };
  assert.equal(refuseWeight(draft, emptyCoach, WED)?.body, true);
  assert.match(refuseWeight(draft, body(16, 90), WED)!.text, /adults/);
  assert.equal(refuseWeight(draft, body(30, 90), WED), null);
  assert.match(refuseWeight(draft, body(30, 62), WED)!.text, /underweight/);
  const gain = { ...newDraft(WED, true), ...readGoal('Gain to weigh 105 kg'), text: 'Gain to weigh 105 kg', from: '90' };
  assert.match(refuseWeight(gain, body(30, 90), WED)!.text, /healthy goal/);
  const bench = { ...newDraft(WED, true), ...readGoal('Bench 100 kg'), text: 'Bench 100 kg', from: '60' };
  assert.equal(refuseWeight(bench, emptyCoach, WED), null);
});

test('progress: numbers, days, steps', () => {
  const pull = numbers(goal('Do 10 pull-ups', { from: '2', date: '2027-03-17' }), [[WED, 2], [WED, 6]]);
  assert.equal(goalShare(pull, m), 50);
  assert.equal(stateText(pull, m), '6 of 10 pull-ups');
  assert.equal(onTrack(pull, m), true);
  assert.equal(onTrack(pull, { ...m, today: '2027-03-10' }), false);
  const faster = numbers(goal('Run 5k in 25 minutes', { from: '30' }), [[WED, 30], [WED, 24]]);
  assert.equal(reached(faster, m), true);
  assert.equal(stateText(faster, m), 'Reached');
  const days = { ...goal('Stretch 3 times a week'), did: ['2026-12-20', '2026-12-21', WED] } as never;
  assert.equal(doneThisWeek(days, WED), 2);
  assert.equal(goalShare(days, m), 67);
  assert.equal(reached({ ...(days as object), did: ['2026-12-21', '2026-12-22', WED] } as never, m), false);
  const steps = goal('Do a handstand', { kind: 'steps', steps: ['Wall hold', ' ', 'Free'] });
  assert.equal(steps.kind === 'steps' && steps.steps.length, 2);
});

test('pushup and weight goals fill in by themselves', () => {
  const g = goal('100 push-ups in a day', { from: '20' });
  const logs = [log('2026-12-21', 40, 30), log('2026-12-22', 60, 30, { swap: ['Slow squats', 'Sit-ups'] })];
  assert.equal(stateText(g, { ...m, logs }), '40 of 100 push-ups in a day');
  const w = goal('Lose 6 kg', { from: '0' });
  const weights: [string, number][] = [['2026-12-20', 90], ['2026-12-25', 88.5]];
  assert.equal(stateText(w, { ...m, today: '2026-12-25', coach: { ...coach, weights } }), '1.5 of 6 kg lost');
  assert.equal(stateText(w, m), '0 of 6 kg lost');
});

test('editing a goal keeps what was reached', () => {
  const old = numbers(goal('Do 10 pull-ups', { from: '2' }), [['2026-12-01', 2], [WED, 5]]);
  const again = goalFrom({ ...draftOf(old, true), text: 'Do 12 pull-ups', to: '12' }, old, WED);
  assert.equal(again.kind === 'number' && again.log.length, 2);
  assert.equal(again.id, old.id);
  const steps = { ...goal('Handstand', { kind: 'steps', steps: ['a', 'b'] }), steps: [{ text: 'a', done: true }, { text: 'b', done: false }] } as never;
  const changed = goalFrom({ ...draftOf(steps, true), steps: ['a', 'c'] }, steps, WED);
  assert.deepEqual(changed.kind === 'steps' && changed.steps, [{ text: 'a', done: true }, { text: 'c', done: false }]);
});

test('goals from the coach move over', () => {
  const old = {
    ...emptyCoach,
    weights: [['2026-12-20', 88]] as [string, number][],
    goals: [
      { id: 'a', kind: 'Fitness' as const, text: '40 pushups in a day', auto: { what: 'pushups' as const, from: 20, to: 40 }, done: 0 },
      { id: 'b', kind: 'Weight' as const, text: 'Reach 80 kg', auto: { what: 'weight' as const, from: 90, to: 80 }, done: 0 },
      { id: 'c', kind: 'Looks' as const, text: 'See my abs', done: 40 },
    ],
  };
  const [a, b, c] = goalsFromCoach(old, WED, readGoal);
  const now = { ...m, coach: old, logs: [log(WED, 30, 30)] };
  assert.equal(goalShare(a, now), 50);
  assert.equal(goalShare(b, now), 20);
  assert.equal(goalShare(c, now), 40);
  assert.ok([a, b, c].every((g) => g.focus.length));
});

test('a goal that goes down reads the right way round', () => {
  const g = goal('Run 5 km in 25 minutes', { from: '32' });
  assert.equal(g.kind, 'number');
  assert.equal(stateText(numbers(g, [[WED, 32], [WED, 29.5]]), m), '29.5 minutes, goal 25');
});

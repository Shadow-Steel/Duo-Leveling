import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toggleGoalDay, toggleGoalStep } from '../src/fit/edit';
import { goalFrom, draftOf } from '../src/fit/goals';
import type { DaysGoal, NumberGoal, StepsGoal } from '../src/fit/data';
import { levelOn, sessionOn, todaysSession, weekPlan } from '../src/fit/week';
import { addDays, buildState } from '../src/logic';
import {
  absorb,
  activityOn,
  beatsIn,
  bodyOn,
  cardioMinutes,
  easyZone,
  emptyHaul,
  Haul,
  hoursText,
  only,
  restWeeks,
  trainedWith,
} from '../src/watch/body';
import { Activity, emptyWatch, exerciseNamed, exerciseOf, WatchData } from '../src/watch/data';
import { canFill, fillGoals, fillWeight, ruleOf } from '../src/watch/goals';
import { coach, fitWith, goal, session, WED } from './helpers';

const at = (day: string, time: string) => Date.parse(`${day}T${time}:00`);
const now = new Date(`${WED}T09:00:00`);
const connected: WatchData = { ...emptyWatch, brand: 'samsung', on: ['sleep', 'heart', 'steps', 'work', 'weight'] };
const haul = (over: Partial<Haul>): Haul => ({
  ...emptyHaul('2026-12-01'),
  on: ['sleep', 'heart', 'steps', 'work'],
  ...over,
});
const night = (day: string, from: string, to: string): [number, number] => [at(addDays(day, -1), from), at(day, to)];
const act = (day: string, over: Partial<Activity> = {}, time = '17:00'): Activity => ({
  id: `${day}${time}`,
  day,
  at: new Date(at(day, time)).toISOString(),
  name: 'Football',
  kind: 'sport',
  min: 62,
  hr: 141,
  ...over,
});
/** Ten usual nights of seven hours, and a usual heart rate of 57. */
const steady = (last: WatchData['days'][string]): WatchData => ({
  ...connected,
  days: Object.fromEntries([
    ...Array.from({ length: 10 }, (_, i) => [addDays(WED, -i - 1), { sleep: 420, rest: 57, steps: 6000 }] as const),
    [WED, last],
  ]),
});

test('a night belongs to the day of waking up, and two apps that wrote it down count once', () => {
  const w = absorb(
    connected,
    haul({
      asleep: [
        night(WED, '23:00', '03:00'),
        [at(WED, '03:20'), at(WED, '06:30')], // awake in between
        night(WED, '23:10', '06:00'), // the same night from another app
        [at('2026-12-22', '14:00'), at('2026-12-22', '15:00')], // only a nap
      ],
    }),
    now,
  );
  assert.equal(w.days[WED].sleep, 450);
  assert.equal(w.days['2026-12-22'], undefined);
  assert.equal(hoursText(336), '5 h 36');
  assert.equal(hoursText(60), '1 h 00');
});

test('without a resting heart rate the quietest half hour of the night stands in for it', () => {
  const beats: Haul['beats'] = [
    [at(WED, '02:00'), 58.4],
    [at(WED, '03:00'), 54.2],
    [at(WED, '08:30'), 49], // awake, or a wrong reading: not part of the night
  ];
  const w = absorb(connected, haul({ asleep: [night(WED, '23:00', '06:30')], beats }), now);
  assert.deepEqual([w.days[WED].rest, w.days[WED].by], [54, 'night']);
  const better = absorb(
    connected,
    haul({ asleep: [night(WED, '23:00', '06:30')], beats, rests: [[at(WED, '07:00'), 57]] }),
    now,
  );
  assert.deepEqual([better.days[WED].rest, better.days[WED].by], [57, undefined]);
});

test('new numbers replace the days they know, and leave the rest alone', () => {
  const old: WatchData = {
    ...connected,
    days: {
      '2026-12-10': { steps: 100, sleep: 400 },
      '2026-12-22': { steps: 200, sleep: 410 },
      '2026-01-01': { steps: 5 },
    },
    activities: [act('2026-12-10'), act('2026-12-22')],
  };
  const w = absorb(
    old,
    { ...emptyHaul('2026-12-20'), on: ['steps', 'work'], steps: { '2026-12-19': 9, '2026-12-22': 7000, [WED]: 0 } },
    now,
  );
  assert.deepEqual(w.days['2026-12-10'], { steps: 100, sleep: 400 });
  assert.deepEqual(w.days['2026-12-22'], { steps: 7000, sleep: 410 });
  assert.equal(w.days['2026-12-19'], undefined, 'the first day is only known in part');
  assert.equal(w.days[WED], undefined, 'no steps yet is not zero steps');
  assert.equal(w.days['2026-01-01'], undefined, 'too old to keep');
  assert.deepEqual(
    w.activities.map((a) => a.day),
    ['2026-12-10'],
  );
});

test('one workout that two apps wrote down is one workout', () => {
  const { id, day, ...a } = act('2026-12-22', { hr: undefined });
  const w = absorb(
    connected,
    haul({
      work: [
        { id: 'a', ...a },
        { id: 'b', ...a, min: 60, hr: 140, km: 5 },
      ],
    }),
    now,
  );
  assert.deepEqual(
    w.activities.map((x) => [x.id, x.day]),
    [['b', '2026-12-22']],
  );
});

test('a short night or a high heart rate makes today easier, but only against a known usual', () => {
  assert.deepEqual(bodyOn(steady({ sleep: 336, rest: 57 }), WED).low, ['sleep']);
  assert.deepEqual(bodyOn(steady({ sleep: 430, rest: 62 }), WED).low, ['heart']);
  assert.deepEqual(bodyOn(steady({ sleep: 361, rest: 61 }), WED).low, []);
  assert.equal(bodyOn(steady({ sleep: 420 }), WED).usualSleep, 420);
  const fresh = { ...connected, days: { [WED]: { sleep: 200, rest: 80 } } };
  assert.equal(bodyOn(fresh, WED).known, false);
  // A value the app worked out itself is not held against one from the watch.
  assert.equal(bodyOn(steady({ rest: 70, by: 'night' }), WED).usualRest, undefined);
});

test('the player decides first, then three taps, then the watch', () => {
  const f = fitWith([]);
  const tired = steady({ sleep: 300 });
  assert.equal(levelOn(f, WED), null);
  assert.equal(levelOn(f, WED, tired), 'less');
  assert.equal(levelOn(f, WED, steady({ sleep: 420 })), 'full');
  assert.equal(levelOn(f, WED, connected), null, 'no numbers yet');
  assert.equal(levelOn({ ...f, check: { day: WED, sleep: 2, energy: 2, sore: 2 } }, WED, tired), 'full');
  assert.equal(levelOn({ ...f, check: { day: WED, sleep: 2 } }, WED, tired), 'less', 'an unfinished answer');
  assert.equal(levelOn({ ...f, check: { day: WED, choice: 'light' } }, WED, steady({ sleep: 420 })), 'light');
});

test('football makes the next planned run shorter, and a run on a run day is that run', () => {
  const f = fitWith([goal('Run 5 km')], { days: [0, 2, 4] });
  const runs = (w: WatchData, extras = [] as ReturnType<typeof session>[]) =>
    weekPlan(f, { today: '2026-12-24', injury: null, extras, watch: w }).filter((s) => s.kind === 'run');
  const plain = runs(emptyWatch);
  assert.ok(plain.length >= 2);
  const football = { ...connected, activities: [act('2026-12-24')] };
  const cut = runs(football);
  assert.equal(cut.at(-1)!.cut?.name, 'Football');
  assert.ok(cut.at(-1)!.minutes < plain.at(-1)!.minutes);
  assert.equal(cut[0].minutes, plain[0].minutes);
  // Two minutes of football or a walk change nothing.
  assert.equal(runs({ ...connected, activities: [act('2026-12-24', { min: 10 })] }).at(-1)!.cut, undefined);
  assert.equal(runs({ ...connected, activities: [act('2026-12-24', { kind: 'walk' })] }).at(-1)!.cut, undefined);
  const day = addDays('2026-12-21', plain[0].day);
  const ran = { ...connected, activities: [act(day, { kind: 'run', name: 'Run', min: 30 })] };
  assert.ok(runs(ran).every((s) => !s.cut));
  assert.ok(sessionOn(trainedWith([], ran), day, 'run'));
  assert.equal(
    sessionOn(trainedWith([], football), '2026-12-24', 'lift'),
    undefined,
    'football is not the planned strength',
  );
});

test('a session that the watch recorded too counts once', () => {
  const s = session(WED, { kind: 'run', from: new Date(at(WED, '18:00')).toISOString() }, 'Run and walk', 28);
  const seen = act(WED, { kind: 'run', name: 'Run', min: 31, hr: 150 }, '17:59');
  const w = { ...connected, activities: [seen] };
  assert.equal(trainedWith([s], w).length, 1);
  assert.equal(beatsIn(s, w), 150);
  assert.equal(activityOn(w, WED, [s]), undefined);
  assert.equal(cardioMinutes(w, [s], WED), 31);
  assert.equal(cardioMinutes(connected, [s], WED), 28);
  // The same length two hours earlier is another workout.
  assert.equal(trainedWith([s], { ...connected, activities: [act(WED, {}, '15:30')] }).length, 2);
  assert.equal(beatsIn(s, { ...connected, beats: { [s.id]: 133 } }), 133);
});

test('what only the watch saw never reaches the party', () => {
  const w = { ...steady({ sleep: 300, rest: 63 }), activities: [act(WED)] };
  assert.ok(trainedWith([], w).length);
  const state = buildState({ id: 'a', name: 'A', abExercise: 'Sit-ups' }, [], WED, []);
  assert.ok(!/watch|Football|sleep/i.test(JSON.stringify(state)));
});

test('goals say in words what the watch has to see', () => {
  assert.deepEqual(ruleOf('Sleep 7 hours, 5 nights a week'), { what: 'sleep', least: 420 });
  assert.deepEqual(ruleOf('Sleep 7.5h every night'), { what: 'sleep', least: 450 });
  assert.deepEqual(ruleOf('Walk 10,000 steps every day'), { what: 'steps', least: 10000 });
  assert.deepEqual(ruleOf('Run 3 times a week'), { what: 'run' });
  assert.deepEqual(ruleOf('Walk 30 minutes'), { what: 'walk', min: 30 });
  assert.deepEqual(ruleOf('Run 5 km in 30 minutes'), { what: 'run', km: 5, within: 30 });
  assert.deepEqual(ruleOf('Football twice a week'), { what: 'sport', name: 'football' });
  assert.deepEqual(ruleOf('Train 4 times a week'), { what: 'train' });
  assert.equal(ruleOf('Buy running shoes')?.what, 'run'); // only counts as a step with an amount, see below
  assert.equal(ruleOf('Stop growing my belly'), null);
});

test('a weekly goal fills in, and stays as the player left it', () => {
  const g = { ...(goal('Sleep 7 hours, 5 nights a week', { watch: true }, '2026-12-20') as DaysGoal) };
  assert.equal(g.watch, true);
  const w = steady({ sleep: 300 });
  let f = fitWith([g]);
  f = { ...f, ...fillGoals(f, w, [], WED) };
  assert.deepEqual((f.goals[0] as DaysGoal).did, ['2026-12-20', '2026-12-21', '2026-12-22']);
  f = { ...f, ...toggleGoalDay(f, g.id, '2026-12-21') };
  assert.deepEqual(fillGoals(f, w, [], WED), {}, 'a day the player took back is not put in again');
  f = { ...f, ...toggleGoalDay(f, g.id, '2026-12-21') };
  assert.equal((f.goals[0] as DaysGoal).did.length, 3);
  const edited = goalFrom(
    { ...draftOf(f.goals[0], true), text: 'Sleep 7 hours, 6 nights a week' },
    f.goals[0],
    WED,
  ) as DaysGoal;
  assert.deepEqual([edited.watch, edited.did.length], [true, 3]);
});

test('a distance goal keeps the longest run', () => {
  const g = goal('Run 5 km', { from: '1', watch: true }, '2026-12-14') as NumberGoal;
  assert.equal(g.auto, 'watch');
  const run = (day: string, km: number) => act(day, { kind: 'run', name: 'Run', km });
  const w = {
    ...connected,
    activities: [run('2026-12-15', 2.04), run('2026-12-18', 1.5), run('2026-12-22', 3.1), act(WED, { km: 9 })],
  };
  const f = fitWith([g]);
  const [filled] = fillGoals(f, w, [], WED).goals as NumberGoal[];
  assert.deepEqual(filled.log, [
    ['2026-12-14', 1],
    ['2026-12-15', 2],
    ['2026-12-22', 3.1],
  ]);
  assert.deepEqual(fillGoals({ ...f, goals: [filled] }, w, [], WED), {});
  const week = goal('Run 10 km a week', { from: '0', watch: true }, '2026-12-14') as NumberGoal;
  assert.deepEqual((fillGoals(fitWith([week]), w, [], WED).goals![0] as NumberGoal).log.at(-1), ['2026-12-18', 3.5]);
});

test('steps of a goal are ticked when the watch saw them, once', () => {
  const g = goal(
    'Get outside',
    { kind: 'steps', steps: ['Buy running shoes', 'Walk 30 minutes', 'Walk 60 minutes'] },
    '2026-12-14',
  ) as StepsGoal;
  const w = { ...connected, activities: [act('2026-12-20', { kind: 'walk', name: 'Walk', min: 41 })] };
  let f = fitWith([g]);
  f = { ...f, ...fillGoals(f, w, [], WED) };
  assert.deepEqual((f.goals[0] as StepsGoal).steps, [
    { text: 'Buy running shoes', done: false },
    { text: 'Walk 30 minutes', done: true, seen: '2026-12-20' },
    { text: 'Walk 60 minutes', done: false },
  ]);
  f = { ...f, ...toggleGoalStep(f, g.id, 1) };
  assert.deepEqual(fillGoals(f, w, [], WED), {});
});

test('the app only offers to fill in what the watch can measure', () => {
  const can = (
    kind: 'number' | 'days' | 'steps',
    text: string,
    unit = '',
    phone: 'android' | 'iphone' = 'android',
    w = connected,
  ) => canFill({ kind, text, unit }, w, phone);
  assert.ok(can('number', 'Run 5 km', 'km'));
  assert.ok(!can('number', 'Run 5 km', 'km', 'iphone'), 'the shortcut brings no distance');
  assert.ok(can('number', 'Swim 1000 m', 'metres'));
  assert.ok(!can('number', 'Bench press 80 kg', 'kg'));
  assert.ok(!can('number', '5 pull-ups', 'pull-ups'));
  assert.ok(can('days', 'Sleep 7 hours, 5 nights a week'));
  assert.ok(!can('days', 'Sleep 7 hours, 5 nights a week', '', 'android', { ...connected, on: ['steps'] }));
  assert.ok(!can('days', 'Read a book every day'));
  assert.ok(!can('days', 'Run 3 times a week', '', 'android', emptyWatch));
});

test('weights from a scale come over once, and typed ones win', () => {
  const c = { ...coach, weights: [['2026-12-20', 80]] as [string, number][] };
  const first = fillWeight(c, connected, { '2026-12-20': 79, '2026-12-21': 79.44, '2026-12-22': 12 })!;
  assert.deepEqual(first.weights, [
    ['2026-12-20', 80],
    ['2026-12-21', 79.4],
  ]);
  const w = { ...connected, weighed: first.weighed };
  assert.equal(fillWeight({ ...c, weights: first.weights }, w, { '2026-12-21': 79.44 }), null);
  assert.equal(fillWeight(c, w, { '2026-12-21': 79.44 }), null, 'removed by the player');
  assert.deepEqual(fillWeight({ ...c, weights: first.weights }, w, { '2026-12-21': 79 })!.weights[1], [
    '2026-12-21',
    79,
  ]);
});

test('names, zones and weeks', () => {
  assert.deepEqual(exerciseOf(64), { name: 'Football', kind: 'sport' });
  assert.deepEqual(exerciseOf(0, 'Padel'), { name: 'Padel', kind: 'other' });
  assert.deepEqual(exerciseOf(17), { name: 'Workout', kind: 'lift' });
  assert.deepEqual(exerciseNamed('Outdoor Run'), { name: 'Run', kind: 'run' });
  assert.deepEqual(exerciseNamed('Soccer'), { name: 'Football', kind: 'sport' });
  assert.equal(exerciseNamed('Stair Climbing').kind, 'sport');
  assert.equal(exerciseNamed('Traditional Strength Training').kind, 'lift');
  assert.deepEqual(easyZone(34), [119, 141]);
  assert.deepEqual(restWeeks(steady({ rest: 60 }), WED, 3), [undefined, 57, 57]);
  assert.equal(
    todaysSession(fitWith([]), { today: WED, injury: null, extras: [], watch: steady({ sleep: 300 }) })?.kind,
    'lift',
  );
});

test('what the player stops sharing is forgotten', () => {
  const w = { ...steady({ sleep: 400, rest: 60 }), activities: [act(WED)], beats: { a: 130 } };
  const less = only(w, ['steps', 'work']);
  assert.deepEqual(less.days[addDays(WED, -1)], { steps: 6000 });
  assert.equal(less.days[WED], undefined);
  assert.equal(less.activities.length, 1);
  assert.deepEqual(less.beats, {});
});

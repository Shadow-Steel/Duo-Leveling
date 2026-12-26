import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Injury } from '../src/coach/injury';
import { EXERCISE_IDS, EXERCISES, isExercise, type Kit } from '../src/fit/exercises';
import type { FitData } from '../src/fit/data';
import { savePlace } from '../src/fit/edit';
import { choices, doseOf, doseText, easyWeek, levelOn, moveOf, nextDay, placeOf, runStage, runText, setsFor, todaysSession, weekday, weekPlan, weightsOf } from '../src/fit/week';
import { fitWith, goal, session, WED } from './helpers';

const ctx = { today: WED, injury: null, extras: [] };
const kit = (f: FitData, list: string[], weights = {}): FitData => ({
  ...f,
  places: f.places.map((p) => (p.id === 'home' ? { ...p, kit: list as Kit[], weights } : p)),
});
const kinds = (f: FitData) => weekPlan(f, ctx).map((s) => s.kind).join();
const hurt = (area: Injury['area'], pain: Injury['pain'], warning = false): Injury => ({ area, pain, warning, since: WED, checks: [] });

test('the week follows the main goal', () => {
  assert.equal(weekday('2026-12-21'), 0);
  assert.equal(weekday('2026-12-27'), 6);
  const pull = goal('Do 10 pull-ups in a row');
  assert.equal(kinds(fitWith([pull])), 'lift,lift,lift');
  assert.equal(kinds(fitWith([goal('Run 5 km')])), 'run,lift,run');
  assert.equal(kinds(fitWith([pull, goal('Run 5 km')])), 'lift,run,lift');
  assert.equal(kinds(fitWith([goal('Do the splits')])), 'lift,move,move');
  assert.equal(kinds(fitWith([])), 'lift,lift,lift');
  assert.deepEqual(weekPlan(fitWith([], { days: [] }), ctx), []);
  assert.deepEqual(weekPlan(fitWith([], { days: [5, 1] }), ctx).map((s) => s.day), [1, 5]);
});

test('sessions have the right size, no doubles, and only exercises that can be done there', () => {
  for (const text of ['Do 10 pull-ups', 'Get stronger', 'Squat 100 kg', 'See my abs', 'Run 5 km', 'Sleep more'])
    for (const minutes of [15, 25, 40] as const)
      for (const list of [[], ['dumbbell'], ['bar'], ['dumbbell', 'bar', 'bench', 'barbell', 'band', 'step', 'kettlebell']]) {
        const f = kit(fitWith([goal(text)], { minutes, days: [0, 1, 2, 3, 4, 5, 6] }), list);
        for (const s of weekPlan(f, ctx)) {
          if (s.kind !== 'lift') continue;
          assert.ok(s.moves.length >= 3 && s.moves.length <= { 15: 3, 25: 4, 40: 5 }[minutes], `${text} ${minutes} ${list}`);
          const ids = s.moves.map((m) => m.id!);
          assert.equal(new Set(ids).size, ids.length);
          assert.ok(ids.filter((id) => EXERCISES[id].squat).length < 2);
          for (const id of ids) assert.ok(choices(f, EXERCISES[id].area, f.places[0], null).includes(id));
        }
      }
});

test('a goal that names an exercise starts with it, and equipment comes first', () => {
  const f = kit(fitWith([goal('Do 10 pull-ups in a row')]), ['bar', 'dumbbell']);
  assert.equal(weekPlan(f, ctx)[0].moves[0].id, 'pullup');
  const bare = weekPlan(fitWith([goal('Do 10 pull-ups in a row')]), ctx)[0].moves;
  assert.ok(bare.every((m) => isExercise(m.id!) && !EXERCISES[m.id].needs));
  const atGym = kit(fitWith([goal('Do 10 pull-ups in a row')], { at: { 2: 'gym' } }), []);
  assert.equal(placeOf(atGym, 2).name, 'Gym');
  assert.equal(weekPlan(atGym, ctx)[1].moves[0].id, 'pullup');
  assert.equal(placeOf({ ...atGym, at: { 2: 'gone' } }, 2).name, 'Home');
});

test('swaps and own exercises', () => {
  const f = fitWith([goal('Get stronger')]);
  const first = weekPlan(f, ctx)[0].moves[0];
  const mine = weekPlan({ ...f, swaps: { [first.slot]: { name: 'Fence climb', link: 'https://youtu.be/x' } } }, ctx)[0].moves[0];
  assert.equal(mine.name, 'Fence climb');
  assert.equal(mine.area, first.area);
  const own: FitData = { ...f, own: [{ id: 'o1', kit: 'Sandbag', name: 'Sandbag carry', area: 'legs', place: 'home' }] };
  assert.ok(weekPlan(own, ctx).some((s) => s.moves.some((m) => m.name === 'Sandbag carry')));
  assert.ok(!weekPlan(own, { ...ctx, injury: hurt('Wrist', 'mild') }).some((s) => s.moves.some((m) => m.slot === 'o1')));
  // A swap to something that needs equipment falls back at a place without it.
  assert.equal(weekPlan({ ...f, swaps: { [first.slot]: { to: 'bench' } } }, ctx)[0].moves[0].id, first.id);
  // With an injury, nobody knows how the player's own exercise loads the sore spot.
  const typed: FitData = { ...f, swaps: { [first.slot]: { name: 'Fence climb' } } };
  assert.ok(!weekPlan(typed, { ...ctx, injury: hurt('Wrist', 'mild') }).some((s) => s.moves.some((m) => !m.key)));
});

test('swaps outlive other changes and never double an exercise', () => {
  const f = kit(fitWith([goal('Get stronger')]), ['dumbbell', 'bar']);
  const [a, b] = weekPlan(f, ctx)[0].moves;
  const swaps = { [a.slot]: { name: 'Fence climb' } };
  const home = { ...f.places[0], weights: { dumbbell: '5' } };
  assert.deepEqual({ ...f, swaps, ...savePlace({ ...f, swaps }, home) }.swaps, swaps);
  for (const session of weekPlan({ ...f, swaps: { [a.slot]: { to: b.slot } } }, ctx)) {
    const keys = session.moves.map((m) => m.key);
    assert.equal(new Set(keys).size, keys.length);
  }
});

test('an injury changes the plan', () => {
  const f = kit(fitWith([goal('Get stronger')]), ['dumbbell', 'bar', 'barbell', 'bench', 'step']);
  for (const area of ['Shoulder', 'Knee', 'Wrist', 'Lower back', 'Elbow', 'Neck', 'Hip', 'Ankle', 'Chest', 'Upper back'] as const)
    for (const pain of ['mild', 'moderate'] as const)
      for (const s of weekPlan(f, { ...ctx, injury: hurt(area, pain) })) {
        assert.ok(s.kind === 'lift' ? s.moves.length > 1 : s.parts.length > 0, `${area} ${pain}`);
        for (const m of s.moves) assert.ok((EXERCISES[m.id!].strain[area] ?? 0) <= (pain === 'mild' ? 1 : 0), `${m.id} ${area}`);
      }
  assert.deepEqual(weekPlan(f, { ...ctx, injury: hurt('Knee', 'strong') }), []);
  assert.deepEqual(weekPlan(f, { ...ctx, injury: hurt('Knee', 'mild', true) }), []);
  const runner = fitWith([goal('Run 5 km')]);
  assert.ok(!weekPlan(runner, { ...ctx, injury: hurt('Knee', 'mild') }).some((s) => s.kind === 'run'));
  assert.ok(weekPlan(runner, { ...ctx, injury: hurt('Wrist', 'mild') }).some((s) => s.kind === 'run'));
});

test('three answers set the level of the day', () => {
  const f = fitWith([goal('Get stronger')]);
  const check = (sleep: number, energy: number, sore: number) => ({ ...f, check: { day: WED, sleep, energy, sore } });
  assert.equal(levelOn(f, WED), null);
  assert.equal(levelOn({ ...f, check: { day: WED, sleep: 2 } }, WED), null);
  assert.equal(levelOn(check(2, 2, 1), WED), 'full');
  assert.equal(levelOn(check(1, 1, 1), WED), 'less');
  assert.equal(levelOn(check(0, 1, 1), WED), 'light');
  assert.equal(levelOn(check(0, 1, 1), '2026-12-24'), null);
  assert.equal(levelOn({ ...check(0, 0, 0), check: { day: WED, sleep: 0, energy: 0, sore: 0, choice: 'full' } }, WED), 'full');
  assert.equal(todaysSession(check(0, 0, 0), ctx)?.name, 'Easy mobility');
  assert.equal(todaysSession(check(2, 2, 2), ctx)?.kind, 'lift');
  assert.equal(todaysSession(f, { ...ctx, today: '2026-12-24' }), undefined);
  assert.equal(setsFor(f, WED, 'less'), 2);
  assert.equal(setsFor({ ...f, minutes: 15 }, WED, 'less'), 1);
  assert.equal(nextDay(weekPlan(f, ctx), WED), 4);
  assert.equal(nextDay(weekPlan(f, ctx), '2026-12-26'), 0);
});

test('runs grow with every three good runs', () => {
  const f = fitWith([goal('Run 5 km', { from: '0' })]);
  const runs = (n: number, felt?: 'Easy' | 'Hard') =>
    Array.from({ length: n }, () => session('2026-12-01', { kind: 'run', felt }, 'Run and walk', 28));
  assert.equal(runStage(f, []), 0);
  assert.equal(runStage(f, runs(3)), 1);
  assert.equal(runStage(f, runs(3, 'Hard')), 0);
  assert.equal(runStage(f, runs(3, 'Easy')), 2);
  assert.equal(runStage(f, runs(99)), 9);
  assert.ok(runStage(fitWith([goal('Run 10 km', { from: '4' })]), []) >= 7);
  const text = (n: number) => runText(weekPlan(f, { ...ctx, extras: runs(n) }).find((s) => s.kind === 'run')!);
  assert.equal(text(0), 'Run 1:00, walk 1:30, 8 times. 5 minutes of walking before and after.');
  assert.equal(text(6), 'Run 1:30, walk 1:30, run 3:00, walk 3:00, twice. 5 minutes of walking before and after.');
  assert.equal(text(21), 'Run 25 minutes at a pace where you can still talk. 5 minutes of walking before and after.');
  for (const minutes of [15, 25, 40] as const)
    for (let n = 0; n < 30; n += 3)
      for (const level of [null, 'less'] as const) {
        const s = weekPlan({ ...f, minutes }, { ...ctx, extras: runs(n) }, level).find((x) => x.kind === 'run')!;
        assert.equal(s.parts.at(-2)?.kind === 'stretch', false);
        assert.ok(s.minutes <= (minutes === 15 ? 16 : 41) && s.minutes >= 10, `${minutes} ${n} ${level}: ${s.minutes}`);
      }
});

test('weights come from what the player owns, and grow slowly', () => {
  const place = (w: string) => ({ id: 'home', name: 'Home', kit: ['dumbbell' as const], weights: { dumbbell: w } });
  assert.deepEqual(weightsOf(place('12, 5 kg, 8'), 'dumbbell'), [5, 8, 12]);
  assert.deepEqual(weightsOf(place('5,8,12'), 'dumbbell'), [5, 8, 12]);
  assert.deepEqual(weightsOf(place('7,5; 10'), 'dumbbell'), [7.5, 10]);
  assert.deepEqual(weightsOf(place('2,5 5 7.5kg'), 'dumbbell'), [2.5, 5, 7.5]);
  assert.deepEqual(weightsOf(place('heavy'), 'dumbbell'), []);
  assert.deepEqual(weightsOf(place('5 en 8'), 'dumbbell'), [5, 8]);
  const f = fitWith([]);
  const curl = moveOf(f, 'curl');
  assert.equal(doseOf(curl, f, place('')).pick, true);
  const at = (add: number) => doseOf(curl, { ...f, add }, place('5, 8, 12'));
  assert.equal(at(0).kg, 5);
  assert.deepEqual([at(5).kg, at(5).reps], [5, curl.reps + 5]);
  assert.deepEqual([at(6).kg, at(6).reps], [8, curl.reps]);
  assert.deepEqual([at(99).kg, at(99).reps], [12, curl.reps + 10]);
  assert.match(doseText(moveOf(f, 'plank'), f, place(''), 3), /^3 sets of \d+ seconds$/);
  assert.match(doseText(moveOf(f, 'lunge'), f, place(''), 1), /^1 set of \d+ each side$/);
});

test('one set fewer in the week after a hard one', () => {
  const f = fitWith([], { review: { week: '2026-12-14', felt: 'Hard', used: true, before: 0 } });
  assert.equal(easyWeek(f, WED), true);
  assert.equal(easyWeek(f, '2026-12-28'), false);
  assert.equal(setsFor(f, WED, null), 2);
});

test('every exercise is complete', () => {
  for (const id of EXERCISE_IDS) {
    const e = EXERCISES[id];
    assert.equal(e.cues.length, 4, id);
    assert.ok(e.hits.length && e.reps > 0 && e.how && e.mistake && e.safe, id);
  }
});

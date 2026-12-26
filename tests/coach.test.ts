import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answer } from '../src/coach/answers';
import { Facts, insights, planFor, weightText } from '../src/coach/plan';
import { FitData } from '../src/fit/data';
import { addDays } from '../src/logic';
import { emptyWatch, WatchData } from '../src/watch/data';
import { coach, fitWith, goal, log, ME, numbers, session, WED } from './helpers';

const facts = (fit: FitData, over: Partial<Facts> = {}): Facts => ({
  today: WED,
  profile: { id: ME, name: 'Me', groupCode: null, reminderHour: 18, reminderMinute: 0, abExercise: 'Sit-ups', createdAt: '2026-11-01T08:00:00Z' },
  logs: [],
  extras: [],
  rest: new Set(),
  coach,
  fit,
  ...over,
});

test('on a training day the plan is the session, on other days a short extra', () => {
  const plan = planFor(facts(fitWith([goal('Do 5 pull-ups in a row')])));
  assert.equal(plan.session?.day, 2);
  assert.equal(plan.extra, null);
  const rest = planFor(facts(fitWith([goal('Do 5 pull-ups in a row')], { days: [0, 4] })));
  assert.equal(rest.session, null);
  assert.ok(rest.extra);
});

test('guided sessions are no favourite workout and no extra', () => {
  const extras = [-1, -3, -5, -7].map((d) => session(addDays(WED, d)));
  const f = facts(fitWith([], { days: [0] }), { extras });
  assert.equal(insights(f).like, null);
  assert.ok(planFor(f).extra?.name !== extras[0].name);
});

test('weight goals count down in both ways of writing them', () => {
  const body = { ...coach, height: 180, age: { years: 34, on: WED }, weights: [[addDays(WED, -14), 84], [WED, 82.5]] as [string, number][] };
  const since = addDays(WED, -14);
  const lost = { ...goal('Lose 6 kg'), since };
  assert.match(weightText(facts(fitWith([lost]), { coach: body }))!, /You weigh 82.5 kg, 4.5 kg from your goal/);
  const to = { ...goal('Weigh 78 kg', { from: '84', to: '78', unit: 'kg' }), since };
  assert.match(weightText(facts(fitWith([to]), { coach: body }))!, /You weigh 82.5 kg, 4.5 kg from your goal/);
});

test('the coach answers with the goals and equipment of the plan', () => {
  const pull = numbers(goal('Do 5 pull-ups in a row', { from: '0' }), [[WED, 0]]);
  const f = facts(fitWith([pull]));
  assert.match(answer(f, 'Will I reach my goal in time?', 0).text, /0 of 5 pull-ups/);
  assert.match(answer(f, 'What can I do at home?', 0).text, /7 exercises with what you have at Home/);
  assert.match(answer(f, 'What can I do at the gym?', 0).text, /at Gym/);
  assert.match(answer(facts(fitWith([])), 'Will I reach my goal in time?', 0).text, /no goals yet/);
  // Danger still comes first.
  assert.equal(answer(f, 'I have chest pain, what can I do?', 0).say, 'emergency');
});

test('the coach compares the night and the heart with what is usual', () => {
  const days = (last: WatchData['days'][string], usual: (i: number) => WatchData['days'][string]) =>
    Object.fromEntries([...Array.from({ length: 56 }, (_, i) => [addDays(WED, -i), i ? usual(i) : last])]);
  const seen = (last: WatchData['days'][string], usual: (i: number) => WatchData['days'][string] = (i) => ({ sleep: 426, rest: 57 + Math.floor(i / 8) })) =>
    facts(fitWith([]), { watch: { ...emptyWatch, brand: 'samsung', on: ['sleep', 'heart'], days: days(last, usual) } });
  const ask = (f: Facts, q = 'How did I sleep?') => answer(f, q, 0).text;

  assert.match(ask(facts(fitWith([]))), /can't see your sleep/);
  assert.match(ask(seen({})), /not arrived/);
  assert.match(ask(seen({ sleep: 336 })), /^5 h 36, about an hour and a half less than your usual. One short night is no problem/);
  assert.match(ask(seen({ sleep: 336 }, (i) => ({ sleep: i < 3 ? 330 : 426 }))), /three short nights in a week/);
  assert.match(ask(seen({ sleep: 420 })), /close to your usual 7 h 06/);
  assert.match(ask(seen({ sleep: 500 })), /more than your usual/);
  assert.match(ask(seen({ rest: 57 }), 'Am I getting fitter?'), /heart rate went from 63 to 57 in eight weeks/);
  // General questions about sleep and rest still get the general answer.
  assert.match(ask(seen({ sleep: 336 }), 'How much sleep do I need?'), /seven to nine hours/);
});

test('after football the coach adds nothing on a rest day', () => {
  const at = `${WED}T10:00:00.000Z`;
  const activities = [{ id: 'a', day: WED, at, name: 'Football', kind: 'sport' as const, min: 60 }];
  const watch: WatchData = { ...emptyWatch, brand: 'samsung', on: ['work'], activities };
  const f = facts(fitWith([], { days: [0, 4] }), { watch });
  assert.equal(planFor(f).session, null);
  assert.equal(planFor(f).extra, null);
});

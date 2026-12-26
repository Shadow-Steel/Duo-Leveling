import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answer } from '../src/coach/answers';
import { Facts, insights, planFor, weightText } from '../src/coach/plan';
import { FitData } from '../src/fit/data';
import { addDays } from '../src/logic';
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

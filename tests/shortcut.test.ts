import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayKey } from '../src/logic';
import { absorb } from '../src/watch/body';
import { emptyWatch } from '../src/watch/data';
import { dateIn, numberIn, Paste, readPaste, recipe } from '../src/watch/shortcut';
import { WED } from './helpers';

const now = new Date(`${WED}T07:30:00`);
const local = (s: string) => new Date(s).getTime();
const read = (text: string) => {
  const r = readPaste(text, now);
  assert.ok(typeof r !== 'string', String(r));
  return r as Paste;
};

test('dates in every style a phone may use', () => {
  const same = (text: string, iso: string) => assert.equal(dateIn(text, now.getTime()), local(iso), text);
  same('Dec 22, 2026 at 11:14 PM', '2026-12-22T23:14:00');
  same('Dec 23, 2026 at 12:05 AM', '2026-12-23T00:05:00');
  same('22 Dec 2026 at 23:14', '2026-12-22T23:14:00');
  same('Tuesday, 22 December 2026 at 23:14:09', '2026-12-22T23:14:09');
  same('2026/12/22, 23:14', '2026-12-22T23:14:00');
  same('22/12/2026, 23:14', '2026-12-22T23:14:00');
  same('12/22/26, 11:14 p.m.', '2026-12-22T23:14:00');
  same('2026-12-22T23:14:00', '2026-12-22T23:14:00');
  same('2026-12-22', '2026-12-22T00:00:00');
  assert.equal(dateIn('2026-12-22T23:14:00+02:00', 0), Date.parse('2026-12-22T21:14:00Z'));
  // Of the two ways to read it, the one from the last days.
  assert.equal(dateIn('12/11/2026, 08:00', local('2026-12-12T08:00:00')), local('2026-12-11T08:00:00'));
  for (const no of ['57 count/min', '8,214', 'Core', 'Outdoor Run', '7.5', ''])
    assert.equal(dateIn(no, now.getTime()), null, no);
});

test('numbers with and without a unit', () => {
  assert.deepEqual(['8,214 count', '8 214', '8214.53', '57 count/min', '57,5', '1.234', 'none'].map(numberIn), [
    8214,
    8214,
    8214.53,
    57,
    57.5,
    1234,
    NaN,
  ]);
});

const COLUMNS = `Sleep
Dec 21, 2026 at 11:00 PM
Dec 22, 2026 at 3:00 AM
Dec 22, 2026 at 11:30 PM
Dec 23, 2026 at 2:00 AM
Dec 23, 2026 at 2:10 AM
Dec 22, 2026 at 3:00 AM
Dec 22, 2026 at 6:00 AM
Dec 23, 2026 at 2:00 AM
Dec 23, 2026 at 2:10 AM
Dec 23, 2026 at 6:00 AM
Core
Deep
Core
Awake
REM
Resting
Dec 22, 2026 at 12:00 AM
Dec 23, 2026 at 12:00 AM
58 count/min
61 count/min
Steps
Dec 21, 2026 at 12:00 AM
Dec 22, 2026 at 12:00 AM
Dec 23, 2026 at 12:00 AM
3,100
8,214
402
Workouts
Dec 22, 2026 at 5:00 PM
Dec 22, 2026 at 6:02 PM
Soccer`;

test('the text of the shortcut becomes nights, beats, steps and workouts', () => {
  const { haul, trouble } = read(COLUMNS);
  assert.deepEqual(trouble, []);
  assert.deepEqual(haul.on, ['sleep', 'heart', 'steps', 'work']);
  assert.equal(haul.from, '2026-12-22');
  const w = absorb({ ...emptyWatch, brand: 'apple' }, haul, now);
  assert.deepEqual(w.days, {
    '2026-12-22': { sleep: 420, rest: 58, steps: 8214 },
    [WED]: { sleep: 380, rest: 61, steps: 402 },
  });
  assert.deepEqual(
    w.activities.map((a) => [a.day, a.name, a.min]),
    [['2026-12-22', 'Football', 62]],
  );
});

test('one sample a line works too, with the kind in front', () => {
  const { haul } = read(`Sleep | 2026-12-22 23:00 | 2026-12-23 06:30 | Asleep
Steps | 2026-12-22 | 7000
Steps | 2026-12-23 | 50`);
  const w = absorb(emptyWatch, haul, now);
  assert.equal(w.days[WED].sleep, 450);
  assert.equal(w.days[WED].steps, 50);
});

test('heart rates by the hour give the quietest one of the night', () => {
  const { haul } = read(`Heart
22 Dec 2026 at 22:00
23 Dec 2026 at 03:00
23 Dec 2026 at 05:00
71
54,4
58`);
  assert.equal(haul.beats.length, 3);
  assert.equal(absorb(emptyWatch, haul, now).days[WED].rest, 54);
});

test('says plainly what is wrong with the text', () => {
  assert.match(readPaste('hello', now) as string, /couldn't find any numbers/);
  assert.match(readPaste('', now) as string, /couldn't find any numbers/);
  const half = read(`Sleep
Dec 22, 2026 at 11:00 PM
Core
Steps
Dec 22, 2026 at 12:00 AM
900`);
  assert.deepEqual(half.haul.on, ['steps']);
  assert.match(half.trouble[0], /^Sleep: .*the end date/);
  const denied = read('Sleep\nSteps\nDec 22, 2026 at 12:00 AM\n900');
  assert.match(denied.trouble[0], /Shortcuts may read it/);
  const bed = read(
    'Sleep\nDec 22, 2026 at 11:00 PM\nDec 23, 2026 at 6:00 AM\nIn Bed\nSteps\nDec 22, 2026 at 12:00 AM\n900',
  );
  assert.match(bed.trouble[0], /only time in bed/);
});

test('the recipe asks for what the brand shares, in words the reader knows', () => {
  assert.deepEqual(
    recipe('oppo', ['steps']).map((f) => [f.type, f.group]),
    [['Steps', 'Day']],
  );
  assert.equal(recipe('apple', ['heart'])[0].type, 'Resting Heart Rate');
  assert.equal(recipe('huawei', ['heart'])[0].group, 'Hour');
  for (const brand of ['apple', 'xiaomi'] as const)
    for (const f of recipe(brand, ['sleep', 'heart', 'steps', 'work'])) {
      const lines = f.properties.map((p) =>
        p === 'Value' ? '7' : `Dec 22, 2026 at ${p === 'Start Date' ? '1' : '6'}:00 AM`,
      );
      assert.deepEqual(read([f.word, ...lines].join('\n')).trouble, [], f.word);
    }
  assert.equal(dayKey(now), WED);
});

/** What the watch says. It lives under its own key on this phone and never goes into the snapshot for the party. */
export interface WatchData {
  brand: Brand | null; // null while nothing is connected
  on: Reading[]; // what the player lets the app read
  at: string | null; // the last update, ISO
  days: Record<string, WatchDay>;
  activities: Activity[]; // oldest first
  beats: Record<string, number>; // average heart rate in a guided session, by its id
  weighed: Record<string, number>; // weights that were already brought over, by day
}

export interface WatchDay {
  sleep?: number; // minutes asleep, on the day of waking up
  rest?: number; // resting heart rate
  by?: 'night'; // the app took it from the quietest half hour of the night, because the watch app doesn't share it
  steps?: number;
}

/** Something the watch recorded as exercise. */
export interface Activity {
  id: string;
  day: string;
  at: string; // when it started, ISO
  name: string;
  kind: Kind;
  min: number;
  hr?: number; // average
  km?: number;
}
export type Kind = 'walk' | 'run' | 'ride' | 'swim' | 'sport' | 'lift' | 'move' | 'other';

export const emptyWatch: WatchData = {
  brand: null,
  on: [],
  at: null,
  days: {},
  activities: [],
  beats: {},
  weighed: {},
};

// ---- Brands ----------------------------------------------------------------------------

export type Phone = 'android' | 'iphone';
export type Brand = 'samsung' | 'apple' | 'xiaomi' | 'honor' | 'oppo' | 'huawei';
export type Reading = 'sleep' | 'heart' | 'steps' | 'work' | 'weight';
export type Works = 'yes' | 'part' | 'test' | 'no';

interface Way {
  works: Works;
  text: string;
  reads: Reading[]; // what the brand really hands over, so the app never asks for more
}
interface BrandInfo {
  name: string;
  app: string; // where its numbers come from
  android: Way;
  iphone: Way;
  how: string[]; // turning it on, on Android
}

export const BRANDS: Record<Brand, BrandInfo> = {
  samsung: {
    name: 'Samsung',
    app: 'Samsung Health',
    android: {
      works: 'yes',
      text: 'Steps, sleep, heart rate, workouts and weight.',
      reads: ['sleep', 'heart', 'steps', 'work', 'weight'],
    },
    iphone: { works: 'no', text: 'New Galaxy Watches do not work with an iPhone.', reads: [] },
    how: [
      'Open Samsung Health, then Settings, then Health Connect.',
      'Tap Get started and allow what you want to share.',
    ],
  },
  apple: {
    name: 'Apple Watch',
    app: 'Apple Health',
    android: { works: 'no', text: 'An Apple Watch needs an iPhone.', reads: [] },
    iphone: {
      works: 'part',
      text: 'Steps, sleep, heart rate and workouts, with the shortcut.',
      reads: ['sleep', 'heart', 'steps', 'work'],
    },
    how: [],
  },
  xiaomi: {
    name: 'Xiaomi',
    app: 'Mi Fitness',
    android: {
      works: 'yes',
      text: 'Steps, sleep and heart rate. Weight with a Xiaomi scale.',
      reads: ['sleep', 'heart', 'steps', 'weight'],
    },
    iphone: { works: 'part', text: 'Sleep and heart rate, with the shortcut.', reads: ['sleep', 'heart'] },
    how: ['Open Mi Fitness, then Profile, Settings, Accounts.', 'Tap Add accounts and choose Health Connect.'],
  },
  honor: {
    name: 'Honor',
    app: 'Honor Health',
    android: {
      works: 'test',
      text: 'Reports disagree. We need to try it on a real watch.',
      reads: ['sleep', 'heart', 'steps'],
    },
    iphone: { works: 'no', text: 'A test in September 2026 could not get it into Apple Health.', reads: [] },
    how: [
      'Open Honor Health, then Settings, then Health Connect or Data sharing.',
      "If you can't find it, your version does not share yet.",
    ],
  },
  oppo: {
    name: 'OPPO',
    app: 'OHealth',
    android: {
      works: 'part',
      text: 'Steps, sleep and heart rate, but they can arrive late.',
      reads: ['sleep', 'heart', 'steps'],
    },
    iphone: { works: 'part', text: 'Steps only, with the shortcut.', reads: ['steps'] },
    how: ['Open OHealth and find Health Connect in its settings.', 'Allow steps, sleep and heart rate.'],
  },
  huawei: {
    name: 'Huawei',
    app: 'Gadgetbridge',
    android: {
      works: 'part',
      text: "Not from Huawei's own app. A free helper app can do it.",
      reads: ['sleep', 'heart', 'steps'],
    },
    iphone: {
      works: 'part',
      text: 'Steps, sleep and heart rate, with the shortcut.',
      reads: ['sleep', 'heart', 'steps'],
    },
    how: [
      "Install the free app Gadgetbridge. It takes the place of Huawei's app.",
      'Pair your watch there and turn on Health Connect export.',
    ],
  },
};
export const BRAND_IDS = Object.keys(BRANDS) as Brand[];
export const BRAND_NAMES = 'Samsung, Apple, Xiaomi, Honor, OPPO, Huawei';

export const READINGS: { id: Reading; title: string; why: string }[] = [
  { id: 'sleep', title: 'Sleep', why: 'Sets how hard today is' },
  { id: 'heart', title: 'Heart rate', why: 'Recovery and your easy running zone' },
  { id: 'steps', title: 'Steps', why: 'Fills in your daily habit' },
  { id: 'work', title: 'Workouts', why: 'Counts football, runs and rides' },
  { id: 'weight', title: 'Weight', why: 'Fills in your weight page and goals' },
];

// ---- Workouts --------------------------------------------------------------------------

// Health Connect's numbers for the kinds of exercise that people record with a watch.
const EXERCISE: Record<number, [name: string, kind: Kind]> = {
  2: ['Badminton', 'sport'],
  4: ['Baseball', 'sport'],
  5: ['Basketball', 'sport'],
  8: ['Cycling', 'ride'],
  9: ['Indoor cycling', 'ride'],
  10: ['Boot camp', 'sport'],
  11: ['Boxing', 'sport'],
  12: ['Burpees', 'lift'],
  13: ['Bodyweight training', 'lift'],
  14: ['Cricket', 'sport'],
  16: ['Dancing', 'sport'],
  25: ['Cross trainer', 'sport'],
  28: ['American football', 'sport'],
  29: ['Australian football', 'sport'],
  32: ['Golf', 'sport'],
  34: ['Gymnastics', 'lift'],
  35: ['Handball', 'sport'],
  36: ['Interval training', 'sport'],
  37: ['Hiking', 'sport'],
  38: ['Ice hockey', 'sport'],
  39: ['Ice skating', 'sport'],
  41: ['Skipping', 'sport'],
  44: ['Martial arts', 'sport'],
  46: ['Paddling', 'sport'],
  48: ['Pilates', 'move'],
  50: ['Racquetball', 'sport'],
  51: ['Climbing', 'sport'],
  52: ['Roller hockey', 'sport'],
  53: ['Rowing', 'sport'],
  54: ['Rowing machine', 'sport'],
  55: ['Rugby', 'sport'],
  56: ['Run', 'run'],
  57: ['Treadmill run', 'run'],
  60: ['Skating', 'sport'],
  61: ['Skiing', 'sport'],
  62: ['Snowboarding', 'sport'],
  64: ['Football', 'sport'],
  65: ['Softball', 'sport'],
  66: ['Squash', 'sport'],
  68: ['Stair climbing', 'sport'],
  69: ['Stair climber', 'sport'],
  70: ['Strength training', 'lift'],
  71: ['Stretching', 'move'],
  72: ['Surfing', 'sport'],
  73: ['Open water swim', 'swim'],
  74: ['Swim', 'swim'],
  75: ['Table tennis', 'sport'],
  76: ['Tennis', 'sport'],
  78: ['Volleyball', 'sport'],
  79: ['Walk', 'walk'],
  80: ['Water polo', 'sport'],
  81: ['Weightlifting', 'lift'],
  83: ['Yoga', 'move'],
};
const LIFTS = new Set([1, 3, 6, 7, 15, 17, 18, 19, 20, 21, 22, 23, 24, 30, 40, 42, 43, 49, 67, 77]);

/** The name and kind of an exercise from Health Connect. `title` is what the watch app called it. */
export function exerciseOf(type: number, title?: string): { name: string; kind: Kind } {
  const known = EXERCISE[type];
  if (known) return { name: known[0], kind: known[1] };
  return { name: title?.trim().slice(0, 40) || 'Workout', kind: LIFTS.has(type) ? 'lift' : 'other' };
}

const WORDS: [Kind, RegExp, name?: string][] = [
  ['run', /\brun|\bjog/i, 'Run'],
  ['walk', /walk/i, 'Walk'],
  ['ride', /cycl|bik|ride/i, 'Cycling'],
  ['swim', /swim/i, 'Swim'],
  ['lift', /strength|weight|lift|core|calisthenic/i],
  ['move', /yoga|pilates|stretch|flexib|mind|cool|tai chi/i],
  ['sport', /soccer/i, 'Football'],
];

/** The same for a workout that is only known by its name, as Apple writes it. */
export function exerciseNamed(text: string): { name: string; kind: Kind } {
  const found = WORDS.find(([, r]) => r.test(text));
  const name = text.trim().slice(0, 40) || 'Workout';
  if (found) return { name: found[2] ?? name, kind: found[0] };
  return { name, kind: /^(other|workout|\d*)$/i.test(name) ? 'other' : 'sport' };
}

/** The names people use in a goal, for "football twice a week". */
export const SPORT_NAMES = Object.values(EXERCISE)
  .filter(([, kind]) => kind === 'sport' || kind === 'move')
  .map(([name]) => name.toLowerCase());

/** The muscles an activity works, for their recovery. */
export const HITS: Record<Kind, string[]> = {
  walk: [],
  run: ['Legs'],
  ride: ['Legs'],
  swim: ['Back', 'Shoulders', 'Arms'],
  sport: ['Legs'],
  lift: ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core'],
  move: [],
  other: [],
};

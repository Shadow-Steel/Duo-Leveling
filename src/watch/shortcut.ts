import { addDays, dayKey } from '../logic';
import { emptyHaul, Haul } from './body';
import { Brand, exerciseNamed, Reading } from './data';

// Apple only lets apps from the App Store read Apple Health. Its own Shortcuts app may, so on an iPhone a shortcut
// copies the numbers as text, and the player pastes them here. This file knows how that text looks.

/**
 * The shortcut as a link that anyone can add with one tap. Apple only makes such a link on an iPhone or iPad, from a
 * shortcut that someone built there. Until there is one, the app shows how to build it.
 */
export const SHORTCUT_URL = '';
export const SHORTCUT = 'Duo Leveling';
// Addresses that Apple's app answers to: https://support.apple.com/guide/shortcuts/apda283236d7/ios
export const NEW_SHORTCUT = 'shortcuts://create-shortcut';
export const RUN_SHORTCUT = `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT)}`;

type Section = Reading | 'rest';
export type Property = 'Start Date' | 'End Date' | 'Value';

export interface Find {
  section: Section;
  word: string; // the heading in the text
  type: string; // what to find
  group?: 'Hour' | 'Day';
  properties: Property[];
}

/** What the shortcut has to find for these readings, and how it goes into its text. */
export function recipe(brand: Brand, on: Reading[]): Find[] {
  const all: Partial<Record<Reading, Find>> = {
    sleep: { section: 'sleep', word: 'Sleep', type: 'Sleep', properties: ['Start Date', 'End Date', 'Value'] },
    // Only an Apple Watch works out a resting heart rate. For the others the app looks for the quietest hour.
    heart:
      brand === 'apple'
        ? { section: 'rest', word: 'Resting', type: 'Resting Heart Rate', properties: ['Start Date', 'Value'] }
        : { section: 'heart', word: 'Heart', type: 'Heart Rate', group: 'Hour', properties: ['Start Date', 'Value'] },
    steps: { section: 'steps', word: 'Steps', type: 'Steps', group: 'Day', properties: ['Start Date', 'Value'] },
    work: { section: 'work', word: 'Workouts', type: 'Workouts', properties: ['Start Date', 'End Date', 'Value'] },
  };
  return (Object.keys(all) as Reading[]).filter((r) => on.includes(r)).map((r) => all[r]!);
}

// ---- Reading the text ------------------------------------------------------------------

const HEADS: [Section, RegExp][] = [
  ['sleep', /^sleep$/i],
  ['rest', /^rest(ing)?( heart( ?rate)?)?$/i],
  ['heart', /^heart( ?rate)?$/i],
  ['steps', /^steps$/i],
  ['work', /^workouts?$/i],
  ['weight', /^(body )?weight$/i],
];
const headOf = (line: string) => HEADS.find(([, r]) => r.test(line.replace(/[^a-z ]/gi, '').trim()))?.[0];

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAY = 86400000;

/** A date as Shortcuts writes it, in the phone's own style or as ISO 8601. Nothing when it isn't one. */
export function dateIn(text: string, now: number): number | null {
  const s = text.toLowerCase();
  const iso = s.match(/^(\d{4})-(\d\d)-(\d\d)(?:[t ](\d\d):(\d\d)(?::(\d\d)(?:\.\d+)?)?\s*(z|[+-]\d\d:?\d\d)?)?$/);
  if (iso?.[7]) return Date.parse(`${s.slice(0, 10)}T${iso[4]}:${iso[5]}:${iso[6] ?? '00'}${zone(iso[7])}`) || null;
  const clock = s.match(/(\d{1,2})[:.h](\d\d)(?:[:.](\d\d))?\s*([ap])?\.?m?\.?\s*$/);
  // Without its time, what is left holds only the day.
  const rest = clock ? s.slice(0, clock.index) : s;
  const word = rest.match(/(?:(\d{1,2})\.?\s+)?([a-zé]{3,})\.?(?:\s+(\d{1,2})(?:st|nd|rd|th)?)?,?\s+(\d{4})/);
  let days: [y: number, m: number, d: number][] = [];
  if (word) {
    const m = MONTHS.indexOf(word[2].slice(0, 3));
    const d = Number(word[1] ?? word[3]);
    if (m < 0 || !d) return null;
    days = [[Number(word[4]), m, d]];
  } else {
    const n = rest.match(/(?:^|\D)(\d{1,4})[-/.](\d{1,2})[-/.](\d{1,4})(?:\D|$)/);
    if (!n) return null;
    const [a, b, c] = n.slice(1).map(Number);
    if (n[1].length === 4) days = [[a, b - 1, c]];
    else {
      const y = c < 100 ? 2000 + c : c;
      days = [
        [y, b - 1, a],
        [y, a - 1, b],
      ]; // the day first, or the month first
    }
  }
  let hour = clock ? Number(clock[1]) : 0;
  if (clock?.[4]) hour = (hour % 12) + (clock[4] === 'p' ? 12 : 0);
  const found = days
    .filter(([, m, d]) => m >= 0 && m < 12 && d >= 1 && d <= 31)
    .map(([y, m, d]) => new Date(y, m, d, hour, Number(clock?.[2] ?? 0), Number(clock?.[3] ?? 0)).getTime())
    // The shortcut only sends the last days, so of two ways to read a date the nearer one is right.
    .sort((x, y) => Math.abs(now - x) - Math.abs(now - y));
  return found[0] ?? null;
}
const zone = (z: string) => (z === 'z' ? 'Z' : z.includes(':') ? z : `${z.slice(0, 3)}:${z.slice(3)}`);

/** "8,214 count" is 8214, "57.5" and "57,5" are 57.5. */
export function numberIn(text: string): number {
  const s = text.trim();
  const thousands = s.match(/^\d{1,3}(?:[ ,.']\d{3})+(?!\d)/)?.[0];
  if (thousands) return Number(thousands.replace(/\D/g, ''));
  return Number(s.match(/^\d+(?:[.,]\d+)?/)?.[0].replace(',', '.') ?? NaN);
}

/** Apple counts lying in bed and lying awake as sleep samples. Older systems send the numbers 0 and 2 for them. */
const isAsleep = (value: string) => !/bed|awake|wach|wakker|^0$|^2$/i.test(value.trim());

const OLDEST = 62; // days
const HALF_HOUR = 1800000;

interface Raw {
  dates: number[];
  values: string[];
  rows: boolean; // every line held a whole sample, so the dates of one sample stand together
}

export interface Paste {
  haul: Haul;
  trouble: string[]; // what couldn't be read, in words
}

/** Turns the pasted text into numbers, or into a sentence about what went wrong. */
export function readPaste(text: string, now = new Date()): Paste | string {
  const at = now.getTime();
  const raw = new Map<Section, Raw>();
  const section = (id: Section) => {
    if (!raw.has(id)) raw.set(id, { dates: [], values: [], rows: false });
    return raw.get(id)!;
  };
  let current: Section | undefined;
  for (const line of text.replace(/[\u00a0\u202f\u2009]/g, ' ').split(/\r?\n/)) {
    let cells = line
      .split(/[|;\t]/)
      .map((c) => c.trim())
      .filter(Boolean);
    const head = cells.length ? headOf(cells[0]) : undefined;
    if (head) {
      current = head;
      section(head);
      cells = cells.slice(1);
    }
    if (!current || !cells.length) continue;
    const into = section(current);
    if (cells.length > 1) into.rows = true;
    for (const c of cells) {
      const date = dateIn(c, at);
      if (date === null) into.values.push(c);
      else into.dates.push(date);
    }
  }
  if (![...raw.values()].some((r) => r.dates.length))
    return "I couldn't find any numbers in that. Run the shortcut first, then tap Paste here.";

  const trouble: string[] = [];
  /** The samples of a section, each with as many dates as it needs. */
  const samples = (id: Section, name: string, need: 1 | 2): { dates: number[]; value: string }[] => {
    const r = raw.get(id);
    if (!r) return [];
    const n = r.dates.length / need;
    // The kind of a workout may be missing; everything else is nothing without its value.
    const values = id === 'work' && !r.values.length ? Array<string>(n).fill('Workout') : r.values;
    if (!r.dates.length) trouble.push(`${name}: nothing in there. Check that Shortcuts may read it in the Health app.`);
    else if (values.length !== n)
      trouble.push(
        `${name}: this part of the text isn't complete. It needs ${need === 2 ? 'the start date, the end date' : 'the start date'} and the value.`,
      );
    else
      return values
        .map((value, i) => ({
          value,
          dates: need === 1 ? [r.dates[i]] : r.rows ? r.dates.slice(2 * i, 2 * i + 2) : [r.dates[i], r.dates[n + i]],
        }))
        .filter(({ dates }) => dates.every((d) => d > at - OLDEST * DAY && d < at + DAY));
    return [];
  };

  const haul = emptyHaul(dayKey(now));
  const got = (r: Reading, n: number) => {
    if (n && !haul.on.includes(r)) haul.on.push(r);
  };

  const sleep = samples('sleep', 'Sleep', 2);
  haul.asleep = sleep.filter((s) => isAsleep(s.value)).map(({ dates: [a, b] }) => [a, b]);
  got('sleep', haul.asleep.length);
  if (sleep.length && !haul.asleep.length)
    trouble.push('Sleep: only time in bed, no sleep. Wear the watch at night, or turn on its sleep tracking.');

  haul.rests = samples('rest', 'Resting heart rate', 1).map(({ dates: [d], value }) => [d, numberIn(value)]);
  const heart = samples('heart', 'Heart rate', 1);
  const slots = new Map<number, number[]>();
  for (const { dates, value } of heart) {
    const slot = Math.floor(dates[0] / HALF_HOUR) * HALF_HOUR;
    slots.set(slot, [...(slots.get(slot) ?? []), numberIn(value)]);
  }
  haul.beats = [...slots].map(([d, list]) => [d, list.reduce((a, b) => a + b, 0) / list.length]);
  got('heart', haul.rests.length + haul.beats.length);

  const steps = samples('steps', 'Steps', 1);
  for (const { dates, value } of steps) {
    const d = dayKey(new Date(dates[0]));
    haul.steps[d] = (haul.steps[d] ?? 0) + (numberIn(value) || 0);
  }
  got('steps', steps.length);

  const work = samples('work', 'Workouts', 2);
  haul.work = work.map(({ dates: [a, b], value }) => ({
    id: `i${a}`,
    at: new Date(a).toISOString(),
    min: Math.round((b - a) / 60000),
    ...exerciseNamed(value),
  }));
  got('work', work.length);

  const weights = samples('weight', 'Weight', 1);
  for (const { dates, value } of weights)
    haul.weights[dayKey(new Date(dates[0]))] = numberIn(value) * (/lb/i.test(value) ? 0.45359 : 1);
  got('weight', weights.length);

  if (!haul.on.length)
    return trouble[0] ?? "I couldn't read the dates in that. Run the shortcut again, then tap Paste here.";
  // The first day is only there in part: the shortcut looks back from the minute it runs.
  const first = Math.min(
    ...[sleep, heart, steps, work, weights].flat().flatMap((s) => s.dates),
    ...haul.rests.map(([d]) => d),
  );
  haul.from = [addDays(dayKey(new Date(first)), 1), dayKey(now)].sort()[0];
  return { haul, trouble };
}

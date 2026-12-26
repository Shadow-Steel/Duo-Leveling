import {
  aggregateGroupByDuration,
  aggregateRecord,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  Permission,
  readRecords,
  requestPermission,
  SdkAvailabilityStatus,
} from 'react-native-health-connect';
import { addDays, dayKey, parseDay } from '../logic';
import type { ExtraEntry } from '../types';
import { emptyHaul, Haul } from './body';
import { exerciseOf, Phone, Reading } from './data';

// Android's Health Connect, where the apps of the watches put their numbers. This app only ever reads.
// The web version has health.web.ts in its place.

export const PHONE: Phone = 'android';
export const HEALTH_CONNECT = 'https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata';

// For iPhones only, see health.web.ts.
export const canOpenShortcuts = () => false;
export const openShortcuts = (_url: string) => {};

const NEEDS: Record<Reading, Permission['recordType'][]> = {
  sleep: ['SleepSession'],
  heart: ['HeartRate', 'RestingHeartRate'],
  steps: ['Steps'],
  work: ['ExerciseSession', 'Distance'],
  weight: ['Weight'],
};
const READINGS = Object.keys(NEEDS) as Reading[];

export type Availability = 'ready' | 'install' | 'none';

export async function available(): Promise<Availability> {
  try {
    const status = await getSdkStatus();
    if (status === SdkAvailabilityStatus.SDK_AVAILABLE) return (await initialize()) ? 'ready' : 'none';
    return status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED ? 'install' : 'none';
  } catch {
    return 'none';
  }
}

type Granted = { accessType: string; recordType?: string }[];
/** A reading counts as allowed with its first permission. The second only makes it better. */
const readingsIn = (granted: Granted) =>
  READINGS.filter((r) => granted.some((g) => g.accessType === 'read' && g.recordType === NEEDS[r][0]));

/** Android shows its own page, where the player chooses. Returns what they allowed. */
export async function askFor(on: Reading[]): Promise<Reading[]> {
  await requestPermission(
    on.flatMap((r) => NEEDS[r]).map((recordType) => ({ accessType: 'read', recordType }) as Permission),
  );
  // The answer to the request itself can come back empty, so ask what is allowed now.
  return allowed();
}

export async function allowed(): Promise<Reading[]> {
  return readingsIn((await getGrantedPermissions()) as Granted);
}

export const openHealth = () => openHealthConnectSettings();

const HALF_HOUR = { duration: 'MINUTES', length: 30 } as const;
const between = (from: number | Date, to: number | Date) => ({
  operator: 'between' as const,
  startTime: new Date(from).toISOString(),
  endTime: new Date(to).toISOString(),
});

type Readable = 'SleepSession' | 'RestingHeartRate' | 'ExerciseSession' | 'Weight';
async function all<T extends Readable>(type: T, from: Date, to: Date) {
  const list: Awaited<ReturnType<typeof readRecords<T>>>['records'] = [];
  let pageToken: string | undefined;
  do {
    const page = await readRecords<T>(type, {
      timeRangeFilter: between(from, to),
      ...(pageToken ? { pageToken } : {}),
    });
    list.push(...page.records);
    pageToken = page.pageToken || undefined;
  } while (pageToken);
  return list;
}

const AWAKE = new Set([1, 3, 7]); // awake, out of bed, awake in bed
const BREATHING = 33;

/** Reads everything from the morning of `first` until now. What fails is left out of `on`. */
export async function readHealth(on: Reading[], first: string, extras: ExtraEntry[], now = new Date()): Promise<Haul> {
  const haul = emptyHaul(first);
  const start = parseDay(first);
  const evening = new Date(start.getTime() - 6 * 3600000); // the night before belongs to the first day
  const today = dayKey(now);
  const days: string[] = [];
  for (let d = first; d <= today; d = addDays(d, 1)) days.push(d);
  const average = async (from: number, to: number) => {
    const r = await aggregateRecord({ recordType: 'HeartRate', timeRangeFilter: between(from, to) });
    return r.BPM_AVG ? Math.round(r.BPM_AVG) : undefined;
  };

  const read: Record<Reading, () => Promise<void>> = {
    async sleep() {
      for (const s of await all('SleepSession', evening, now)) {
        const stages = s.stages ?? [];
        const parts = stages.length ? stages.filter((x) => !AWAKE.has(x.stage)) : [s];
        for (const p of parts) haul.asleep.push([Date.parse(p.startTime), Date.parse(p.endTime)]);
      }
    },
    async heart() {
      const known = new Set<string>();
      for (const r of await all('RestingHeartRate', start, now).catch(() => [])) {
        haul.rests.push([Date.parse(r.time), r.beatsPerMinute]);
        known.add(dayKey(new Date(r.time)));
      }
      for (const d of days) {
        if (known.has(d)) continue;
        const noon = parseDay(d).getTime() + 12 * 3600000;
        const slots = await aggregateGroupByDuration({
          recordType: 'HeartRate',
          timeRangeFilter: between(noon - 16 * 3600000, Math.min(noon, now.getTime())),
          timeRangeSlicer: HALF_HOUR,
        });
        for (const x of slots) if (x.result.BPM_AVG) haul.beats.push([Date.parse(x.startTime), x.result.BPM_AVG]);
      }
      haul.sessions = {};
      for (const e of extras) {
        if (!e.session || e.day < first) continue;
        const end = Date.parse(e.at);
        const hr = await average(e.session.from ? Date.parse(e.session.from) : end - e.amount * 60000, end);
        if (hr) haul.sessions[e.id] = hr;
      }
    },
    async steps() {
      for (const d of days) {
        const to = Math.min(parseDay(addDays(d, 1)).getTime(), now.getTime());
        const from = parseDay(d).getTime();
        if (to <= from) continue;
        const r = await aggregateRecord({ recordType: 'Steps', timeRangeFilter: between(from, to) });
        haul.steps[d] = r.COUNT_TOTAL;
      }
    },
    async work() {
      for (const x of await all('ExerciseSession', start, now)) {
        const [from, to] = [Date.parse(x.startTime), Date.parse(x.endTime)];
        if (x.exerciseType === BREATHING || !(to > from)) continue;
        const hr = on.includes('heart') ? await average(from, to).catch(() => undefined) : undefined;
        const km = await aggregateRecord({ recordType: 'Distance', timeRangeFilter: between(from, to) })
          .then((r) => r.DISTANCE.inKilometers)
          .catch(() => 0);
        haul.work.push({
          id: x.metadata?.id ?? `a${from}`,
          at: new Date(from).toISOString(),
          min: Math.round((to - from) / 60000),
          ...exerciseOf(x.exerciseType, x.title),
          ...(hr ? { hr } : {}),
          ...(km >= 0.1 ? { km: Math.round(km * 100) / 100 } : {}),
        });
      }
    },
    async weight() {
      for (const x of await all('Weight', start, now)) haul.weights[dayKey(new Date(x.time))] = x.weight.inKilograms;
    },
  };
  await Promise.all(
    on.map((r) =>
      read[r]().then(
        () => haul.on.push(r),
        (e) => console.warn(`Health Connect, ${r}:`, e?.message ?? e),
      ),
    ),
  );
  return haul;
}

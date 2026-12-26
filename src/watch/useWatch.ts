import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { CoachData } from '../coach/data';
import type { FitData } from '../fit/data';
import { addDays, dayKey } from '../logic';
import { saveWatch } from '../storage';
import type { ExtraEntry } from '../types';
import { absorb, Haul, only } from './body';
import { Brand, emptyWatch, Reading, WatchData } from './data';
import { fillGoals, fillWeight } from './goals';
import { allowed, askFor, available, PHONE, readHealth } from './health';
import { Paste, readPaste } from './shortcut';

const FIRST_DAYS = 29; // Health Connect hands out the last 30 days to an app that is new to it
const AGAIN_DAYS = 4; // some watch apps bring their numbers a few days late
const PAUSE = 60000; // ms between two readings that nobody asked for

/** ok, or why not: the player allowed nothing, Health Connect has to be installed, or this phone can't have it. */
export type Connected = 'ok' | 'denied' | 'install' | 'none';

interface Around {
  today: string;
  extras: ExtraEntry[];
  coach: CoachData;
  fit: FitData;
  setCoach: (patch: Partial<CoachData>) => void;
  setFit: (change: (f: FitData) => Partial<FitData>) => void;
}

/** The connection to the watch: reading it, keeping what it says on this phone, and filling in goals and weight. */
export function useWatch(around: Around) {
  const { today, extras, fit, setFit } = around;
  const [data, setData] = useState<WatchData>(emptyWatch);
  const [busy, setBusy] = useState(false);
  const [lost, setLost] = useState(false); // Android took the permission back
  const now = useRef(data);
  const live = useRef(around);
  live.current = around;
  const last = useRef(0);
  const reading = useRef<Promise<void> | null>(null);

  const commit = useCallback((w: WatchData) => {
    now.current = w;
    setData(w);
    saveWatch(w);
  }, []);
  /** What was saved, at the start of the app. */
  const load = useCallback((w: WatchData) => {
    now.current = w;
    setData(w);
  }, []);

  const take = useCallback(
    (haul: Haul) => {
      let w = absorb(now.current, haul);
      const { coach, setCoach } = live.current;
      const weight = haul.on.includes('weight') ? fillWeight(coach, w, haul.weights) : null;
      if (weight) {
        w = { ...w, weighed: weight.weighed };
        setCoach({ weights: weight.weights });
      }
      commit(w);
    },
    [commit],
  );

  const read = useCallback(
    async (all: boolean) => {
      const w = now.current;
      if (PHONE !== 'android' || !w.brand || (await available()) !== 'ready') return;
      const may = await allowed();
      const on = w.on.filter((r) => may.includes(r));
      setLost(!on.length);
      if (!on.length) return;
      last.current = Date.now();
      const day = dayKey();
      const from = !w.at || all ? '' : [addDays(dayKey(new Date(w.at)), -1), addDays(day, -AGAIN_DAYS)].sort()[0];
      const haul = await readHealth(on, [from, addDays(day, -FIRST_DAYS)].sort()[1], live.current.extras);
      // Disconnected, or connected to something else, while this was on its way.
      if (now.current.brand === w.brand) take(haul);
    },
    [take],
  );

  /** Reads what is new. One reading at a time; the same one answers everybody who asks meanwhile. */
  const refresh = useCallback(
    (all = false): Promise<void> => {
      if (!reading.current) {
        setBusy(true);
        reading.current = read(all)
          .catch((e) => console.warn('Watch:', e?.message ?? e))
          .finally(() => {
            reading.current = null;
            setBusy(false);
          });
      }
      return reading.current;
    },
    [read],
  );

  const connected = !!data.brand;
  useEffect(() => {
    if (!connected || PHONE !== 'android') return;
    refresh();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && Date.now() - last.current > PAUSE) refresh();
    });
    return () => sub.remove();
  }, [connected, today, refresh]);

  const connect = useCallback(
    async (brand: Brand, picked: Reading[]): Promise<Connected> => {
      let on = picked;
      if (PHONE === 'android') {
        const state = await available();
        if (state !== 'ready') return state;
        const may = await askFor(picked);
        on = picked.filter((r) => may.includes(r));
        if (!on.length) return 'denied';
      }
      await reading.current;
      setLost(false);
      commit({ ...only(now.current, on), brand });
      if (PHONE === 'android') await refresh(true);
      return 'ok';
    },
    [commit, refresh],
  );

  /** Takes in what the shortcut copied on an iPhone. Returns what it found, or a sentence about what went wrong. */
  const paste = useCallback(
    (text: string): Paste | string => {
      const found = readPaste(text);
      if (typeof found === 'string') return found;
      const { on } = now.current;
      const haul = { ...found.haul, on: found.haul.on.filter((r) => on.includes(r)) };
      if (!haul.on.length) return "That text holds nothing that you let me read. Check the ticks on your watch's page.";
      take(haul);
      return { ...found, haul };
    },
    [take],
  );

  /** Forgets everything the watch said. Goals and weights it filled in stay. */
  const disconnect = useCallback(() => {
    setLost(false);
    commit(emptyWatch);
  }, [commit]);

  // New numbers, a new session or a goal that was just written: whatever the watch can fill in is filled in.
  useEffect(() => {
    const fill = (f: FitData) => fillGoals(f, data, extras, today);
    if (fill(fit).goals) setFit(fill);
  }, [fit, data, extras, today, setFit]);

  return useMemo(
    () => ({ data, busy, lost, load, refresh, connect, paste, disconnect }),
    [data, busy, lost, load, refresh, connect, paste, disconnect],
  );
}

export type WatchModel = ReturnType<typeof useWatch>;

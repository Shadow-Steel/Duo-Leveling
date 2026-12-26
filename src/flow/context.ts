import { createContext, useContext } from 'react';
import type { ExerciseId } from '../fit/exercises';
import type { Brand } from '../watch/data';
import type { Game } from '../useGame';

export type Tab = 'today' | 'plan' | 'guides' | 'party' | 'progress';
export type CoachPage = 'Today' | 'Body' | 'Injury';

/** Full-screen pages above the tabs. `day` is a weekday, 0 is Monday. */
export type SheetPage =
  | { kind: 'guide'; id: ExerciseId }
  | { kind: 'own'; slot: string; day: number }
  | { kind: 'swap'; slot: string; day: number }
  | { kind: 'goal'; id: string }
  | { kind: 'wizard'; id?: string }
  | { kind: 'health'; day: number }
  | { kind: 'session'; day: number }
  | { kind: 'kit'; id: string }
  | { kind: 'coach'; page?: CoachPage }
  | { kind: 'brand'; brand: Brand }
  | { kind: 'watch' | 'shortcut' | 'safety' | 'check' | 'habit' | 'settings' | 'stats' | 'calendar' | 'journal' };

/** What a tab should show on arrival. */
export interface Arrival {
  note?: string; // something that just changed in the plan
  hit?: number; // damage to show on the raid boss
}

export interface Flow extends Game {
  /** Open the pace coach for pushups and ab reps. */
  train: () => void;
  open: (page: SheetPage) => void;
  back: () => void;
  /** Close every page and show a tab. */
  go: (tab: Tab, arrival?: Arrival) => void;
  /** Start the guided session planned for this weekday, after the health questions. */
  startSession: (day: number) => void;
  /** Something full-screen is on top, so animations here can rest. */
  covered: boolean;
}

export const FlowContext = createContext<Flow | null>(null);

export function useFlow(): Flow {
  const flow = useContext(FlowContext);
  if (!flow) throw new Error('useFlow needs a FlowContext');
  return flow;
}

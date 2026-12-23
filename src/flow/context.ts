import { createContext, useContext } from 'react';
import { Game } from '../useGame';

export interface Flow extends Game {
  /** Open the pace coach. */
  train: () => void;
  openStatus: () => void;
  /** A full-screen flow covers the tabs, so their animations can rest. */
  covered: boolean;
}

export const FlowContext = createContext<Flow | null>(null);

export function useFlow(): Flow {
  const flow = useContext(FlowContext);
  if (!flow) throw new Error('useFlow needs a FlowContext');
  return flow;
}

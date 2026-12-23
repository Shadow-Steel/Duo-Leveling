import type { UpdateState } from './updates';

/** The web version is always the newest one when it opens (see public/sw.js). */
export function useAppUpdate() {
  return { supported: false, state: 'current' as UpdateState, check: async () => {}, apply: () => {} };
}

export type AppUpdate = ReturnType<typeof useAppUpdate>;

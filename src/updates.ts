import * as Updates from 'expo-updates';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';

// Every release carries the name of its native half. If it differs from ours, the new version
// needs native code this install doesn't have, and only a new APK can bring it.
const RELEASE = 'https://github.com/Shadow-Steel/Duo-Leveling/releases/latest/download';
const RECHECK_MS = 10 * 60 * 1000;

export type UpdateState = 'current' | 'checking' | 'ready' | 'install' | 'offline';

/** Android: downloads new versions in the background. They start on the next launch, or at once with `apply`. */
export function useAppUpdate() {
  const { isUpdatePending } = Updates.useUpdates();
  const [state, setState] = useState<UpdateState>('current');
  const lastCheck = useRef(0);

  const check = useCallback(async () => {
    if (!Updates.isEnabled || __DEV__) return;
    lastCheck.current = Date.now();
    setState('checking');
    try {
      const res = await fetch(`${RELEASE}/runtime.json`, { cache: 'no-store' });
      const release = res.ok ? ((await res.json()) as { runtime: string }) : null;
      if (release && release.runtime !== Updates.runtimeVersion) return setState('install');
      const found = await Updates.checkForUpdateAsync();
      if (found.isAvailable) await Updates.fetchUpdateAsync();
      setState('current');
    } catch {
      setState('offline');
    }
  }, []);

  useEffect(() => {
    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && Date.now() - lastCheck.current > RECHECK_MS) check();
    });
    return () => sub.remove();
  }, [check]);

  const shown: UpdateState = isUpdatePending ? 'ready' : state;
  const apply = useCallback(() => {
    if (shown === 'install') Linking.openURL(`${RELEASE}/duo-leveling.apk`);
    else Updates.reloadAsync().catch(() => {});
  }, [shown]);

  return { supported: Updates.isEnabled, state: shown, check, apply };
}

export type AppUpdate = ReturnType<typeof useAppUpdate>;

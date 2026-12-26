import { useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';
import { useFlow } from './context';

/** Android's back button inside a page of its own steps. Return false to let the page close. */
export function useBack(onBack: () => boolean) {
  const { covered } = useFlow();
  const latest = useRef(onBack);
  latest.current = onBack;
  useEffect(() => {
    if (covered) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => latest.current());
    return () => sub.remove();
  }, [covered]);
}

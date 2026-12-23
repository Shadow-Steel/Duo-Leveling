import React, { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FxView } from '../fx/FxView';
import { Aura, FxHandle, FxScene } from '../fx/types';

/** The art and layout were designed on a phone 384 points wide. */
export interface Size {
  w: number;
  h: number;
  k: number; // scale against that phone
  floor: number; // how much of the bottom Android's navigation bar covers
}

export type StageScene = Omit<Extract<FxScene, { type: 'stage' }>, 'type'>;

export function useCalm() {
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setCalm, () => {});
  }, []);
  return calm;
}

/** Timers that stop with the screen, or when `clear` is called. */
export function useTimers() {
  const ids = useRef(new Set<ReturnType<typeof setTimeout>>());
  const clear = useCallback(() => {
    ids.current.forEach(clearTimeout);
    ids.current.clear();
  }, []);
  const later = useCallback((f: () => void, ms: number) => {
    const id = setTimeout(() => {
      ids.current.delete(id);
      f();
    }, ms);
    ids.current.add(id);
  }, []);
  useEffect(() => clear, [clear]);
  return { later, clear };
}

/** Shake the content, like a heavy impact. */
export function useQuake(calm: boolean) {
  const v = useRef(new Animated.Value(0)).current;
  const quake = useCallback(
    (strength = 1) => {
      if (calm) return;
      v.stopAnimation();
      Animated.sequence(
        [-9, 8, -6, 5, -2, 0].map((x) =>
          Animated.timing(v, { toValue: x * strength, duration: 75, useNativeDriver: true }),
        ),
      ).start();
    },
    [calm, v],
  );
  const style = { transform: [{ translateX: v }, { translateY: Animated.multiply(v, -0.7) }] };
  return { quake, style };
}

/** A dark full-screen stage: the drawing behind, the screen's own content on top. */
export function Stage({
  fx,
  scene,
  shake,
  children,
}: {
  fx: React.RefObject<FxHandle | null>;
  scene: (s: Size) => StageScene;
  shake?: ReturnType<typeof useQuake>['style'];
  children: (s: Size) => ReactNode;
}) {
  const [box, setBox] = useState<Omit<Size, 'floor'> | null>(null);
  const { bottom } = useSafeAreaInsets();
  // On the web the page itself stays clear of the home indicator.
  const size = box && { ...box, floor: Platform.OS === 'web' ? 0 : bottom };
  return (
    <View
      style={styles.stage}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        setBox({ w, h, k: Math.max(0.8, Math.min(1.25, w / 384, h / 700)) });
      }}
    >
      {size ? (
        <>
          <FxView ref={fx} scene={{ type: 'stage', ...scene(size) }} style={StyleSheet.absoluteFill} />
          <Animated.View style={[StyleSheet.absoluteFill, shake]}>{children(size)}</Animated.View>
        </>
      ) : null}
    </View>
  );
}

export const AURA: Record<'water' | 'flame' | 'wind' | 'gold' | 'violet' | 'fire', Aura['colors']> = {
  water: ['#0f4fb8', '#3f9df0'],
  flame: ['#a3200f', '#f0641f'],
  wind: ['#0b7f5c', '#4dffb8'],
  gold: ['#ffb21f', '#ffe27a'],
  violet: ['#6a3fe0', '#c7a6ff'],
  fire: ['#c43c0a', '#ff9a3d'],
};

const styles = StyleSheet.create({
  stage: { ...StyleSheet.absoluteFill, backgroundColor: '#050914', overflow: 'hidden' },
});

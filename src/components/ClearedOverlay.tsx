import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text } from 'react-native';
import { colors, mono } from '../theme';
import { LogResult } from '../useApp';
import { SystemWindow } from './ui';

export function ClearedOverlay({ result, onClose }: { result: LogResult | null; onClose: () => void }) {
  const scale = useRef(new Animated.Value(0.6)).current;
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!result) return;
    scale.setValue(0.6);
    fade.setValue(0);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 5, useNativeDriver: true }),
      Animated.timing(fade, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
  }, [result, scale, fade]);
  const leveled = result && result.levelAfter > result.levelBefore;
  return (
    <Modal transparent visible={!!result} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Animated.View style={{ opacity: fade, transform: [{ scale }], width: '100%' }}>
          <SystemWindow title="NOTIFICATION">
            {result?.clearedNow ? (
              <>
                <Text style={styles.overlayBig}>{result.late ? 'YESTERDAY RECOVERED' : 'QUEST CLEARED'}</Text>
                <Text style={styles.overlayLine}>Reward: +50 bonus XP</Text>
                <Text style={styles.overlayLine}>
                  Streak: {result.streak} day{result.streak === 1 ? '' : 's'}
                </Text>
              </>
            ) : null}
            {leveled ? (
              <>
                <Text style={[styles.overlayBig, { color: colors.gold, marginTop: result?.clearedNow ? 16 : 0 }]}>
                  LEVEL UP!
                </Text>
                <Text style={styles.overlayLine}>
                  Level {result!.levelBefore} → {result!.levelAfter}
                </Text>
              </>
            ) : null}
            <Text style={[styles.overlayLine, { color: colors.textDim, marginTop: 16 }]}>Tap to continue</Text>
          </SystemWindow>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', padding: 24 },
  overlayBig: {
    color: colors.success,
    fontFamily: mono,
    fontSize: 28,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 3,
  },
  overlayLine: { color: colors.text, textAlign: 'center', fontSize: 16, marginTop: 6 },
});

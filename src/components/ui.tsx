import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import React, { ReactNode, useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { colors, mono } from '../theme';

/** The glowing blue "system window" panel used across the app. */
export function SystemWindow({
  title,
  children,
  accent = colors.glow,
  style,
}: {
  title?: string;
  children: ReactNode;
  accent?: string;
  style?: ViewStyle;
}) {
  return (
    <View style={[styles.windowOuter, { shadowColor: accent, borderColor: accent }, style]}>
      <LinearGradient colors={['rgba(20, 45, 90, 0.95)', 'rgba(8, 16, 34, 0.95)']} style={styles.windowInner}>
        {title ? (
          <View style={styles.titleRow}>
            <View style={[styles.titleLine, { backgroundColor: accent }]} />
            <Text style={[styles.title, { color: accent }]}>{title}</Text>
            <View style={[styles.titleLine, { backgroundColor: accent }]} />
          </View>
        ) : null}
        {children}
      </LinearGradient>
    </View>
  );
}

export function Bar({
  value,
  max,
  color = colors.glow,
  height = 10,
}: {
  value: number;
  max: number;
  color?: string;
  height?: number;
}) {
  const pct = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  const anim = useRef(new Animated.Value(pct)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: pct, duration: 450, useNativeDriver: false }).start();
  }, [pct, anim]);
  return (
    <View style={[styles.barTrack, { height, borderRadius: height / 2 }]}>
      <Animated.View
        style={{
          height,
          borderRadius: height / 2,
          backgroundColor: color,
          shadowColor: color,
          shadowOpacity: 0.9,
          shadowRadius: 6,
          width: anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
        }}
      />
    </View>
  );
}

export function GlowButton({
  label,
  onPress,
  color = colors.glow,
  disabled,
  small,
  outline,
  style,
}: {
  label: string;
  onPress: () => void;
  color?: string;
  disabled?: boolean;
  small?: boolean;
  outline?: boolean;
  style?: ViewStyle;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        {
          borderColor: color,
          backgroundColor: outline ? 'transparent' : pressed ? color : 'rgba(79,195,255,0.12)',
          shadowColor: color,
          opacity: disabled ? 0.4 : 1,
        },
        style,
      ]}
    >
      {({ pressed }) => (
        <Text
          style={[styles.buttonText, small && { fontSize: 14 }, { color: pressed && !outline ? colors.bg : color }]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function Label({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return <Text style={[styles.label, style]}>{children}</Text>;
}

export function Big({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return <Text style={[styles.big, style]}>{children}</Text>;
}

export function Stepper({
  value,
  onChange,
  step = 1,
  min = 0,
  max = 999,
  format = (n: number) => String(n),
}: {
  value: number;
  onChange: (n: number) => void;
  step?: number;
  min?: number;
  max?: number;
  format?: (n: number) => string;
}) {
  const wrap = (n: number) => (n > max ? min : n < min ? max : n);
  return (
    <View style={styles.stepper}>
      <Pressable style={styles.stepBtn} onPress={() => onChange(wrap(value - step))} hitSlop={8}>
        <Text style={styles.stepBtnText}>−</Text>
      </Pressable>
      <Text style={styles.stepValue}>{format(value)}</Text>
      <Pressable style={styles.stepBtn} onPress={() => onChange(wrap(value + step))} hitSlop={8}>
        <Text style={styles.stepBtnText}>+</Text>
      </Pressable>
    </View>
  );
}

export const pad2 = (n: number) => String(n).padStart(2, '0');

const styles = StyleSheet.create({
  windowOuter: {
    borderWidth: 1,
    borderRadius: 6,
    shadowOpacity: 0.7,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
    marginBottom: 16,
    backgroundColor: colors.bg,
  },
  windowInner: { borderRadius: 6, padding: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  titleLine: { flex: 1, height: 1, opacity: 0.5 },
  title: { fontFamily: mono, fontSize: 13, letterSpacing: 3, marginHorizontal: 10, fontWeight: '700' },
  barTrack: { backgroundColor: 'rgba(255,255,255,0.07)', overflow: 'hidden', width: '100%' },
  button: {
    borderWidth: 1,
    borderRadius: 4,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
    shadowOpacity: 0.6,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },
  buttonSmall: { paddingVertical: 9, paddingHorizontal: 12 },
  buttonText: { fontFamily: mono, fontSize: 16, fontWeight: '700', letterSpacing: 2 },
  label: { color: colors.textDim, fontFamily: mono, fontSize: 11, letterSpacing: 2, textTransform: 'uppercase' },
  big: { color: colors.text, fontSize: 28, fontWeight: '800' },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.panelEdge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { color: colors.glow, fontSize: 22, fontWeight: '700' },
  stepValue: { color: colors.text, fontFamily: mono, fontSize: 22, minWidth: 48, marginHorizontal: 4, textAlign: 'center' },
});

import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import React, { ReactNode, useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { addDays, DayTotal, isCleared, parseDay, weekStart } from '../logic';
import { colors, display, displayBold, rankColors } from '../theme';

/** The glowing blue "system window" panel used across the app. */
export function SystemWindow({
  title,
  right,
  children,
  accent = colors.glow,
  style,
}: {
  title?: string;
  right?: ReactNode; // beside the title
  children: ReactNode;
  accent?: string;
  style?: ViewStyle;
}) {
  return (
    <View style={[styles.windowOuter, style]}>
      <LinearGradient
        colors={['#17315F', '#0F1C38']}
        locations={[0, 0.65]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.35, y: 1 }}
        style={styles.windowInner}
      >
        {title ? (
          <View style={styles.titleRow}>
            <Text accessibilityRole="header" style={[styles.title, accent !== colors.glow && { color: accent }]}>
              {title}
            </Text>
            {right}
          </View>
        ) : null}
        {children}
      </LinearGradient>
      <View pointerEvents="none" style={[styles.corner, styles.cornerTop, { borderColor: accent }]} />
      <View pointerEvents="none" style={[styles.corner, styles.cornerBottom, { borderColor: accent }]} />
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
  solid,
  style,
}: {
  label: string;
  onPress: () => void;
  color?: string;
  disabled?: boolean;
  small?: boolean;
  outline?: boolean;
  solid?: boolean; // the main action of a screen
  style?: ViewStyle;
}) {
  return (
    <Pressable
      disabled={disabled}
      accessibilityRole="button"
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        {
          borderColor: color,
          backgroundColor: outline ? 'transparent' : solid || pressed ? color : colors.raised,
          opacity: disabled ? 0.4 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
        style,
      ]}
    >
      {({ pressed }) => (
        <Text
          style={[
            styles.buttonText,
            small && { fontSize: 15 },
            { color: (solid || pressed) && !outline ? colors.ink : color },
          ]}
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

/** The rank letter in a glowing diamond. */
export function RankBadge({ letter, size = 34, solid }: { letter: string; size?: number; solid?: boolean }) {
  const c = rankColors[letter] ?? colors.glow;
  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          margin: size * 0.14,
          borderWidth: size > 80 ? 4 : 2,
          borderRadius: size * 0.15,
          borderColor: c,
          boxShadow: `0 0 ${Math.round(size * 0.35)}px ${c}66`,
        },
        solid && { backgroundColor: '#060c1a' },
      ]}
    >
      <Text
        style={{
          color: c,
          fontSize: size * 0.55,
          lineHeight: size * 0.7,
          fontFamily: displayBold,
          transform: [{ rotate: '-45deg' }],
        }}
      >
        {letter}
      </Text>
    </View>
  );
}

export function Pill({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={[styles.pill, active && styles.pillActive]}
    >
      <Text style={[styles.pillText, active && { color: colors.ink }]}>{label}</Text>
    </Pressable>
  );
}

/** Choose one member of the party. */
export function MemberPicker({
  members,
  value,
  onChange,
}: {
  members: { id: string; name: string }[];
  value?: string;
  onChange: (id: string) => void;
}) {
  if (members.length < 2) return null;
  return (
    <View style={styles.members}>
      {members.map((m) => (
        <Pill key={m.id} label={m.name} active={m.id === value} onPress={() => onChange(m.id)} />
      ))}
    </View>
  );
}

const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** Monday to Sunday: filled when the quest was cleared. */
export function WeekDots({ days, color, today }: { days: Map<string, DayTotal>; color: string; today: string }) {
  return (
    <View style={styles.dots}>
      {[0, 1, 2, 3, 4, 5, 6]
        .map((i) => addDays(weekStart(today), i))
        .map((d) => {
          const t = days.get(d);
          const future = d > today;
          const done = isCleared(t);
          const partial = !!t && !done;
          return (
            <View key={d} style={{ alignItems: 'center', opacity: future ? 0.35 : 1 }}>
              <View
                style={[
                  styles.dot,
                  { borderColor: color },
                  done && { backgroundColor: color, shadowColor: color, shadowOpacity: 0.9, shadowRadius: 6 },
                  partial && { backgroundColor: 'rgba(127,147,181,0.35)' },
                ]}
              />
              <Text style={[styles.dotLabel, d === today && { color }]}>{DOW[parseDay(d).getDay()]}</Text>
            </View>
          );
        })}
    </View>
  );
}

export const pad2 = (n: number) => String(n).padStart(2, '0');

/** Sharp where the brackets sit, round at the other corners. */
const CUT = { borderTopLeftRadius: 6, borderTopRightRadius: 16, borderBottomRightRadius: 6, borderBottomLeftRadius: 16 };

const styles = StyleSheet.create({
  windowOuter: {
    borderWidth: 1,
    borderColor: 'rgba(59, 120, 194, 0.4)',
    ...CUT,
    marginTop: 12,
    backgroundColor: colors.bg,
  },
  windowInner: { ...CUT, padding: 16 },
  corner: { position: 'absolute', width: 18, height: 18 },
  cornerTop: { left: -1, top: -1, borderLeftWidth: 2, borderTopWidth: 2, borderTopLeftRadius: 6 },
  cornerBottom: { right: -1, bottom: -1, borderRightWidth: 2, borderBottomWidth: 2, borderBottomRightRadius: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 },
  title: { color: colors.text, fontFamily: displayBold, fontSize: 18, flexShrink: 1 },
  barTrack: { backgroundColor: 'rgba(255,255,255,0.07)', overflow: 'hidden', width: '100%' },
  button: {
    borderWidth: 1,
    borderRadius: 12,
    minHeight: 52,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonSmall: { minHeight: 44, paddingHorizontal: 12 },
  buttonText: { fontFamily: display, fontSize: 17, textAlign: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5 },
  dotLabel: { color: colors.textDim, fontSize: 11, marginTop: 4, fontFamily: display },
  members: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  pill: {
    borderWidth: 1,
    borderColor: colors.edge,
    borderRadius: 22,
    backgroundColor: colors.inset,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  pillActive: { backgroundColor: colors.glow, borderColor: colors.glow },
  pillText: { color: colors.text, fontFamily: display, fontSize: 14 },
  badge: { alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '45deg' }] },
  label: { color: colors.textDim, fontFamily: display, fontSize: 14 },
  big: { color: colors.text, fontSize: 28, fontWeight: '800' },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.edge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { color: colors.glow, fontSize: 22, fontWeight: '700' },
  stepValue: {
    color: colors.text,
    fontFamily: display,
    fontSize: 22,
    minWidth: 48,
    marginHorizontal: 4,
    textAlign: 'center',
  },
});

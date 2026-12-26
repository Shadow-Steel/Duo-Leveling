import React from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';
import { colors } from '../theme';

// The icons are a small font of our own, drawn by scripts/make-icons.py. Each has its place in this list.
export const ICONS = [
  'today',
  'plan',
  'guides',
  'party',
  'progress',
  'gear',
  'chat',
  'ok',
  'plus',
  'minus',
  'back',
  'x',
  'go',
  'swap',
  'play',
  'pause',
  'shield',
  'warn',
  'cheer',
  'run',
  'stretch',
  'watch',
  'heart',
  'kit',
  'home',
  'water',
  'protein',
  'sleep',
  'steps',
  'calendar',
  'journal',
  'trophy',
  'bin',
] as const;
export type IconName = (typeof ICONS)[number];

export const iconFont = { DuoIcons: require('../../assets/icons.ttf') };

/** Decoration only: whatever it stands for is also said in words. */
export function Icon({
  name,
  size = 22,
  color = colors.text,
  style,
}: {
  name: IconName;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <Text
      aria-hidden
      allowFontScaling={false}
      style={[
        { fontFamily: 'DuoIcons', fontSize: size, lineHeight: size, width: size, color, includeFontPadding: false },
        style,
      ]}
    >
      {String.fromCharCode(0xe000 + ICONS.indexOf(name))}
    </Text>
  );
}

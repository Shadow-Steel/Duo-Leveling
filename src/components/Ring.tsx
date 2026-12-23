import React, { ReactNode } from 'react';
import { View } from 'react-native';
import { colors } from '../theme';

const TICKS = 48;

/** Progress ring made of small glowing ticks (plain views, so no extra native module). */
export function Ring({
  value,
  max,
  size = 104,
  color = colors.glow,
  children,
}: {
  value: number;
  max: number;
  size?: number;
  color?: string;
  children?: ReactNode;
}) {
  const share = max > 0 ? Math.min(1, value / max) : 0;
  // Any progress lights at least one tick, and only a full ring lights them all.
  const lit = share >= 1 ? TICKS : Math.min(TICKS - 1, value > 0 ? Math.max(1, Math.round(share * TICKS)) : 0);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {Array.from({ length: TICKS }, (_, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: size / 2 - 1.5,
            top: size / 2 - 5,
            width: 3,
            height: 10,
            borderRadius: 1.5,
            backgroundColor: i < lit ? color : 'rgba(127,147,181,0.22)',
            transform: [{ rotate: `${(360 / TICKS) * i}deg` }, { translateY: -(size / 2 - 5) }],
          }}
        />
      ))}
      {children}
    </View>
  );
}

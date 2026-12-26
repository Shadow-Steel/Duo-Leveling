import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, IconName } from './icons';

const SIZE = 58;
const LINE = 5;

/** A ring that fills from the top. Each half is a half ring that turns out from behind its own edge. */
export function HabitRing({ share, icon, color }: { share: number; icon: IconName; color: string }) {
  const p = Math.max(0, Math.min(1, share));
  const half = (side: 'left' | 'right', degrees: number) => {
    // The right window holds a ring whose left half is drawn, so nothing shows until it turns.
    const hidden = side === 'right' ? { borderLeftColor: color, borderBottomColor: color } : { borderRightColor: color, borderTopColor: color };
    return (
      <View style={[s.window, side === 'right' ? { right: 0 } : { left: 0 }]}>
        <View
          style={[
            s.ring,
            side === 'right' ? { right: 0 } : { left: 0 },
            hidden,
            // The two coloured borders make a half ring that is turned by 45 degrees.
            { transform: [{ rotate: `${degrees + 45}deg` }] },
          ]}
        />
      </View>
    );
  };
  return (
    <View style={s.box}>
      <View style={[s.ring, { left: 0, borderColor: 'rgba(255, 255, 255, 0.09)' }]} />
      {p > 0 ? half('right', Math.min(p, 0.5) * 360) : null}
      {p > 0.5 ? half('left', (p - 0.5) * 360) : null}
      <Icon name={p >= 1 ? 'ok' : icon} size={24} color={p >= 1 ? color : '#C4D2EC'} />
    </View>
  );
}

const s = StyleSheet.create({
  box: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  window: { position: 'absolute', top: 0, width: SIZE / 2, height: SIZE, overflow: 'hidden' },
  ring: {
    position: 'absolute',
    top: 0,
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: LINE,
    borderColor: 'transparent',
  },
});

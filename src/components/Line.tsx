import React from 'react';
import { View } from 'react-native';

type Point = readonly [x: number, y: number];

/** A straight line between two points, as a thin view that is turned. */
export function Line({ from: [ax, ay], to: [bx, by], color, width = 3 }: { from: Point; to: Point; color: string; width?: number }) {
  const length = Math.hypot(bx - ax, by - ay);
  return (
    <View
      style={{
        position: 'absolute',
        left: (ax + bx - length) / 2,
        top: (ay + by - width) / 2,
        width: length,
        height: width,
        borderRadius: width / 2,
        backgroundColor: color,
        transform: [{ rotate: `${Math.atan2(by - ay, bx - ax)}rad` }],
      }}
    />
  );
}

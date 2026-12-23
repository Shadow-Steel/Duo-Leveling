import React, { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { View } from 'react-native';
import { createFx, Fx } from './engine';
import { FxHandle, FxProps } from './types';

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const FxView = forwardRef<FxHandle, FxProps>(function FxView({ scene, style, label }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const fx = useRef<Fx | null>(null);
  const current = useRef(scene);
  current.current = scene;

  useLayoutEffect(() => {
    fx.current = createFx(canvas.current!, { calm: reducedMotion() });
    fx.current.set(current.current);
    return () => fx.current?.stop();
  }, []);
  const key = JSON.stringify(scene);
  useEffect(() => fx.current?.set(current.current), [key]);

  useImperativeHandle(ref, () => ({
    play: (name, args) => fx.current?.play(name, args),
    reset: () => fx.current?.set(current.current, true),
  }));

  return (
    <View style={style} pointerEvents="none" accessibilityLabel={label} role={label ? 'img' : undefined}>
      <canvas ref={canvas} style={{ width: '100%', height: '100%', display: 'block' }} />
    </View>
  );
});

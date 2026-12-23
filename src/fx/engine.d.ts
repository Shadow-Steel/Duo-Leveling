import type { FxScene, Play } from './types';

export interface Form {
  n: number;
  name: string;
  h: [dark: string, mid: string, light: string];
  a: [outer: string, inner: string];
}
export const FORMS: Form[];

export interface Fx {
  set(scene: FxScene, reset?: boolean): void;
  play: Play;
  stop(): void;
}
export function createFx(canvas: HTMLCanvasElement, options?: { calm?: boolean; fps?: number }): Fx;

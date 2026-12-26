// Positions on a stage are shares of its width and height; sizes are in points.

export interface Aura {
  x: number;
  y: number;
  power: number;
  rate?: number; // how fast `power` is reached: the share of the gap closed 12 times a second
  colors: [outer: string, inner: string];
  alpha: number;
}

export type FxScene =
  | { type: 'quest'; push: number; abs: number }
  | { type: 'fighter'; form: number; awake: boolean }
  | { type: 'radar'; values: number[]; compare?: number[]; pick: number; from?: Record<string, number> }
  | { type: 'coach'; talking: boolean }
  | { type: 'body'; spots: [x: number, y: number, rx: number, ry: number, on: boolean | string, picked?: boolean][] }
  | { type: 'boss'; look: number; hurt: number; from?: { hurt: number } }
  | { type: 'beams'; share: number; from?: { share: number } }
  | {
      type: 'stage';
      aura?: Aura;
      trail?: { x: number; y: number; r: number; w: number; v: number; kind: 'water' | 'flame' | 'wind' };
      fighter?: { x: number; y: number; r: number; form: number };
      from?: { power?: number; trail?: number };
    };

/** One-off effects; the arguments of each are in engine.js under `plays`. */
export interface Effects {
  flash: [color: string];
  lines: [ms: number, x: number, y: number, radius: number, color: string];
  bolts: [ms: number, x: number, y: number, radius: number];
  cracks: [x: number, y: number];
  star: [ms: number, x: number, y: number, color: string, size?: number];
  burst: [x: number, y: number, color: string, pieces: number];
  rocks: [ms: number];
  shadows: [];
  slash: [ms: number];
  fuse: [ms: number, x: number, y: number];
  word: [text: string, x: number, y: number, size: number, up?: boolean, ms?: number];
  hit: [text: string, color: string]; // the raid boss takes damage
}

export type Play = <K extends keyof Effects>(name: K, args: Effects[K]) => void;

export interface FxHandle {
  play: Play;
  /** Drop running effects and jump to the current scene. */
  reset(): void;
}

export interface FxProps {
  scene: FxScene;
  style?: import('react-native').StyleProp<import('react-native').ViewStyle>;
  label?: string; // what the picture shows, for screen readers
}

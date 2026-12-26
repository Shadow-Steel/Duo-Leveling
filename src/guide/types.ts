import type { ExerciseId } from '../fit/exercises';

export interface FigureProps {
  id: ExerciseId;
  wrong: boolean;
  slow: boolean;
  playing: boolean;
  /** A new object turns the figure, also to the same angle again. */
  turn: { angle: number } | null;
  onPhase: (phase: number) => void;
  /** Whether this phone can draw the figure. */
  onReady: (works: boolean) => void;
}

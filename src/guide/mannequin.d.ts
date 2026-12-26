export interface Figure {
  /** Every exercise it can show. */
  ids: string[];
  /** Puts the figure into an element and starts it. Returns false when the phone has no WebGL. */
  mount(el: HTMLElement, options: ShowOptions & { id: string }): boolean;
  unmount(): void;
  show(id: string, options?: ShowOptions): void;
  /** Turns to an angle in degrees: 0 is from the side, 90 from the front. */
  turn(angle: number): void;
  speed(factor: number): void;
  play(on: boolean): void;
}

export interface ShowOptions {
  wrong?: boolean; // the common mistake
  play?: boolean;
  restart?: boolean;
  turn?: boolean; // to the angle that shows this best
  on?: (phase: number) => void; // the repetition entered its next part, 0 to 3
}

export function createFigure(three: unknown): Figure;

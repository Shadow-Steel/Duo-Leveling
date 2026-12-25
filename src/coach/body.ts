import { daysBetween } from '../season';
import { CoachData } from './data';

// Limits follow https://www.nhs.uk/conditions/obesity/
const LIMITS = { usual: [18.5, 25, 30], lower: [18.5, 23, 27.5] };
export const ADULT = 18;

export const RANGE = { weight: [30, 250], height: [120, 230], age: [10, 100] } as const;
export const inRange = (n: number, [min, max]: readonly [number, number]) => n >= min && n <= max;

export const round1 = (n: number) => Math.round(n * 10) / 10;
export const weightNow = (c: CoachData): number | undefined => c.weights[c.weights.length - 1]?.[1];
export const bmiOf = (kg: number, cm: number) => kg / (cm / 100) ** 2;

/** Full years only, so nobody counts as an adult too early. */
export const ageOn = (c: CoachData, today: string) =>
  c.age && c.age.years + Math.floor(Math.max(0, daysBetween(c.age.on, today)) / 365.25);
export const isAdult = (c: CoachData, today: string) => (ageOn(c, today) ?? 0) >= ADULT;

export interface Bmi {
  value: number;
  limits: number[];
  band: 'Underweight' | 'Healthy range' | 'Overweight range' | 'Obesity range';
  healthy: [from: number, to: number]; // kg at this height
}

/** Only for adults who have entered everything it needs. */
export function bmiFor(c: CoachData, today: string): Bmi | null {
  const kg = weightNow(c);
  if (!kg || !c.height || !isAdult(c, today)) return null;
  const limits = c.lowBmi ? LIMITS.lower : LIMITS.usual;
  const value = round1(bmiOf(kg, c.height));
  const band =
    value < limits[0]
      ? 'Underweight'
      : value < limits[1]
        ? 'Healthy range'
        : value < limits[2]
          ? 'Overweight range'
          : 'Obesity range';
  const square = (c.height / 100) ** 2;
  return { value, limits, band, healthy: [Math.ceil(limits[0] * square), Math.floor((limits[1] - 0.1) * square)] };
}

/** One weight per day; the last one entered counts. */
export function withWeight(c: CoachData, day: string, kg: number): CoachData['weights'] {
  return [...c.weights.filter(([d]) => d !== day), [day, kg] as [string, number]].sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

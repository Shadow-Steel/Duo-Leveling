import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NumberGoal } from '../fit/data';
import { historyOf, Measures, tidy } from '../fit/goals';
import { parseDay } from '../logic';
import { daysBetween } from '../season';
import { colors, displayBold } from '../theme';
import { Line } from './Line';

const HEIGHT = 128;
const TOP = 14;
const BOTTOM = HEIGHT - 24;
const NO_DATE = 0.62; // without a date, today sits here
const DASH = 9;

export const niceDate = (day: string, long = false) =>
  parseDay(day).toLocaleDateString(undefined, { day: 'numeric', month: long ? 'long' : 'short', year: long ? 'numeric' : undefined });

/** The way from the start to the goal. Getting closer always goes up, also for a goal to weigh less. */
export function GoalChart({ goal: g, measures: m }: { goal: NumberGoal; measures: Measures }) {
  const [width, setWidth] = useState(0);
  const history = historyOf(g, m).slice(-60);
  const now = history[history.length - 1][1];
  const share = (v: number) => (v - g.from) / (g.to - g.from || 1);
  const shares = history.map(([, v]) => share(v));
  const low = Math.min(0, ...shares);
  const high = Math.max(1, ...shares);

  const left = 12 + 8 * Math.max(tidy(g.from).length, tidy(g.to).length);
  const right = width - 12;
  const past = Math.max(1, daysBetween(g.since, m.today));
  const end = g.date && g.date > m.today ? daysBetween(g.since, g.date) : past / (g.date ? 1 : NO_DATE);
  const x = (day: string) => left + (right - left) * Math.max(0, Math.min(1, daysBetween(g.since, day) / end));
  const y = (s: number) => BOTTOM - ((BOTTOM - TOP) * (s - low)) / (high - low);

  const points = history.map(([day, v]): [number, number] => [x(day), y(share(v))]);
  const last = points[points.length - 1];
  const start: [number, number] = [left, y(0)];
  const goal: [number, number] = [g.date ? x(g.date) : right, y(1)];
  const dashes = Math.floor(Math.hypot(goal[0] - start[0], goal[1] - start[1]) / DASH);
  const along = (k: number): [number, number] => [start[0] + (goal[0] - start[0]) * k, start[1] + (goal[1] - start[1]) * k];

  return (
    <View
      style={{ height: HEIGHT, marginTop: 12 }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`From ${tidy(g.from)} to ${tidy(now)} ${g.unit}, goal ${tidy(g.to)}`}
    >
      {width ? (
        <>
          <Line from={[left, y(1)]} to={[right, y(1)]} color="rgba(255,255,255,0.12)" width={1} />
          <Line from={[left, y(0)]} to={[right, y(0)]} color="rgba(255,255,255,0.12)" width={1} />
          <Text style={[s.value, { top: y(1) - 9, width: left - 7 }]}>{tidy(g.to)}</Text>
          <Text style={[s.value, { top: y(0) - 9, width: left - 7 }]}>{tidy(g.from)}</Text>
          <Text style={[s.when, { left }]}>Start</Text>
          <Text style={[s.when, { right: 12 }]}>{g.date ? niceDate(g.date) : 'No date'}</Text>
          {g.date
            ? Array.from({ length: dashes }, (_, i) => (
                <Line key={i} from={along(i / dashes)} to={along((i + 0.45) / dashes)} color="#7F91B3" width={1.5} />
              ))
            : null}
          {points.map((p, i) => (i ? <Line key={`${i}p`} from={points[i - 1]} to={p} color={colors.glow} /> : null))}
          <View style={[s.dot, { left: last[0] - 7, top: last[1] - 7 }]} />
          <Text
            style={[
              s.now,
              { left: Math.max(left, Math.min(width - 60, last[0] - 30)), top: last[1] < 30 ? last[1] + 9 : last[1] - 29 },
            ]}
          >
            {tidy(now)}
          </Text>
        </>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  value: { position: 'absolute', left: 0, textAlign: 'right', color: colors.textDim, fontSize: 13, lineHeight: 18 },
  when: { position: 'absolute', bottom: 0, color: colors.textDim, fontSize: 13, lineHeight: 17 },
  dot: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
    borderColor: colors.card,
    backgroundColor: colors.glow,
  },
  now: { position: 'absolute', width: 60, textAlign: 'center', color: colors.text, fontFamily: displayBold, fontSize: 15 },
});

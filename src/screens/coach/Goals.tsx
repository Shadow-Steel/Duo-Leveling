import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { bmiOf, inRange, isAdult, RANGE, weightNow } from '../../coach/body';
import { Goal, GOAL_KINDS } from '../../coach/data';
import { goalShare, insights, pushupTarget, weightText } from '../../coach/plan';
import { Bar, GlowButton, Label, Pill, SystemWindow } from '../../components/ui';
import { uuid } from '../../ids';
import { colors } from '../../theme';
import type { PageProps } from '../Coach';
import { coachStyles as cs, Field, toNumber } from './shared';

const HINTS: Record<Goal['kind'], string> = {
  Fitness: 'Run 5 km without stopping',
  Looks: 'Stronger chest and arms',
  Weight: 'Your target weight in kg, such as 78',
  Habit: 'Stretch every morning',
};
const LOWEST_BMI = 18.5;
const HIGHEST_BMI = 30;

export function Goals({ app, facts }: PageProps) {
  const { coach, today } = app;
  const [kind, setKind] = useState<Goal['kind']>('Fitness');
  const [text, setText] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  /** A goal, or the reason why not. */
  const make = (): Goal | string => {
    const t = text.trim();
    if (!t) return 'Type your goal first.';
    const base = { id: uuid(), kind, done: 0 };
    if (kind !== 'Weight') {
      const to = pushupTarget(t);
      const from = Math.round(insights({ ...facts, coach: { ...coach, forgot: [] } }).reps?.now.push ?? 0);
      return to && to > from ? { ...base, text: t, auto: { what: 'pushups', from, to } } : { ...base, text: t };
    }
    const to = toNumber(t.replace(/\s*kgs?$/i, ''));
    const now = weightNow(coach);
    if (!inRange(to, RANGE.weight)) return 'Type your target weight in kg, such as 78.';
    if (!now || !coach.height || !coach.age) return 'Save your weight, height and age on the Body page first.';
    if (!isAdult(coach, today)) return 'Weight goals are for adults. Talk to a parent or a clinic first.';
    const square = (coach.height / 100) ** 2;
    if (bmiOf(to, coach.height) < LOWEST_BMI)
      return `${to} kg would be underweight for your height. The lowest healthy goal is ${Math.ceil(LOWEST_BMI * square)} kg.`;
    if (to > now && bmiOf(to, coach.height) > HIGHEST_BMI)
      return `Gaining to ${to} kg isn't a healthy goal for your height. The highest I can coach is ${Math.floor(HIGHEST_BMI * square)} kg.`;
    if (to === now) return 'That is your weight today. Add a habit or fitness goal to hold it.';
    return { ...base, text: `Reach ${to} kg`, auto: { what: 'weight', from: now, to } };
  };

  const add = () => {
    const g = make();
    if (typeof g === 'string') return setMessage(g);
    // One weight goal at a time; a new one replaces it.
    const others = coach.goals.filter((o) => g.auto?.what !== 'weight' || o.auto?.what !== 'weight');
    app.setCoach({ goals: [...others, g] });
    setText('');
    setMessage('Added.');
  };
  const mark = (id: string, done: number) =>
    app.setCoach({ goals: coach.goals.map((g) => (g.id === id ? { ...g, done } : g)) });

  return (
    <>
      <SystemWindow title="Your goals">
        {coach.goals.length ? null : <Text style={cs.dim}>Add your first goal below. Your plan is built around it.</Text>}
        {coach.goals.map((g) => {
          const share = goalShare(g, facts);
          return (
            <View key={g.id} style={{ paddingVertical: 10, borderTopWidth: 1, borderColor: '#1b3560' }}>
              <View style={[cs.row, { marginBottom: 6 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={cs.itemTitle}>{g.text}</Text>
                  <Text style={cs.dim}>{g.kind}</Text>
                </View>
                <Text style={[cs.big, share >= 100 && { color: colors.success }]}>{share}%</Text>
              </View>
              <Bar value={share} max={100} color={colors.success} height={8} />
              {g.auto?.what === 'weight' ? (
                <Text style={[cs.dim, { marginTop: 8 }]}>{weightText(facts)}</Text>
              ) : g.auto ? (
                <Text style={[cs.dim, { marginTop: 8 }]}>Counts your best day of the last two weeks.</Text>
              ) : null}
              <View style={[cs.row, { marginTop: 10 }]}>
                {g.auto ? null : (
                  <>
                    <Pill label="− 10%" onPress={() => mark(g.id, Math.max(0, g.done - 10))} />
                    <Pill label="+ 10%" onPress={() => mark(g.id, Math.min(100, g.done + 10))} />
                  </>
                )}
                <View style={{ flex: 1 }} />
                <Pill label="Remove" onPress={() => app.setCoach({ goals: coach.goals.filter((o) => o.id !== g.id) })} />
              </View>
            </View>
          );
        })}
      </SystemWindow>

      <SystemWindow title="Add a goal">
        <Label>Type</Label>
        <View style={[cs.wrap, { marginTop: 6, marginBottom: 14 }]}>
          {GOAL_KINDS.map((k) => (
            <Pill
              key={k}
              label={k}
              active={k === kind}
              onPress={() => {
                setKind(k);
                setMessage(null);
              }}
            />
          ))}
        </View>
        <View style={{ flexDirection: 'row' }}>
          <Field
            label={kind === 'Weight' ? 'Target weight' : 'Goal'}
            value={text}
            onChangeText={setText}
            placeholder={HINTS[kind]}
            maxLength={40}
            keyboardType={kind === 'Weight' ? 'decimal-pad' : 'default'}
          />
        </View>
        <GlowButton label="Add goal" solid onPress={add} style={{ marginTop: 12 }} />
        <Text style={[cs.dim, { marginTop: 10 }]} accessibilityLiveRegion="polite">
          {message ?? 'Weight and pushup goals, such as "40 pushups in a day", fill in by themselves. Only you see your goals.'}
        </Text>
      </SystemWindow>
    </>
  );
}

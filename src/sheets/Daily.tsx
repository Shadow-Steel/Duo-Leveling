import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, Cta, Field, IconButton, Listed, Seg, Sheet, text } from '../components/kit';
import { SystemWindow } from '../components/ui';
import type { Check, Level } from '../fit/data';
import { HEALTH_CHECK } from '../fit/exercises';
import { levelOn } from '../fit/week';
import { useFlow } from '../flow/context';
import { say } from '../flow/speech';
import { usePlan } from '../flow/usePlan';
import { uuid } from '../ids';
import { colors } from '../theme';
import type { AppModel } from '../useApp';
import { slow } from './Guide';

type Answer = 'sleep' | 'energy' | 'sore';
const QUESTIONS: { key: Answer; title: string; options: string[] }[] = [
  { key: 'sleep', title: 'Sleep', options: ['Bad', 'Okay', 'Good'] },
  { key: 'energy', title: 'Energy', options: ['Low', 'Okay', 'High'] },
  { key: 'sore', title: 'Sore muscles', options: ['Very', 'A little', 'None'] },
];
const RESULT: Record<Level, { title: string; detail: string }> = {
  full: { title: 'Full session today', detail: 'You are ready.' },
  less: { title: 'One set fewer today', detail: 'You are a bit low, so I shortened every exercise.' },
  light: { title: 'Easy mobility today', detail: 'Rest is training too. Your week and your streak are safe.' },
};

/** Three taps that decide how hard today is. */
export function CheckSheet({ app }: { app: AppModel }) {
  const { back } = useFlow();
  const { goal, session } = usePlan(app);
  const { fit, today, setFit } = app;
  const check: Check = fit.check?.day === today ? fit.check : { day: today };
  const level = levelOn(fit, today);
  return (
    <Sheet
      title="How do you feel?"
      close
      onBack={back}
      footer={<Cta label="Done" disabled={!level} onPress={back} style={{ marginTop: 0 }} />}
    >
      {QUESTIONS.map(({ key, title, options }) => (
        <View key={key} style={{ marginTop: 18 }}>
          <Text style={[text.dim, { marginBottom: 7 }]}>{title}</Text>
          <Seg
            label={title}
            options={options.map((o, i) => [i, o] as const)}
            value={check[key]}
            // A new answer counts more than an earlier choice under Coach.
            onChange={(v) => setFit({ check: { ...check, [key]: v, choice: undefined } })}
          />
        </View>
      ))}
      {level ? (
        <SystemWindow title={RESULT[level].title} style={{ marginTop: 20 }}>
          <Text style={text.dim}>
            {level === 'less' && session?.kind === 'run' ? 'You are a bit low, so I made the run shorter.' : RESULT[level].detail}
          </Text>
          {level !== 'full' && goal?.why ? (
            <Text style={[text.small, { marginTop: 10 }]}>Your reason: "{goal.why}"</Text>
          ) : null}
        </SystemWindow>
      ) : (
        <Text style={[text.dim, { marginTop: 20 }]}>I adjust today's session to your answers.</Text>
      )}
    </Sheet>
  );
}

/** Asked once, before the first guided session. */
export function HealthSheet({ app, day }: { app: AppModel; day: number }) {
  const { back, open } = useFlow();
  const ask = app.fit.health === 'ask';
  const start = () => {
    app.setFit({ health: 'ok' });
    back();
    say('Get ready'); // iPhones only allow speech that starts from a tap
    open({ kind: 'session', day });
  };
  return (
    <Sheet
      title="Before your first session"
      close
      onBack={back}
      footer={
        ask ? (
          <>
            <Cta label="Back to my day" onPress={back} style={{ marginTop: 0 }} />
            <Cta quiet label="Change my answer" onPress={() => app.setFit({ health: null })} />
          </>
        ) : (
          <>
            <Cta label="None of these" onPress={start} style={{ marginTop: 0 }} />
            <Cta quiet label="One applies to me" onPress={() => app.setFit({ health: 'ask' })} />
          </>
        )
      }
    >
      <Text style={text.ask}>Does any of this apply to you?</Text>
      <Listed items={HEALTH_CHECK} icon="dot" color={colors.gold} />
      {ask ? (
        <Card style={[slow, { marginTop: 18 }]}>
          <Text style={text.title}>Please talk to your doctor first</Text>
          <Text style={[text.small, { marginTop: 8 }]}>
            Your quest, goals and guides stay open. Training sessions wait until your doctor says yes.
          </Text>
          <Cta quiet label="My doctor said yes" onPress={start} />
        </Card>
      ) : null}
      <Text style={[text.dim, { marginTop: 18 }]}>Your answer stays on this phone. Based on NHS advice.</Text>
    </Sheet>
  );
}

const MAX_HABITS = 5;

/** The player's own daily habits. */
export function HabitSheet({ app }: { app: AppModel }) {
  const { back } = useFlow();
  const [habit, setHabitText] = useState('');
  const { ownHabits } = app.fit;
  const full = ownHabits.length >= MAX_HABITS;
  const add = () => {
    const t = habit.trim();
    if (!t || full) return;
    app.setFit((f) => ({ ownHabits: [...f.ownHabits, { id: uuid(), text: t }] }));
    back();
  };
  return (
    <Sheet title="Your own habits" close onBack={back}>
      {full ? (
        <Text style={text.dim}>You have {MAX_HABITS} habits. Remove one to add another.</Text>
      ) : (
        <>
          <Field
            label="What do you want to do every day?"
            value={habit}
            onChangeText={setHabitText}
            onSubmitEditing={add}
            maxLength={34}
            placeholder="For example, no phone after ten"
            returnKeyType="done"
            style={{ marginTop: 0 }}
          />
          <Cta label="Add habit" disabled={!habit.trim()} onPress={add} />
        </>
      )}
      {ownHabits.length ? (
        <Card style={{ marginTop: 20, paddingVertical: 6 }}>
          {ownHabits.map((h, i) => (
            <View key={h.id} style={[s.row, i > 0 && s.hair]}>
              <Text style={[text.body, { flex: 1 }]}>{h.text}</Text>
              <IconButton
                plain
                name="bin"
                color={colors.danger}
                label={`Remove ${h.text}`}
                onPress={() => app.setFit((f) => ({ ownHabits: f.ownHabits.filter((x) => x.id !== h.id) }))}
              />
            </View>
          ))}
        </Card>
      ) : null}
    </Sheet>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 },
  hair: { borderTopWidth: 1, borderColor: colors.hair },
});

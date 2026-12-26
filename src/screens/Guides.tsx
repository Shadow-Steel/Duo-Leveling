import React, { useState } from 'react';
import { Text } from 'react-native';
import { Card, Chips, Field, LinkCard, Page, text } from '../components/kit';
import { ExerciseRow } from '../components/moves';
import { AREA_NAMES, EXERCISE_IDS, ExerciseId, EXERCISES, LIFT_AREAS, LiftArea, needsText, setupFor } from '../fit/exercises';
import { placeOf } from '../fit/week';
import { useFlow } from '../flow/context';
import { colors } from '../theme';
import type { AppModel } from '../useApp';

type Shown = 'all' | LiftArea | 'mine';
const SHOWN: (readonly [Shown, string])[] = [
  ['all', 'All'],
  ...LIFT_AREAS.map((a) => [a, AREA_NAMES[a]] as const),
  ['mine', 'I can do now'],
];

export function Guides({ app }: { app: AppModel }) {
  const { open } = useFlow();
  const [find, setFind] = useState('');
  const [area, setArea] = useState<Shown>('all');
  // Only the places on this week's plan count, so the gym's equipment doesn't when nobody goes there.
  const places = new Set(app.fit.days.map((d) => placeOf(app.fit, d)));
  const can = (id: ExerciseId) => [...places].some((p) => setupFor(id, p.kit) !== null);
  const wanted = find.trim().toLowerCase();
  const list = EXERCISE_IDS.filter((id) => {
    const e = EXERCISES[id];
    const words = `${e.name} ${e.name.replace(/-/g, ' ')} ${e.name.replace(/-/g, '')} ${e.muscles} ${AREA_NAMES[e.area]}`.toLowerCase();
    return (area === 'all' || (area === 'mine' ? can(id) : e.area === area)) && (!wanted || words.includes(wanted));
  });
  return (
    <Page title="Technique guides" sub="Learn it first, then train">
      <Field
        value={find}
        onChangeText={setFind}
        placeholder="Search exercises or muscles"
        accessibilityLabel="Search exercises or muscles"
        autoCorrect={false}
        returnKeyType="search"
        style={{ marginTop: 6 }}
      />
      <Chips scroll options={SHOWN} value={area} onChange={setArea} style={{ marginTop: 12 }} />
      <Card style={{ paddingVertical: 8 }}>
        {list.map((id, i) => (
          <ExerciseRow
            key={id}
            id={id}
            first={!i}
            name={EXERCISES[id].name}
            detail={can(id) ? EXERCISES[id].muscles : `${EXERCISES[id].muscles}. Needs ${needsText(id)}`}
            onPress={() => open({ kind: 'guide', id })}
          />
        ))}
        {list.length ? null : (
          <Text style={[text.dim, { paddingVertical: 8 }]}>
            No guide with that name. You can still type it into your plan as your own exercise.
          </Text>
        )}
      </Card>
      <LinkCard
        icon="shield"
        tint={colors.success}
        title="Train safely"
        detail="Warm up, build up slowly, know when to stop"
        onPress={() => open({ kind: 'safety' })}
      />
    </Page>
  );
}

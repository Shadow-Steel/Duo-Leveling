import React, { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Card, Cta, Field, Section, Seg, Sheet, text, Tick } from '../components/kit';
import { confirmDestructive } from '../confirm';
import { HOME, Place } from '../fit/data';
import { addOwn, removeOwn, removePlace, savePlace } from '../fit/edit';
import { AREA_NAMES, asksWeight, EXERCISES, isExercise, KIT, KITS, LIFT_AREAS, LiftArea } from '../fit/exercises';
import { STILLS } from '../fit/stills';
import { possibleAt } from '../fit/week';
import { useFlow } from '../flow/context';
import { uuid } from '../ids';
import { colors } from '../theme';
import type { AppModel } from '../useApp';

const MAX_OWN = 12;

/** What there is to train with at one place. */
export function KitSheet({ app, id }: { app: AppModel; id: string }) {
  const { back, open } = useFlow();
  const place = app.fit.places.find((p) => p.id === id);
  const [name, setName] = useState(place?.name ?? '');
  const [kit, setKit] = useState('');
  const [exercise, setExercise] = useState('');
  const [area, setArea] = useState<LiftArea>('pull');
  if (!place) return <Sheet title="Your equipment" onBack={back}>{null}</Sheet>;

  const change = (patch: Partial<Place>) =>
    app.setFit((f) => {
      const now = f.places.find((p) => p.id === id);
      return now ? savePlace(f, { ...now, ...patch }) : {};
    });
  const own = app.fit.own.filter((o) => o.place === id);
  const ids = possibleAt(place).filter(isExercise);
  const total = ids.length + own.length;
  const add = () => {
    app.setFit((f) => addOwn(f, { id: `own-${uuid()}`, kit: kit.trim(), name: exercise.trim(), area, place: id }));
    setKit('');
    setExercise('');
  };

  return (
    <Sheet title="Your equipment" onBack={back} footer={<Cta label="Done" onPress={back} style={{ marginTop: 0 }} />}>
      <Field
        label="Place"
        value={name}
        onChangeText={(t) => {
          setName(t);
          if (t.trim()) change({ name: t.trim() });
        }}
        onBlur={() => setName(place.name)}
        maxLength={16}
        style={{ marginTop: 0 }}
      />

      <Section title="What do you have here?" />
      <Card style={{ paddingVertical: 6 }}>
        {KITS.map((k, i) => {
          const on = place.kit.includes(k);
          const ask = asksWeight(k);
          return (
            <View key={k}>
              <Tick
                line={i > 0}
                label={KIT[k].name}
                on={on}
                onPress={() => change({ kit: on ? place.kit.filter((x) => x !== k) : [...place.kit, k] })}
              />
              {on && ask ? (
                <View style={s.weights}>
                  <Text style={[text.dim, { flex: 1 }]}>{ask}</Text>
                  <TextInput
                    value={place.weights[k] ?? ''}
                    onChangeText={(t) => change({ weights: { ...place.weights, [k]: t } })}
                    accessibilityLabel={`${KIT[k].name}: ${ask}`}
                    placeholder="5, 8, 12"
                    placeholderTextColor="#7F91B3"
                    keyboardType="numbers-and-punctuation"
                    maxLength={40}
                    style={s.input}
                  />
                </View>
              ) : null}
            </View>
          );
        })}
        {own.map((o) => (
          <Tick
            key={o.id}
            label={o.kit}
            detail={`${o.name}, ${AREA_NAMES[o.area].toLowerCase()}. Tap to remove`}
            on
            onPress={() => app.setFit((f) => removeOwn(f, o.id))}
          />
        ))}
      </Card>

      <Section title={`You can do ${total} ${total === 1 ? 'exercise' : 'exercises'} here`} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.sideways}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
      >
        {ids.map((x) => (
          <Pressable
            key={x}
            onPress={() => open({ kind: 'guide', id: x })}
            accessibilityRole="button"
            style={({ pressed }) => [s.tile, pressed && { opacity: 0.8 }]}
          >
            <View style={s.picture}>
              <Image source={STILLS[x]} style={{ width: 80, height: 60 }} resizeMode="cover" />
            </View>
            <Text style={s.tileText}>{EXERCISES[x].name}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {app.fit.own.length < MAX_OWN ? (
        <Card style={{ marginTop: 20 }}>
          <Text style={text.title}>Something else?</Text>
          <Text style={[text.dim, { marginTop: 4 }]}>
            Add anything I don't know yet, and one exercise you do with it.
          </Text>
          <Field
            label="Equipment"
            value={kit}
            onChangeText={setKit}
            maxLength={22}
            placeholder="For example, gymnastic rings"
          />
          <Field
            label="Exercise"
            value={exercise}
            onChangeText={setExercise}
            maxLength={24}
            placeholder="For example, ring row"
          />
          <Text style={[text.dim, { marginTop: 18, marginBottom: 7 }]}>It trains</Text>
          <Seg label="It trains" options={LIFT_AREAS.map((a) => [a, AREA_NAMES[a]] as const)} value={area} onChange={setArea} />
          <Cta quiet label="Add it" disabled={!kit.trim() || !exercise.trim()} onPress={add} />
        </Card>
      ) : null}
      {id === HOME ? null : (
        <Pressable
          accessibilityRole="button"
          style={s.remove}
          onPress={() =>
            confirmDestructive(`Remove ${place.name}?`, 'Its equipment and your own exercises there go too.', 'Remove', () => {
              back();
              app.setFit((f) => removePlace(f, id));
            })
          }
        >
          <Text style={s.removeText}>Remove this place</Text>
        </Pressable>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  weights: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 38, paddingBottom: 10 },
  input: {
    width: 116,
    minHeight: 44,
    color: colors.text,
    fontSize: 16,
    borderWidth: 1,
    borderColor: colors.edge,
    borderRadius: 12,
    backgroundColor: colors.inset,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  sideways: { marginHorizontal: -16, marginTop: 12, flexGrow: 0 },
  tile: { width: 92, padding: 6, gap: 6, borderRadius: 12, backgroundColor: colors.card, alignItems: 'center' },
  picture: { width: 80, height: 60, borderRadius: 10, overflow: 'hidden', backgroundColor: '#1A2D54' },
  tileText: { color: colors.text, fontSize: 13, fontWeight: '500', textAlign: 'center' },
  remove: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 20, marginTop: 14 },
  removeText: { color: colors.danger, fontSize: 15, fontWeight: '600' },
});

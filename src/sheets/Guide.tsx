import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../components/icons';
import { Card, Cta, Fact, Field, Listed, Note, Numbered, Sheet, text } from '../components/kit';
import { ExerciseRow } from '../components/moves';
import { ExerciseId, EXERCISES, needsText, videoUrl } from '../fit/exercises';
import { choices, moveOf, placeOf, swapped, weekPlan } from '../fit/week';
import { useFlow } from '../flow/context';
import { GuideView } from '../guide/GuideView';
import { colors, display } from '../theme';
import type { AppModel } from '../useApp';

const openLink = (url: string) => Linking.openURL(url).catch(() => {});

/** How to do one exercise, and what goes wrong most. */
export function GuideSheet({ id }: { id: ExerciseId }) {
  const { back } = useFlow();
  const e = EXERCISES[id];
  return (
    <Sheet title={e.name} onBack={back}>
      <GuideView id={id} compare />
      <Text style={[text.dim, { marginTop: 14 }]}>
        Works your <Text style={{ color: colors.fire, fontWeight: '600' }}>{e.muscles.toLowerCase()}</Text>.{' '}
        {e.needs ? `You need: ${needsText(id)}.` : 'No equipment.'} Turn the figure with your finger.
      </Text>
      <Card>
        <Text style={text.title}>How to do it</Text>
        <Numbered items={e.how} />
      </Card>
      <Card>
        <Text style={text.title}>Stay safe</Text>
        <Listed items={e.safe} />
      </Card>
      <Card>
        <Fact label="Too hard?" value={e.easier} />
        <Fact label="Too easy?" value={e.harder} />
      </Card>
      <Card>
        <Text style={text.title}>Watch a real trainer</Text>
        <Pressable onPress={() => openLink(videoUrl(e))} accessibilityRole="link" style={s.video}>
          <View style={s.play}>
            <Icon name="play" color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.name}>{e.video ? e.video[1] : `Find a video about the ${e.name.toLowerCase()}`}</Text>
            <Text style={text.dim}>{e.video ? 'NASM trainers, on YouTube' : 'Searches YouTube for NASM trainers'}</Text>
          </View>
        </Pressable>
      </Card>
      {e.source ? (
        <Text style={s.source}>
          Steps based on the{' '}
          <Text style={s.link} accessibilityRole="link" onPress={() => openLink(e.source![1])}>
            {e.source[0]}
          </Text>
          .
        </Text>
      ) : (
        <Text style={s.source}>These steps have not been checked against a certified source yet.</Text>
      )}
    </Sheet>
  );
}

/** An exercise the player typed in. */
export function OwnSheet({ app, slot }: { app: AppModel; slot: string }) {
  const { back } = useFlow();
  const move = swapped(app.fit, slot);
  const wasSwapped = !!app.fit.swaps[slot];
  const undo = () => {
    app.setFit((f) => {
      const { [slot]: _, ...swaps } = f.swaps;
      return { swaps };
    });
    back();
  };
  return (
    <Sheet
      title={move.name}
      onBack={back}
      footer={
        <>
          {move.link ? <Cta icon="play" label="Open your video" onPress={() => openLink(move.link!)} /> : null}
          <Cta
            quiet
            label={wasSwapped ? `Go back to ${moveOf(app.fit, slot).name}` : 'Back'}
            onPress={wasSwapped ? undo : back}
          />
        </>
      }
    >
      <Text style={text.ask}>Your own exercise</Text>
      <Text style={text.dim}>
        There is no 3D guide for this one.{move.link ? '' : ' You can add a video link when you swap an exercise.'}
      </Text>
    </Sheet>
  );
}

/** Another exercise for the same area, or one the player types in. */
export function SwapSheet({ app, slot, day }: { app: AppModel; slot: string; day: number }) {
  const { back } = useFlow();
  const { fit, today, extras, coach } = app;
  const [name, setName] = useState('');
  const [link, setLink] = useState('');
  const [wrongLink, setWrongLink] = useState(false);
  const now = swapped(fit, slot);
  const session = weekPlan(fit, { today, injury: coach.injury, extras }).find((x) => x.day === day);
  const used = (session?.moves ?? []).map((m) => m.id ?? m.slot);
  const area = moveOf(fit, slot).area;
  const list = choices(fit, area, placeOf(fit, day), coach.injury).filter(
    (id) => id !== (now.id ?? now.slot) && !used.includes(id as ExerciseId),
  );

  const choose = (to: string) => {
    app.setFit((f) => {
      const { [slot]: _, ...rest } = f.swaps;
      return { swaps: to === slot ? rest : { ...rest, [slot]: { to } } };
    });
    back();
  };
  const useOwn = () => {
    const url = link.trim();
    if (url && !/^https:\/\/\S+$/.test(url)) return setWrongLink(true);
    app.setFit((f) => ({ swaps: { ...f.swaps, [slot]: { name: name.trim(), ...(url ? { link: url } : {}) } } }));
    back();
  };

  return (
    <Sheet title={`Swap ${now.name}`} onBack={back}>
      <Text style={text.dim}>Same area, different exercise.</Text>
      <Card style={{ paddingVertical: 8 }}>
        {list.map((id, i) => {
          const m = moveOf(fit, slot, id);
          return (
            <ExerciseRow key={id} id={m.id} first={!i} name={m.name} detail={m.detail} onPress={() => choose(id)} />
          );
        })}
        {list.length ? null : (
          <Text style={[text.dim, { paddingVertical: 8 }]}>
            Every other exercise for this area is already in your session, or needs equipment you do not have.
          </Text>
        )}
      </Card>
      <Field
        label="Or type your own exercise"
        value={name}
        onChangeText={setName}
        maxLength={28}
        placeholder="For example, dips"
      />
      <Field
        label="Video link, if you have one you like"
        value={link}
        onChangeText={(t) => {
          setLink(t);
          setWrongLink(false);
        }}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        placeholder="https://"
      />
      {wrongLink ? <Note bad>A video link starts with https://</Note> : null}
      <Cta quiet label="Use my own" disabled={!name.trim()} onPress={useOwn} />
    </Sheet>
  );
}

export function SafetySheet() {
  const { back } = useFlow();
  return (
    <Sheet title="Train safely" onBack={back}>
      <Card>
        <Text style={text.title}>Before you train</Text>
        <Listed
          items={[
            'Five minutes of easy movement. March, circle your arms, do a few slow squats.',
            'Watch the guide once, and try the exercise without weight.',
            'Clear the floor around you, and check that your bar is fixed.',
          ]}
        />
      </Card>
      <Card>
        <Text style={text.title}>While you train</Text>
        <Listed
          items={[
            'End the set when your form breaks, not when you hit the number.',
            'Breathe out on the hard part. Never hold your breath.',
            'Muscles may burn. Joints should not hurt.',
          ]}
        />
      </Card>
      <Card style={slow}>
        <Text style={text.title}>Stop at once</Text>
        <Text style={[text.small, { marginTop: 8 }]}>
          Stop if you feel sharp pain, or feel dizzy or unwell. For chest pain, or trouble breathing that does not
          settle, call 112 or your local emergency number.
        </Text>
      </Card>
    </Sheet>
  );
}

/** A card that asks for care. */
export const slow = { backgroundColor: '#2B2618', borderWidth: 1, borderColor: 'rgba(255, 209, 102, 0.25)' } as const;

const s = StyleSheet.create({
  video: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    marginTop: 12,
    borderRadius: 12,
    backgroundColor: colors.raised,
  },
  play: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FF3D4F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { color: colors.text, fontFamily: display, fontSize: 16, lineHeight: 21 },
  source: { color: colors.textDim, fontSize: 14, lineHeight: 20, marginTop: 14, marginHorizontal: 2 },
  link: { color: colors.glow, textDecorationLine: 'underline' },
});

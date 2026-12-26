import React, { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { FitData } from '../fit/data';
import type { ExerciseId } from '../fit/exercises';
import { STILLS } from '../fit/stills';
import { doseText, Move, placeOf, runText, Session } from '../fit/week';
import { useFlow } from '../flow/context';
import { colors, display } from '../theme';
import { Icon, IconName } from './icons';

/** The still picture of an exercise, or an icon for whatever has none. */
export function Thumb({ id, icon = 'plus' }: { id?: ExerciseId; icon?: IconName }) {
  return (
    <View style={s.thumb}>
      {id ? <Image source={STILLS[id]} style={s.still} resizeMode="cover" /> : <Icon name={icon} color={colors.textDim} />}
    </View>
  );
}

/** One exercise in a list. */
export function ExerciseRow({
  id,
  icon,
  name,
  detail,
  onPress,
  right,
  first,
}: {
  id?: ExerciseId;
  icon?: IconName;
  name: string;
  detail: string;
  onPress?: () => void;
  right?: ReactNode; // beside the row, with its own tap
  first?: boolean;
}) {
  return (
    <View style={[s.row, !first && s.hair]}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        style={({ pressed }) => [s.main, pressed && { opacity: 0.7 }]}
      >
        <Thumb id={id} icon={icon} />
        <View style={{ flex: 1 }}>
          <Text style={s.name}>{name}</Text>
          <Text style={s.detail}>{detail}</Text>
        </View>
        {onPress && !right ? <Icon name="go" size={18} color={colors.textDim} /> : null}
      </Pressable>
      {right}
    </View>
  );
}

/** What a session holds: its exercises, or what to do in a run or while stretching. */
export function SessionList({
  session,
  fit,
  sets,
  right,
}: {
  session: Session;
  fit: FitData;
  sets: number;
  right?: (m: Move) => ReactNode;
}) {
  const { open } = useFlow();
  if (session.kind !== 'lift')
    return (
      <View style={s.main}>
        <Thumb icon={session.kind === 'run' ? 'run' : 'stretch'} />
        <Text style={s.plain}>
          {session.kind === 'run'
            ? runText(session)
            : `Slow stretches for ${listOf(session.parts.map((p) => p.name.toLowerCase()))}.`}
        </Text>
      </View>
    );
  const place = placeOf(fit, session.day);
  return (
    <View>
      {session.moves.map((m, i) => (
        <ExerciseRow
          key={m.slot}
          id={m.id}
          name={m.name}
          detail={doseText(m, fit, place, sets)}
          first={!i}
          onPress={() => open(m.id ? { kind: 'guide', id: m.id } : { kind: 'own', slot: m.slot, day: session.day })}
          right={right?.(m)}
        />
      ))}
    </View>
  );
}

const listOf = (names: string[]) =>
  names.length < 2 ? names.join() : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

const s = StyleSheet.create({
  thumb: {
    width: 64,
    height: 60,
    borderRadius: 10,
    backgroundColor: '#1A2D54',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  still: { width: 64, height: 60 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  hair: { borderTopWidth: 1, borderColor: colors.hair },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, minHeight: 72 },
  name: { color: colors.text, fontFamily: display, fontSize: 16, lineHeight: 20 },
  detail: { color: colors.textDim, fontSize: 14, lineHeight: 20 },
  plain: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 21 },
});

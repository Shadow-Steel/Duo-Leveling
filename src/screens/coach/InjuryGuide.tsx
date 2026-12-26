import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Area,
  CHEST_SIGN,
  exerciseOf,
  Injury,
  MAX_REST_DAYS,
  needsRest,
  Pain,
  SEE_SOMEONE_DAYS,
  swapFor,
  touches,
  WARNING_SIGNS,
} from '../../coach/injury';
import { GlowButton, SystemWindow } from '../../components/ui';
import { ABS_GOAL, PUSHUP_GOAL } from '../../config';
import { useFlow } from '../../flow/context';
import { FxView } from '../../fx/FxView';
import { daysBetween } from '../../season';
import { colors, display } from '../../theme';
import type { PageProps } from '../Coach';
import { coachStyles as cs, Item } from './shared';
import { CallButton } from './Today';

// Where to tap, on the 310 x 270 drawing: front on the left, back on the right.
const SPOTS: [Area, x: number, y: number, rx: number, ry: number][] = [
  ['Shoulder', 44, 64, 12, 12],
  ['Shoulder', 108, 64, 12, 12],
  ['Chest', 76, 84, 17, 12],
  ['Elbow', 34, 112, 9, 9],
  ['Elbow', 118, 112, 9, 9],
  ['Wrist', 27, 152, 9, 9],
  ['Wrist', 125, 152, 9, 9],
  ['Hip', 62, 150, 11, 11],
  ['Hip', 90, 150, 11, 11],
  ['Knee', 61, 206, 10, 12],
  ['Knee', 91, 206, 10, 12],
  ['Ankle', 62, 254, 9, 9],
  ['Ankle', 90, 254, 9, 9],
  ['Neck', 234, 45, 9, 9],
  ['Upper back', 234, 78, 24, 17],
  ['Lower back', 234, 122, 20, 14],
];
const W = 310;
const H = 270;
const TOUCH = 17; // half the size of the smallest touch area, on the drawing

const PAINS: { pain: Pain; label: string }[] = [
  { pain: 'mild', label: 'Mild' },
  { pain: 'moderate', label: 'Moderate' },
  { pain: 'strong', label: 'Strong' },
];

export function InjuryGuide({ app, speak }: PageProps) {
  const { covered } = useFlow();
  const { today } = app;
  const injury = app.coach.injury;
  const change = (patch: Partial<Injury>) => injury && app.setCoach({ injury: { ...injury, ...patch } });
  const pick = (area: Area) => {
    if (area !== injury?.area)
      app.setCoach({ injury: { area, pain: 'mild', warning: false, since: today, checks: [] } });
  };

  return (
    <>
      <SystemWindow title="Where does it hurt?">
        <View style={styles.body}>
          {covered ? null : (
            <FxView
              scene={{ type: 'body', spots: SPOTS.map(([a, ...at]) => [...at, a === injury?.area]) }}
              style={StyleSheet.absoluteFill}
            />
          )}
          {SPOTS.map(([area, x, y, rx, ry], i) => {
            const [w, h] = [Math.max(TOUCH, rx), Math.max(TOUCH, ry)];
            return (
              <Pressable
                key={i}
                onPress={() => pick(area)}
                accessibilityRole="button"
                accessibilityLabel={area}
                accessibilityState={{ selected: area === injury?.area }}
                style={{
                  position: 'absolute',
                  left: `${((x - w) / W) * 100}%`,
                  top: `${((y - h) / H) * 100}%`,
                  width: `${((2 * w) / W) * 100}%`,
                  height: `${((2 * h) / H) * 100}%`,
                }}
              />
            );
          })}
        </View>
        <View style={cs.row}>
          <Text style={[cs.dim, styles.side]}>Front</Text>
          <Text style={[styles.area, injury && { color: colors.gold }]}>{injury?.area ?? 'Tap a spot'}</Text>
          <Text style={[cs.dim, styles.side]}>Back</Text>
        </View>
      </SystemWindow>
      {injury ? <Guide app={app} injury={injury} change={change} speak={speak} /> : null}
      <Text style={styles.foot}>
        This guide is not a doctor. It follows the NHS advice on sprains and strains; the replacement exercises are the
        app's own choice. If more than one place hurts, rest and ask a professional. Your party sees only the word
        Recovery.
      </Text>
    </>
  );
}

function Guide({
  app,
  injury,
  change,
  speak,
}: Pick<PageProps, 'app' | 'speak'> & { injury: Injury; change: (p: Partial<Injury>) => void }) {
  const rest = needsRest(injury);
  const swap = swapFor(injury, app.profile!.abExercise);
  const days = daysBetween(injury.since, app.today);
  const signs = injury.area === 'Chest' ? [CHEST_SIGN, ...WARNING_SIGNS] : WARNING_SIGNS;
  const heal = () => {
    app.setCoach({ injury: null });
    speak('healed');
  };
  /** Never from bad pain straight back to everything: one level at a time. */
  const easier = () => {
    change({ warning: false, pain: 'moderate' });
    speak('better');
  };

  return (
    <>
      <SystemWindow title="How bad is it?">
        <View style={cs.row}>
          {PAINS.map(({ pain, label }) => (
            <GlowButton
              key={pain}
              label={label}
              small
              solid={injury.pain === pain}
              onPress={() => change({ pain })}
              style={{ flex: 1, paddingHorizontal: 0 }}
            />
          ))}
        </View>
        <Text style={[cs.text, { marginTop: 14, marginBottom: 6 }]}>Any of these?</Text>
        {signs.map((s) => (
          <Text key={s} style={cs.dim}>
            • {s}
          </Text>
        ))}
        <View style={[cs.row, { marginTop: 12 }]}>
          <GlowButton
            label="Yes"
            small
            color={colors.danger}
            solid={injury.warning}
            onPress={() => change({ warning: true })}
            style={{ flex: 1 }}
          />
          <GlowButton
            label="None of these"
            small
            solid={!injury.warning}
            onPress={() => change({ warning: false })}
            style={{ flex: 1 }}
          />
        </View>
      </SystemWindow>

      {rest || !swap ? (
        <SystemWindow title="Stop and get help" accent={colors.danger}>
          <Text style={cs.text}>
            {injury.warning
              ? `${injury.area === 'Chest' ? 'For chest tightness or trouble breathing, call an ambulance now: 112 from a mobile phone. ' : ''}For a crack, numbness, a strange shape or cold blue skin, go to an emergency room. For the other signs, see a doctor today.`
              : 'Strong pain means no training. See a doctor or physiotherapist.'}
          </Text>
          {injury.warning ? <CallButton /> : null}
          <Text style={[cs.dim, { marginTop: 10 }]}>
            Your streak is paused, not lost, for up to {MAX_REST_DAYS} days.
          </Text>
          <GlowButton
            label={injury.warning ? 'A professional says I can train' : 'It is less painful now'}
            small
            onPress={easier}
            style={{ marginTop: 12 }}
          />
        </SystemWindow>
      ) : (
        <SystemWindow title="Recovery quest" accent={colors.gold}>
          {swap.map((name, i) => (
            <Item
              key={name}
              title={name}
              detail={`${exerciseOf(name).how} ${touches(name, injury.area) ? 'Only light load on the sore spot.' : 'No load on the sore spot.'}`}
            >
              <Text style={cs.big}>{i ? ABS_GOAL : PUSHUP_GOAL}</Text>
            </Item>
          ))}
          <Text style={[cs.text, { marginTop: 8 }]}>
            Move slowly and stop if the pain rises.
            {days < 3
              ? ' In the first 2 to 3 days, rest the sore area and use ice wrapped in a towel for up to 20 minutes at a time.'
              : ''}
          </Text>
          {days >= SEE_SOMEONE_DAYS ? (
            <Text style={[cs.text, { marginTop: 8, color: colors.gold }]}>
              This has lasted {days} days. If it is not getting better, see a doctor or physiotherapist.
            </Text>
          ) : (
            <Text style={[cs.dim, { marginTop: 8 }]}>
              I ask about the pain every day on the Today page. If it is not better in 2 weeks, see a professional.
            </Text>
          )}
          <GlowButton label="It is healed" onPress={heal} style={{ marginTop: 12 }} />
        </SystemWindow>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  body: { width: '100%', maxWidth: 380, alignSelf: 'center', aspectRatio: W / H },
  side: { flex: 1, textAlign: 'center' },
  area: { flex: 1.4, color: colors.textDim, fontFamily: display, fontSize: 17, textAlign: 'center' },
  foot: { color: colors.textDim, fontSize: 13, lineHeight: 19, marginTop: 14, paddingHorizontal: 4 },
});

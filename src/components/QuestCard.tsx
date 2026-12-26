import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { needsRest, swapFor } from '../coach/injury';
import { ABS_GOAL, PUSHUP_GOAL } from '../config';
import { useFlow } from '../flow/context';
import { FxView } from '../fx/FxView';
import { addDays, dayKey, isCleared, totalsByDay } from '../logic';
import { colors, display, displayBold } from '../theme';
import { AppModel } from '../useApp';
import { GlowButton, Label, Stepper, SystemWindow } from './ui';

const CLEARED_XP = 50; // see xpFor in logic.ts

function Counter({
  label,
  value,
  setValue,
  chips,
}: {
  label: string;
  value: number;
  setValue: (n: number) => void;
  chips: number[];
}) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Label>{label}</Label>
      <View style={styles.counterRow}>
        <Stepper value={value} onChange={setValue} min={0} max={500} />
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {chips.map((c) => (
            <Pressable key={c} onPress={() => setValue(c)} style={[styles.quick, value === c && styles.quickActive]}>
              <Text style={[styles.quickText, value === c && { color: colors.bg }]}>{c}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

/** The daily quest: pushups as a trail of water, ab reps as a trail of flame. */
export function QuestCard({ app }: { app: AppModel }) {
  const { me, train, covered, celebrate, open: openPage } = useFlow();
  const { today } = app;
  const profile = app.profile!;
  const [open, setOpen] = useState(false);

  // Yesterday can be filled in late, as long as this player had already started by then.
  const yesterday = addDays(today, -1);
  const yTotal = useMemo(() => totalsByDay(app.logs, profile.id).get(yesterday), [app.logs, profile.id, yesterday]);
  const lateLogs = app.logs.filter((l) => l.day === yesterday && l.late);
  const canLogLate = dayKey(new Date(profile.createdAt)) <= yesterday && (!isCleared(yTotal) || lateLogs.length > 0);
  const [wantLate, setWantLate] = useState(false);
  const late = wantLate && canLogLate;
  useEffect(() => setWantLate(false), [today]);

  const target = (late ? yTotal : me.today) ?? { pushups: 0, abs: 0 };
  const undoable = late ? lateLogs : app.logs.filter((l) => l.day === today && !l.late);
  const lastSet = undoable[undoable.length - 1];
  const remainingP = Math.max(0, PUSHUP_GOAL - target.pushups);
  const remainingA = Math.max(0, ABS_GOAL - target.abs);
  const [push, setPush] = useState(remainingP || 10);
  const [abs, setAbs] = useState(remainingA || 15);

  // When the totals change, prefill what is left of the quest.
  useEffect(() => {
    setPush(remainingP || 10);
    setAbs(remainingA || 15);
  }, [remainingP, remainingA, late]);

  const cleared = isCleared(me.today);
  const resting = needsRest(app.coach.injury);
  const recovery = swapFor(app.coach.injury, profile.abExercise);
  const [upper, core] = recovery ?? ['Pushups', profile.abExercise];
  const count = (n: number, goal: number) => `${n} / ${goal}`;
  const todayP = Math.max(0, PUSHUP_GOAL - me.today.pushups);
  const todayA = Math.max(0, ABS_GOAL - me.today.abs);
  const start = cleared
    ? 'Train more'
    : !todayP
      ? `Do the last ${todayA} ${core === 'Other' ? 'ab reps' : core.toLowerCase()}`
      : !todayA
        ? `Do the last ${todayP} ${upper.toLowerCase()}`
        : 'Start quest';

  const save = () => {
    const r = app.logSet(push, abs, late);
    if (!r) return;
    if (r.clearedNow) {
      setWantLate(false);
      setOpen(false);
    } else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    celebrate(r);
  };

  return (
    <SystemWindow
      title={resting ? 'Rest day' : recovery ? 'Recovery quest' : 'Daily quest'}
      accent={resting || recovery ? colors.gold : colors.glow}
      right={
        resting ? null : (
          <Text style={[styles.reward, cleared && { color: colors.success }]}>
            {cleared ? 'Cleared' : `+${todayP * 2 + todayA + CLEARED_XP} XP`}
          </Text>
        )
      }
    >
      {covered ? (
        <View style={styles.trails} />
      ) : (
        <FxView
          scene={{ type: 'quest', push: me.today.pushups / PUSHUP_GOAL, abs: me.today.abs / ABS_GOAL }}
          style={styles.trails}
          label="Pushups shown as a trail of water, ab reps as a trail of flame"
        />
      )}
      <View style={styles.counts}>
        <View>
          <Text style={styles.count}>{count(me.today.pushups, PUSHUP_GOAL)}</Text>
          <Text style={[styles.countName, { color: colors.glow }]}>{upper}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.count}>{count(me.today.abs, ABS_GOAL)}</Text>
          <Text style={[styles.countName, { color: colors.fire }]}>{core}</Text>
        </View>
      </View>
      {resting || recovery ? (
        <Text style={styles.safe}>
          {resting
            ? 'No training on a bad injury. Your streak is paused, so you lose nothing.'
            : `Easier on your ${app.coach.injury!.area.toLowerCase()}, and it still counts. Move slowly and stop if the pain rises.`}
        </Text>
      ) : null}
      {resting ? (
        <GlowButton label="Open the injury guide" onPress={() => openPage({ kind: 'coach', page: 'Injury' })} style={{ marginTop: 14 }} />
      ) : (
        <GlowButton label={start} solid onPress={train} style={{ marginTop: 14 }} />
      )}
      <Pressable onPress={() => setOpen(!open)} style={styles.link} accessibilityRole="button">
        <Text style={styles.linkText}>{open ? 'Close quick log' : 'Quick log'}</Text>
      </Pressable>
      {!open && canLogLate && !isCleared(yTotal) ? (
        <Text style={styles.lateHint}>Forgot to check in yesterday? Use Quick log to add it.</Text>
      ) : null}
      {open ? (
        <View style={styles.quickLog}>
          {canLogLate ? (
            <View style={{ marginBottom: 14 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <GlowButton label="Today" small solid={!late} onPress={() => setWantLate(false)} style={{ flex: 1 }} />
                <GlowButton
                  label="Yesterday"
                  small
                  solid={late}
                  color={colors.gold}
                  onPress={() => setWantLate(true)}
                  style={{ flex: 1 }}
                />
              </View>
              {late ? (
                <Text style={styles.lateNote}>
                  Yesterday so far: {target.pushups}/{PUSHUP_GOAL} pushups, {target.abs}/{ABS_GOAL} ab reps. Your
                  party will see it was logged late.
                </Text>
              ) : null}
            </View>
          ) : null}
          <Counter label={`${late ? 'Pushups' : upper} this set`} value={push} setValue={setPush} chips={[10, 20, 30]} />
          <Counter label={`${late ? profile.abExercise : core} this set`} value={abs} setValue={setAbs} chips={[15, 30, 50]} />
          <GlowButton label={late ? 'Save for yesterday' : 'Save set'} onPress={save} disabled={push + abs === 0} />
        </View>
      ) : null}
      {lastSet && (open || !late) ? (
        <Pressable onPress={() => app.undoLast(late)} style={styles.undoBox} accessibilityRole="button">
          <Text style={styles.undo}>
            Undo last set ({lastSet.pushups} + {lastSet.abs})
          </Text>
        </Pressable>
      ) : null}
    </SystemWindow>
  );
}

const styles = StyleSheet.create({
  reward: { color: colors.gold, fontFamily: displayBold, fontSize: 17 },
  trails: { height: 252, marginHorizontal: -16, marginTop: -26, marginBottom: -4 },
  counts: { flexDirection: 'row', justifyContent: 'space-between' },
  count: { color: colors.text, fontFamily: displayBold, fontSize: 26 },
  countName: { fontSize: 14 },
  link: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 24, marginTop: 4 },
  linkText: { color: colors.glow, fontFamily: display, fontSize: 16 },
  lateHint: { color: colors.textDim, fontSize: 13, textAlign: 'center' },
  quickLog: { borderTopWidth: 1, borderColor: colors.hair, paddingTop: 16, marginTop: 4 },
  undoBox: { alignSelf: 'center', minHeight: 44, justifyContent: 'center' },
  lateNote: { color: colors.textDim, fontSize: 12, lineHeight: 17, marginTop: 8 },
  safe: { color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 12 },
  counterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  quick: { borderWidth: 1, borderColor: colors.panelEdge, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10 },
  quickActive: { backgroundColor: colors.glow, borderColor: colors.glow },
  quickText: { color: colors.glow, fontFamily: display, fontSize: 14 },
  undo: { color: colors.textDim, fontSize: 13, textDecorationLine: 'underline' },
});

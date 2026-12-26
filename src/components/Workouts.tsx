import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { DESC_MAX, EXTRA_XP_CAP, extraXpOn, NAME_MAX, recentWorkouts } from '../extras';
import { addDays } from '../logic';
import { colors, display } from '../theme';
import { guessStats } from '../coach/stats';
import { ExtraEntry, Stat, STATS, Unit } from '../types';
import { useFlow } from '../flow/context';
import { AppModel } from '../useApp';
import { GlowButton, Label, Pill, Stepper, SystemWindow } from './ui';

const UNITS: Unit[] = ['reps', 'sec', 'min'];
const AMOUNTS: Record<Unit, number[]> = { reps: [10, 20, 30], sec: [30, 60, 90], min: [10, 20, 30] };
const RECENT = 6;

function WorkoutForm({
  recent,
  onSave,
  onClose,
}: {
  recent: ExtraEntry[];
  onSave: (name: string, unit: Unit, amount: number, desc: string, trains?: Stat[]) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [unit, setUnit] = useState<Unit>('reps');
  const [amount, setAmount] = useState(AMOUNTS.reps[0]);

  // The name decides until the player picks for themselves.
  const [picked, setPicked] = useState<Stat[] | null>(null);
  const trains = picked ?? (name.trim() ? guessStats(name, unit) : []);
  const toggle = (s: Stat) => setPicked(trains.includes(s) ? trains.filter((x) => x !== s) : [...trains, s]);

  const refill = (e: ExtraEntry) => {
    setName(e.name);
    setDesc(e.desc ?? '');
    setUnit(e.unit);
    setAmount(e.amount);
    setPicked(e.trains ?? null);
  };

  return (
    <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.formScroll} keyboardShouldPersistTaps="handled">
        <SystemWindow title="Add workout" style={{ marginTop: 0 }}>
          <Label>Workout</Label>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Name your workout"
            placeholderTextColor={colors.textDim}
            maxLength={NAME_MAX}
            style={styles.input}
          />
          {recent.length > 0 ? (
            <View style={styles.recent}>
              {recent.map((e) => (
                <Pill key={e.id} label={e.name} active={e.name === name} onPress={() => refill(e)} />
              ))}
            </View>
          ) : null}

          <View style={styles.units}>
            {UNITS.map((u) => (
              <Pill
                key={u}
                label={u}
                active={u === unit}
                onPress={() => {
                  setUnit(u);
                  setAmount(AMOUNTS[u][0]);
                }}
              />
            ))}
          </View>
          <View style={styles.amountRow}>
            <Stepper value={amount} onChange={setAmount} min={1} max={500} />
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {AMOUNTS[unit].map((n) => (
                <Pill key={n} label={String(n)} active={n === amount} onPress={() => setAmount(n)} />
              ))}
            </View>
          </View>

          <Label>Trains (tap to change)</Label>
          <View style={[styles.recent, { marginTop: 8, marginBottom: 18 }]}>
            {STATS.filter((s) => s !== 'Discipline').map((s) => (
              <Pill key={s} label={s} active={trains.includes(s)} onPress={() => toggle(s)} />
            ))}
          </View>

          <Label>Description (optional)</Label>
          <TextInput
            value={desc}
            onChangeText={setDesc}
            placeholder="Variation, added weight, sets..."
            placeholderTextColor={colors.textDim}
            maxLength={DESC_MAX}
            multiline
            style={styles.desc}
          />

          <GlowButton
            label="Save workout"
            disabled={!name.trim()}
            onPress={() => onSave(name.trim(), unit, amount, desc.trim(), picked?.length ? picked : undefined)}
          />
          <GlowButton label="Cancel" small outline color={colors.textDim} onPress={onClose} style={{ marginTop: 10 }} />
        </SystemWindow>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** A day's workouts, with the button to add one. Only today and yesterday can change, like the quest. */
export function Workouts({ app, day, own }: { app: AppModel; day: string; own?: boolean /* leave out guided sessions */ }) {
  const [adding, setAdding] = useState(false);
  const { celebrate } = useFlow();
  const entries = app.extras.filter((e) => e.day === day && !(own && e.session));
  const xp = extraXpOn(app.extras, day);
  const canEdit = day >= addDays(app.today, -1);

  const save = (name: string, unit: Unit, amount: number, desc: string, trains?: Stat[]) => {
    setAdding(false);
    const r = app.addExtra(day, name, unit, amount, desc, trains);
    if (r && r.levelAfter > r.levelBefore) celebrate(r);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  };

  return (
    <SystemWindow title="Extra workouts">
      {entries.map((e) => (
        <View key={e.id} style={styles.entry}>
          <View style={{ flex: 1 }}>
            <Text style={styles.entryName}>{e.name}</Text>
            {e.desc || e.session ? <Text style={styles.entryDesc}>{e.desc ?? 'Guided session'}</Text> : null}
          </View>
          <Text style={styles.entryAmount}>
            {e.amount} {e.unit}
          </Text>
          {canEdit ? (
            <Pressable
              accessibilityLabel={`Remove ${e.name}`}
              hitSlop={10}
              onPress={() => app.removeExtra(e.id)}
              style={styles.remove}
            >
              <Text style={styles.removeText}>✕</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
      {entries.length > 0 ? (
        <Text style={styles.xp}>
          +{xp} XP{xp >= EXTRA_XP_CAP ? ' (daily maximum)' : ''}
        </Text>
      ) : (
        <Text style={styles.hint}>
          {canEdit ? `Did more? Earn up to ${EXTRA_XP_CAP} extra XP a day.` : 'No extra workouts on this day.'}
        </Text>
      )}
      {canEdit ? <GlowButton label="Add workout" onPress={() => setAdding(true)} style={{ marginTop: 12 }} /> : null}

      <Modal transparent visible={adding} animationType="fade" onRequestClose={() => setAdding(false)}>
        {adding ? (
          <WorkoutForm recent={recentWorkouts(app.extras, RECENT)} onSave={save} onClose={() => setAdding(false)} />
        ) : null}
      </Modal>
    </SystemWindow>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)' },
  formScroll: { flexGrow: 1, justifyContent: 'center', padding: 16 },
  input: {
    color: colors.text,
    fontSize: 18,
    borderBottomWidth: 1,
    borderColor: colors.panelEdge,
    paddingVertical: 8,
    marginTop: 4,
  },
  recent: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  units: { flexDirection: 'row', gap: 6, marginTop: 18 },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 18,
  },
  desc: {
    color: colors.text,
    fontSize: 16,
    lineHeight: 22,
    minHeight: 70,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: 'rgba(127,147,181,0.35)',
    borderRadius: 12,
    padding: 10,
    marginTop: 8,
    marginBottom: 16,
  },
  entry: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7 },
  entryName: { color: colors.text, fontSize: 16, fontWeight: '600' },
  entryDesc: { color: colors.textDim, fontSize: 13, lineHeight: 18, marginTop: 1 },
  entryAmount: { color: colors.glow, fontFamily: display, fontSize: 14, marginLeft: 10 },
  remove: { marginLeft: 14, padding: 4 },
  removeText: { color: colors.textDim, fontSize: 14 },
  xp: { color: colors.success, fontFamily: display, fontSize: 13, marginTop: 4 },
  hint: { color: colors.textDim, fontSize: 13, lineHeight: 18 },
});

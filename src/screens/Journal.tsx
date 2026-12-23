import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { GlowButton, Label, Stepper, SystemWindow } from '../components/ui';
import { EXTRA_KINDS, EXTRA_XP_CAP, extraXpOn, NAME_MAX, NOTE_MAX } from '../extras';
import { addDays, dayKey, parseDay } from '../logic';
import { colors, mono } from '../theme';
import { Unit } from '../types';
import { AppModel, LogResult } from '../useApp';
import { Chip } from './Onboarding';
import { ClearedOverlay } from './Quest';

const UNITS: Unit[] = ['reps', 'sec', 'min'];
const CUSTOM = 'Other';
const CUSTOM_START: Record<Unit, { start: number; step: number }> = {
  reps: { start: 10, step: 1 },
  sec: { start: 30, step: 5 },
  min: { start: 10, step: 5 },
};
const PAST_NOTES = 10;

const shortDate = (day: string) =>
  parseDay(day).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

function Workouts({ app, day }: { app: AppModel; day: string }) {
  const [kind, setKind] = useState(EXTRA_KINDS[0].name);
  const [customName, setCustomName] = useState('');
  const [customUnit, setCustomUnit] = useState<Unit>('reps');
  const [amount, setAmount] = useState(EXTRA_KINDS[0].start);
  const [result, setResult] = useState<LogResult | null>(null);

  const known = EXTRA_KINDS.find((k) => k.name === kind);
  const unit = known?.unit ?? customUnit;
  const step = known?.step ?? CUSTOM_START[customUnit].step;
  const name = known?.name ?? customName.trim();
  const entries = app.extras.filter((e) => e.day === day);
  const xp = extraXpOn(app.extras, day);
  // Same rule as the quest: only today and yesterday can be logged.
  const canAdd = day >= addDays(app.today, -1);

  const pick = (next: string) => {
    setKind(next);
    setAmount((EXTRA_KINDS.find((k) => k.name === next) ?? CUSTOM_START[customUnit]).start);
  };

  const add = () => {
    const r = app.addExtra(day, name, unit, amount);
    if (r && r.levelAfter > r.levelBefore) setResult(r);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (!known) setCustomName('');
  };

  return (
    <SystemWindow title="OTHER WORKOUTS">
      {entries.map((e) => (
        <View key={e.id} style={styles.entry}>
          <Text style={styles.entryName} numberOfLines={1}>
            {e.name}
          </Text>
          <Text style={styles.entryAmount}>
            {e.amount} {e.unit}
          </Text>
          {canAdd ? (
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
      ) : null}

      {canAdd ? (
        <>
          <View style={styles.chips}>
            {[...EXTRA_KINDS.map((k) => k.name), CUSTOM].map((n) => (
              <Chip key={n} label={n} active={kind === n} onPress={() => pick(n)} />
            ))}
          </View>
          {known ? null : (
            <>
              <TextInput
                value={customName}
                onChangeText={setCustomName}
                placeholder="Name of the workout"
                placeholderTextColor={colors.textDim}
                maxLength={NAME_MAX}
                style={styles.input}
              />
              <View style={styles.chips}>
                {UNITS.map((u) => (
                  <Chip
                    key={u}
                    label={u}
                    active={customUnit === u}
                    onPress={() => {
                      setCustomUnit(u);
                      setAmount(CUSTOM_START[u].start);
                    }}
                  />
                ))}
              </View>
            </>
          )}
          <View style={styles.amountRow}>
            <Stepper value={amount} onChange={setAmount} step={step} min={step} max={step * 200} />
            <Text style={styles.unit}>{unit}</Text>
          </View>
          <GlowButton label="ADD WORKOUT" onPress={add} disabled={!name} />
          <Text style={styles.hint}>
            Extras earn up to {EXTRA_XP_CAP} XP a day. Pushups and abs still clear the Daily Quest.
          </Text>
        </>
      ) : entries.length === 0 ? (
        <Text style={styles.hint}>No other workouts were logged on this day.</Text>
      ) : null}
      <ClearedOverlay result={result} onClose={() => setResult(null)} />
    </SystemWindow>
  );
}

function NoteEditor({ app, day }: { app: AppModel; day: string }) {
  const note = app.notes[day];
  const text = note?.text ?? '';
  const shared = note?.shared ?? false;
  return (
    <SystemWindow title="NOTES" accent={colors.gold}>
      <TextInput
        value={text}
        onChangeText={(t) => app.setNote(day, t, shared)}
        placeholder="How did it go? What felt strong, what to try next time..."
        placeholderTextColor={colors.textDim}
        multiline
        maxLength={NOTE_MAX}
        style={styles.note}
      />
      <Text style={styles.count}>
        {text ? 'Saved · ' : ''}
        {text.length}/{NOTE_MAX}
      </Text>
      {app.profile!.groupCode ? (
        <View style={styles.shareRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.shareLabel}>Let my rival read this note</Text>
            <Text style={styles.hintTight}>{shared ? 'Shared for 7 days.' : 'Only on this phone.'}</Text>
          </View>
          <Switch
            accessibilityLabel="Let my rival read this note"
            value={shared}
            disabled={!text}
            onValueChange={(v) => app.setNote(day, text, v)}
            trackColor={{ true: colors.gold, false: 'rgba(127,147,181,0.35)' }}
            thumbColor={colors.text}
            {...({ activeThumbColor: colors.text } as object)} // the web version's name for the "on" colour
          />
        </View>
      ) : null}
    </SystemWindow>
  );
}

export function Journal({ app }: { app: AppModel }) {
  const { today, notes } = app;
  const [day, setDay] = useState(today);
  useEffect(() => setDay(today), [today]);

  const started = dayKey(new Date(app.profile!.createdAt));
  const canBack = day > started;
  const canNext = day < today;
  const past = Object.keys(notes)
    .filter((d) => d !== day && notes[d].text.trim())
    .sort()
    .reverse()
    .slice(0, PAST_NOTES);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.dayRow}>
          <Pressable
            accessibilityLabel="Previous day"
            disabled={!canBack}
            onPress={() => setDay(addDays(day, -1))}
            style={[styles.nav, !canBack && styles.navOff]}
          >
            <Text style={styles.navText}>‹</Text>
          </Pressable>
          <View style={{ alignItems: 'center' }}>
            <Label>{day === today ? 'Today' : day === addDays(today, -1) ? 'Yesterday' : 'Journal'}</Label>
            <Text style={styles.day}>{shortDate(day)}</Text>
          </View>
          <Pressable
            accessibilityLabel="Next day"
            disabled={!canNext}
            onPress={() => setDay(addDays(day, 1))}
            style={[styles.nav, !canNext && styles.navOff]}
          >
            <Text style={styles.navText}>›</Text>
          </Pressable>
        </View>

        <Workouts app={app} day={day} />
        <NoteEditor app={app} day={day} />

        {past.length > 0 ? (
          <SystemWindow title="EARLIER NOTES">
            {past.map((d) => (
              <Pressable key={d} onPress={() => setDay(d)} style={styles.past}>
                <Text style={styles.pastDate}>{shortDate(d)}</Text>
                <Text style={styles.pastText} numberOfLines={2}>
                  {notes[d].text}
                </Text>
              </Pressable>
            ))}
          </SystemWindow>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  dayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  day: { color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 4 },
  nav: {
    width: 40,
    height: 40,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.panelEdge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navOff: { opacity: 0.25 },
  navText: { color: colors.glow, fontSize: 22, fontWeight: '700' },
  entry: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  entryName: { color: colors.text, fontSize: 16, fontWeight: '600', flex: 1 },
  entryAmount: { color: colors.glow, fontFamily: mono, fontSize: 14 },
  remove: { marginLeft: 14, padding: 4 },
  removeText: { color: colors.textDim, fontSize: 14 },
  xp: { color: colors.success, fontFamily: mono, fontSize: 13, marginTop: 4, marginBottom: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  input: {
    color: colors.text,
    fontSize: 17,
    borderBottomWidth: 1,
    borderColor: colors.panelEdge,
    paddingVertical: 8,
    marginTop: 12,
    marginBottom: 6,
  },
  amountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 16, gap: 10 },
  unit: { color: colors.textDim, fontFamily: mono, fontSize: 15, width: 40 },
  hint: { color: colors.textDim, fontSize: 12, lineHeight: 17, marginTop: 10 },
  hintTight: { color: colors.textDim, fontSize: 12, marginTop: 2 },
  note: {
    color: colors.text,
    fontSize: 16,
    lineHeight: 22,
    minHeight: 96,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: 'rgba(127,147,181,0.35)',
    borderRadius: 4,
    padding: 10,
  },
  count: { color: colors.textDim, fontFamily: mono, fontSize: 11, textAlign: 'right', marginTop: 6 },
  shareRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 12 },
  shareLabel: { color: colors.text, fontSize: 14, fontWeight: '600' },
  past: { paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(127,147,181,0.35)' },
  pastDate: { color: colors.glow, fontFamily: mono, fontSize: 12 },
  pastText: { color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 2 },
});

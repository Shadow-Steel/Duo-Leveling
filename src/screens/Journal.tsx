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
import { Label, SystemWindow } from '../components/ui';
import { Workouts } from '../components/Workouts';
import { NOTE_MAX } from '../extras';
import { addDays, dayKey, parseDay } from '../logic';
import { colors, display } from '../theme';
import { AppModel } from '../useApp';

const PAST_NOTES = 10;

const shortDate = (day: string) =>
  parseDay(day).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

function NoteEditor({ app, day }: { app: AppModel; day: string }) {
  const note = app.notes[day];
  const text = note?.text ?? '';
  const shared = note?.shared ?? false;
  return (
    <SystemWindow title="Notes for the day" accent={colors.gold}>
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
            <Text style={styles.shareLabel}>Let my party read this note</Text>
            <Text style={styles.hintTight}>{shared ? 'Shared for 7 days.' : 'Only on this phone.'}</Text>
          </View>
          <Switch
            accessibilityLabel="Let my party read this note"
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
          <SystemWindow title="Earlier notes">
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
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.panelEdge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navOff: { opacity: 0.25 },
  navText: { color: colors.glow, fontSize: 22, fontWeight: '700' },
  hintTight: { color: colors.textDim, fontSize: 12, marginTop: 2 },
  note: {
    color: colors.text,
    fontSize: 16,
    lineHeight: 22,
    minHeight: 96,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: 'rgba(127,147,181,0.35)',
    borderRadius: 12,
    padding: 10,
  },
  count: { color: colors.textDim, fontFamily: display, fontSize: 11, textAlign: 'right', marginTop: 6 },
  shareRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 12 },
  shareLabel: { color: colors.text, fontSize: 14, fontWeight: '600' },
  past: { paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(127,147,181,0.35)' },
  pastDate: { color: colors.glow, fontFamily: display, fontSize: 12 },
  pastText: { color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 2 },
});

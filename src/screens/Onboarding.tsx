import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { GlowButton, Label, pad2, Stepper, SystemWindow } from '../components/ui';
import { MAX_MEMBERS } from '../config';
import { CODE_LENGTH, normalizeCode } from '../ids';
import { colors, display } from '../theme';
import { AB_EXERCISES, AbExercise } from '../types';
import { AppModel, JoinMode } from '../useApp';

export function Chip({
  label,
  active,
  onPress,
  color = colors.glow,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  color?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          borderColor: active ? color : 'rgba(127,147,181,0.35)',
          backgroundColor: active ? 'rgba(79,195,255,0.14)' : 'transparent',
        },
      ]}
    >
      <Text style={[styles.chipText, { color: active ? color : colors.textDim }]}>{label}</Text>
    </Pressable>
  );
}

export function GroupPicker({
  mode,
  setMode,
  code,
  setCode,
  allowSolo = true,
}: {
  mode: JoinMode;
  setMode: (m: JoinMode) => void;
  code: string;
  setCode: (c: string) => void;
  allowSolo?: boolean;
}) {
  return (
    <View>
      <View style={styles.row}>
        <Chip label="Create party" active={mode === 'create'} onPress={() => setMode('create')} />
        <Chip label="Join with code" active={mode === 'join'} onPress={() => setMode('join')} />
        {allowSolo ? <Chip label="Solo" active={mode === 'solo'} onPress={() => setMode('solo')} /> : null}
      </View>
      {mode === 'create' ? <Text style={styles.note}>You'll get a party code to send to your friends. A party has room for {MAX_MEMBERS}.</Text> : null}
      {mode === 'join' ? (
        <TextInput
          value={code}
          onChangeText={(t) => setCode(t.toUpperCase())}
          placeholder="XXXXX-XXXXX"
          placeholderTextColor={colors.textDim}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={CODE_LENGTH + 4}
          style={[styles.input, styles.codeInput]}
        />
      ) : null}
    </View>
  );
}

export function Onboarding({ app }: { app: AppModel }) {
  const [name, setName] = useState('');
  const [ab, setAb] = useState<AbExercise>('Sit-ups');
  const [hour, setHour] = useState(18);
  const [minute, setMinute] = useState(0);
  const [mode, setMode] = useState<JoinMode>('create');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canGo = name.trim().length > 0 && (mode !== 'join' || normalizeCode(code) !== null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const err = await app.onboard(
      { name: name.trim(), abExercise: ab, reminderHour: hour, reminderMinute: minute },
      mode,
      code,
    );
    setBusy(false);
    if (err) setError(err);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.system}>[ DUO LEVELING · SYSTEM ]</Text>
        <Text style={styles.headline}>You have been selected.</Text>
        <Text style={styles.sub}>
          Every day a Daily Quest appears: 20 pushups and 30 ab reps. Clear it to level up. Miss it and your streak
          resets.
        </Text>

        <SystemWindow title="Player">
          <Label>Your name</Label>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Name your party will see"
            placeholderTextColor={colors.textDim}
            maxLength={20}
            style={styles.input}
          />
          <Label style={{ marginTop: 16 }}>Ab exercise</Label>
          <View style={[styles.row, { flexWrap: 'wrap' }]}>
            {AB_EXERCISES.map((x) => (
              <Chip key={x} label={x} active={ab === x} onPress={() => setAb(x)} />
            ))}
          </View>
        </SystemWindow>

        <SystemWindow title="Daily reminder">
          <Label>Remind me every day at</Label>
          <View style={[styles.row, { justifyContent: 'center', marginTop: 10 }]}>
            <Stepper value={hour} onChange={setHour} min={0} max={23} format={pad2} />
            <Text style={styles.colon}>:</Text>
            <Stepper value={minute} onChange={setMinute} step={5} min={0} max={55} format={pad2} />
          </View>
        </SystemWindow>

        <SystemWindow title="Party">
          <GroupPicker mode={mode} setMode={setMode} code={code} setCode={setCode} />
        </SystemWindow>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {busy ? (
          <ActivityIndicator color={colors.glow} style={{ marginVertical: 16 }} />
        ) : (
          <GlowButton label="Accept the quest" solid onPress={submit} disabled={!canGo} style={{ marginTop: 8 }} />
        )}
        <Text style={[styles.note, { textAlign: 'center', marginTop: 12 }]}>
          No account needed. Progress is saved on this phone and shared with your party.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingTop: 40, paddingBottom: 60 },
  system: { color: colors.glow, fontFamily: display, letterSpacing: 4, fontSize: 13, marginBottom: 8 },
  headline: { color: colors.text, fontSize: 30, fontWeight: '800', marginBottom: 8 },
  sub: { color: colors.textDim, fontSize: 15, lineHeight: 22, marginBottom: 24 },
  input: {
    color: colors.text,
    fontSize: 18,
    borderBottomWidth: 1,
    borderColor: colors.panelEdge,
    paddingVertical: 8,
    marginTop: 6,
  },
  codeInput: { fontFamily: display, letterSpacing: 3, fontSize: 22, textAlign: 'center', marginTop: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  chip: { borderWidth: 1, borderRadius: 18, paddingVertical: 7, paddingHorizontal: 10 },
  chipText: { fontSize: 13, fontWeight: '600' },
  colon: { color: colors.glow, fontSize: 24 },
  note: { color: colors.textDim, fontSize: 13, lineHeight: 19, marginTop: 10 },
  error: { color: colors.danger, marginBottom: 12, textAlign: 'center' },
});

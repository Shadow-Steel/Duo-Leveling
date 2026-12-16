import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Alert, Linking, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { GlowButton, Label, pad2, Stepper, SystemWindow } from '../components/ui';
import { normalizeCode, prettyCode } from '../ids';
import { ntfyAppLink, ntfyWebLink } from '../relay';
import { colors, mono } from '../theme';
import { AB_EXERCISES } from '../types';
import { AppModel, JoinMode } from '../useApp';
import { Chip, GroupPicker } from './Onboarding';

export function Settings({ app }: { app: AppModel }) {
  const p = app.profile!;
  const [name, setName] = useState(p.name);
  const [hour, setHour] = useState(p.reminderHour);
  const [minute, setMinute] = useState(p.reminderMinute);
  const [saved, setSaved] = useState<string | null>(null);
  const [mode, setMode] = useState<JoinMode>('join');
  const [code, setCode] = useState('');
  const [groupMsg, setGroupMsg] = useState<string | null>(null);

  const timeChanged = hour !== p.reminderHour || minute !== p.reminderMinute;

  const share = () =>
    Share.share({
      message: `Join my Daily Quest party in Duo Leveling. Open the app, choose "Join with code" and enter: ${prettyCode(p.groupCode!)}`,
    });

  const switchGroup = async () => {
    setGroupMsg(null);
    const err = await app.changeGroup(mode, code);
    setGroupMsg(err ?? 'Party updated.');
    setCode('');
  };

  const confirmReset = () =>
    Alert.alert('Erase everything?', 'This deletes your progress on this phone and starts over. It cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Erase', style: 'destructive', onPress: app.resetEverything },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <SystemWindow title="DAILY REMINDER">
        <View style={styles.timeRow}>
          <Stepper value={hour} onChange={setHour} min={0} max={23} format={pad2} />
          <Text style={styles.colon}>:</Text>
          <Stepper value={minute} onChange={setMinute} step={5} min={0} max={55} format={pad2} />
        </View>
        <GlowButton
          label={timeChanged ? 'SAVE TIME' : 'SAVED'}
          small
          disabled={!timeChanged}
          onPress={async () => {
            await app.updateProfile({ reminderHour: hour, reminderMinute: minute });
            setSaved(`Reminder set for ${pad2(hour)}:${pad2(minute)} every day.`);
          }}
        />
        {saved ? <Text style={styles.note}>{saved}</Text> : null}
      </SystemWindow>

      <SystemWindow title="PLAYER">
        <Label>Name</Label>
        <TextInput
          value={name}
          onChangeText={setName}
          onEndEditing={() => name.trim() && name.trim() !== p.name && app.updateProfile({ name: name.trim() })}
          maxLength={20}
          style={styles.input}
        />
        <Label style={{ marginTop: 16 }}>Ab exercise</Label>
        <View style={styles.chips}>
          {AB_EXERCISES.map((x) => (
            <Chip key={x} label={x} active={p.abExercise === x} onPress={() => app.updateProfile({ abExercise: x })} />
          ))}
        </View>
      </SystemWindow>

      <SystemWindow title="PARTY" accent={colors.rival}>
        {p.groupCode ? (
          <>
            <Label>Your party code</Label>
            <Text style={styles.code}>{prettyCode(p.groupCode)}</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <GlowButton label="SHARE" small color={colors.rival} onPress={share} style={{ flex: 1 }} />
              <GlowButton
                label="COPY"
                small
                outline
                color={colors.rival}
                onPress={() => Clipboard.setStringAsync(p.groupCode!)}
                style={{ flex: 1 }}
              />
            </View>
            <Text style={styles.note}>Members: {[p.name, ...app.group.players.map((x) => x.name)].join(', ')}</Text>
          </>
        ) : (
          <Text style={styles.note}>You're training solo.</Text>
        )}
        <View style={{ marginTop: 16 }}>
          <Label>{p.groupCode ? 'Switch party' : 'Join a party'}</Label>
          <GroupPicker mode={mode} setMode={setMode} code={code} setCode={setCode} />
          <GlowButton
            label="CONFIRM"
            small
            outline
            color={colors.rival}
            onPress={switchGroup}
            disabled={mode === 'join' && !normalizeCode(code)}
            style={{ marginTop: 12 }}
          />
          {groupMsg ? <Text style={styles.note}>{groupMsg}</Text> : null}
        </View>
      </SystemWindow>

      {app.myTopic ? (
        <SystemWindow title="ALERTS" accent={colors.gold}>
          <Text style={styles.noteTop}>
            Alerts arrive through the free ntfy app. Subscribe to this topic in ntfy (the buttons do it for you):
          </Text>
          <Text style={styles.topic}>{app.myTopic}</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <GlowButton
              label="NTFY APP"
              small
              color={colors.gold}
              onPress={() => Linking.openURL(ntfyAppLink(app.myTopic!))}
              style={{ flex: 1 }}
            />
            <GlowButton
              label="NTFY WEB"
              small
              outline
              color={colors.gold}
              onPress={() => Linking.openURL(ntfyWebLink(app.myTopic!))}
              style={{ flex: 1 }}
            />
          </View>
          <GlowButton
            label="COPY TOPIC"
            small
            outline
            color={colors.gold}
            onPress={() => Clipboard.setStringAsync(app.myTopic!)}
            style={{ marginTop: 10 }}
          />
        </SystemWindow>
      ) : null}

      <GlowButton label="ERASE ALL DATA" small outline color={colors.danger} onPress={confirmReset} />
      <Text style={[styles.note, { textAlign: 'center', marginTop: 16 }]}>
        Duo Leveling · no account. Your history lives on this phone; your party sees your stats.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  colon: { color: colors.glow, fontSize: 24, marginHorizontal: 8 },
  input: { color: colors.text, fontSize: 18, borderBottomWidth: 1, borderColor: colors.panelEdge, paddingVertical: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  code: { color: colors.rival, fontFamily: mono, fontSize: 26, letterSpacing: 4, marginVertical: 10 },
  topic: { color: colors.text, fontFamily: mono, fontSize: 13, marginVertical: 10 },
  noteTop: { color: colors.textDim, fontSize: 13, lineHeight: 19 },
  note: { color: colors.textDim, fontSize: 13, lineHeight: 19, marginTop: 10 },
});

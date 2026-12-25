import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Linking, Platform, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { GlowButton, Label, pad2, Stepper, SystemWindow } from '../components/ui';
import { PushCard } from '../components/PushCard';
import { MAX_MEMBERS } from '../config';
import { confirmDestructive } from '../confirm';
import { normalizeCode, prettyCode } from '../ids';
import { ntfyAppLink } from '../relay';
import { colors, display } from '../theme';
import type { AppUpdate } from '../updates';
import { AppModel, JoinMode } from '../useApp';
import { GroupPicker } from './Onboarding';

const UPDATE_TEXT = {
  current: 'You have the newest version. New ones arrive by themselves.',
  checking: 'Checking for a new version...',
  ready: 'A new version is ready.',
  install: 'This one changes the Android part of the app, so it needs one install. Your progress stays.',
  offline: "Couldn't check for a new version. Try again when you're online.",
};

function UpdateCard({ update }: { update: AppUpdate }) {
  const { supported, state, check, apply } = update;
  if (!supported) return null;
  const waiting = state === 'ready' || state === 'install';
  return (
    <SystemWindow title="Updates" accent={waiting ? colors.success : colors.glow}>
      <Text style={styles.noteTop}>{UPDATE_TEXT[state]}</Text>
      <GlowButton
        label={state === 'ready' ? 'Restart to update' : state === 'install' ? 'Download' : 'Check now'}
        small
        outline={!waiting}
        color={waiting ? colors.success : colors.glow}
        disabled={state === 'checking'}
        onPress={waiting ? apply : check}
        style={{ marginTop: 12 }}
      />
    </SystemWindow>
  );
}

export function Settings({ app, update }: { app: AppModel; update: AppUpdate }) {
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
    if (err) return;
    setCode('');
  };

  const confirmReset = () =>
    confirmDestructive(
      'Erase everything?',
      'This deletes your progress on this phone and starts over. It cannot be undone.',
      'Erase',
      app.resetEverything,
    );

  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <SystemWindow title="Daily reminder">
        <View style={styles.timeRow}>
          <Stepper value={hour} onChange={setHour} min={0} max={23} format={pad2} />
          <Text style={styles.colon}>:</Text>
          <Stepper value={minute} onChange={setMinute} step={5} min={0} max={55} format={pad2} />
        </View>
        <GlowButton
          label={timeChanged ? 'Save time' : 'Saved'}
          small
          disabled={!timeChanged}
          onPress={async () => {
            await app.updateProfile({ reminderHour: hour, reminderMinute: minute });
            setSaved(`Reminder set for ${pad2(hour)}:${pad2(minute)} every day.`);
          }}
        />
        {saved ? <Text style={styles.note}>{saved}</Text> : null}
      </SystemWindow>

      <SystemWindow title="Player">
        <Label>Name</Label>
        <TextInput
          value={name}
          onChangeText={setName}
          onEndEditing={() => name.trim() && name.trim() !== p.name && app.updateProfile({ name: name.trim() })}
          maxLength={20}
          style={styles.input}
        />
      </SystemWindow>

      <SystemWindow title="Party" accent={colors.rival}>
        {p.groupCode ? (
          <>
            <Label>Your party code</Label>
            <Text style={styles.code}>{prettyCode(p.groupCode)}</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <GlowButton label="Share" small color={colors.rival} onPress={share} style={{ flex: 1 }} />
              <GlowButton
                label="Copy"
                small
                outline
                color={colors.rival}
                onPress={() => Clipboard.setStringAsync(p.groupCode!)}
                style={{ flex: 1 }}
              />
            </View>
            <Text style={styles.note}>
              {app.group.players.length + 1} of {MAX_MEMBERS} members:{' '}
              {[p.name, ...app.group.players.map((x) => x.name)].join(', ')}
            </Text>
          </>
        ) : (
          <Text style={styles.note}>You're training solo.</Text>
        )}
        <View style={{ marginTop: 16 }}>
          <Label>{p.groupCode ? 'Switch party' : 'Join a party'}</Label>
          <GroupPicker mode={mode} setMode={setMode} code={code} setCode={setCode} />
          <GlowButton
            label="Confirm"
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

      {Platform.OS === 'web' ? (
        <PushCard app={app} always />
      ) : app.myTopic ? (
        <SystemWindow title="Alerts" accent={colors.gold}>
          <Text style={styles.noteTop}>
            Party alerts arrive through the free ntfy app. Subscribe to this topic in ntfy (the button does it for you):
          </Text>
          <Text style={styles.topic}>{app.myTopic}</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <GlowButton
              label="Open ntfy"
              small
              color={colors.gold}
              onPress={() => Linking.openURL(ntfyAppLink(app.myTopic!))}
              style={{ flex: 1 }}
            />
            <GlowButton
              label="Copy topic"
              small
              outline
              color={colors.gold}
              onPress={() => Clipboard.setStringAsync(app.myTopic!)}
              style={{ flex: 1 }}
            />
          </View>
        </SystemWindow>
      ) : null}

      <UpdateCard update={update} />

      <GlowButton label="Erase all data" small outline color={colors.danger} onPress={confirmReset} />
      <Text style={[styles.note, { textAlign: 'center', marginTop: 16 }]}>
        Duo Leveling · no account. Your history, weight, goals and injuries live on this phone. Your party sees your reps and player stats.
        {process.env.EXPO_PUBLIC_BUILD ? ` Build ${process.env.EXPO_PUBLIC_BUILD}.` : ''}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  colon: { color: colors.glow, fontSize: 24, marginHorizontal: 8 },
  input: { color: colors.text, fontSize: 18, borderBottomWidth: 1, borderColor: colors.panelEdge, paddingVertical: 8 },
  code: { color: colors.rival, fontFamily: display, fontSize: 26, letterSpacing: 4, marginVertical: 10 },
  topic: { color: colors.text, fontFamily: display, fontSize: 13, marginVertical: 10 },
  noteTop: { color: colors.textDim, fontSize: 13, lineHeight: 19 },
  note: { color: colors.textDim, fontSize: 13, lineHeight: 19, marginTop: 10 },
});

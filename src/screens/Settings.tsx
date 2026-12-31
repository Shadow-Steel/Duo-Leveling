import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Platform, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinkCard, Sheet } from '../components/kit';
import { GlowButton, Label, pad2, Stepper, SystemWindow } from '../components/ui';
import { PushCard } from '../components/PushCard';
import { MAX_MEMBERS } from '../config';
import { confirmDestructive } from '../confirm';
import { useFlow } from '../flow/context';
import { normalizeCode, prettyCode } from '../ids';
import { parseDay } from '../logic';
import { colors, display } from '../theme';
import type { AppUpdate } from '../updates';
import { AppModel, JoinMode } from '../useApp';
import { BRANDS } from '../watch/data';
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
  const { back, open } = useFlow();
  const { brand } = app.watch.data;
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

  const longDate = (day: string) =>
    parseDay(day).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

  const confirmStatReset = () =>
    confirmDestructive(
      'Reset your stats?',
      `Your level, rank, XP, streak, totals, player stats and trophies start over from today, ${longDate(app.today)}. Anything you log today counts. This cannot be undone.\n\nYour notes and workouts stay in the Journal and Calendar.`,
      'Reset',
      app.resetStats,
    );

  const confirmReset = () =>
    confirmDestructive(
      'Erase everything?',
      'This deletes your progress on this phone and starts over. It cannot be undone.',
      'Erase',
      app.resetEverything,
    );

  return (
    <Sheet title="Settings" onBack={back}>
      <LinkCard
        icon="watch"
        title="Watch"
        detail={brand ? `${BRANDS[brand].name}, connected` : 'Not connected'}
        onPress={() => open({ kind: 'watch' })}
      />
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

      <PushCard app={app} always />

      <UpdateCard update={update} />

      <SystemWindow title="Fresh start" accent={colors.gold}>
        <Text style={styles.noteTop}>
          Start your level, streak, totals and trophies again from zero. Your notes, workouts and goals stay
          {p.groupCode ? ", and so does your party's streak" : ''}.
        </Text>
        <GlowButton
          label="Reset my stats"
          small
          outline
          color={colors.gold}
          onPress={confirmStatReset}
          style={{ marginTop: 12 }}
        />
        {p.statsFrom ? <Text style={styles.note}>Your stats count from {longDate(p.statsFrom)}.</Text> : null}
      </SystemWindow>

      <GlowButton label="Erase all data" small outline color={colors.danger} onPress={confirmReset} style={{ marginTop: 16 }} />
      <Text style={[styles.note, { textAlign: 'center', marginTop: 16 }]}>
        Duo Leveling · no account. Your history, goals, equipment, habits, weight, injuries and what your watch tells
        live on this phone. Your party sees your reps, player stats, that you trained and your raid damage.
        {Platform.OS === 'android' ? " If you use Google's phone backup, a copy sits in your own Google account." : ''}
        {process.env.EXPO_PUBLIC_BUILD ? ` Build ${process.env.EXPO_PUBLIC_BUILD}.` : ''}
      </Text>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  colon: { color: colors.glow, fontSize: 24, marginHorizontal: 8 },
  input: { color: colors.text, fontSize: 18, borderBottomWidth: 1, borderColor: colors.panelEdge, paddingVertical: 8 },
  code: { color: colors.rival, fontFamily: display, fontSize: 26, letterSpacing: 4, marginVertical: 10 },
  noteTop: { color: colors.textDim, fontSize: 13, lineHeight: 19 },
  note: { color: colors.textDim, fontSize: 13, lineHeight: 19, marginTop: 10 },
});

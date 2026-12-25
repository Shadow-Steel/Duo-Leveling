import React, { useEffect, useState } from 'react';
import { Linking, Platform, StyleSheet, Text } from 'react-native';
import { alertsLink, enablePush, PushState, pushState } from '../push';
import { testAlert } from '../relay';
import { colors } from '../theme';
import { AppModel } from '../useApp';
import { GlowButton, SystemWindow } from './ui';

export const WHAT = 'Hear it when someone in your party clears the quest.';

/** Sends one real alert through the relay, so nobody has to wait for a friend to find out if it works. */
export function TestAlert({ code, id }: { code: string; id: string }) {
  const [result, setResult] = useState<string | null>(null);
  const test = async () => {
    setResult('Sending...');
    const ok = await testAlert(code, id).catch(() => false);
    setResult(ok ? 'Sent. It should arrive within a minute.' : "That didn't reach your phone. Try again when you're online.");
  };
  return (
    <>
      <GlowButton label="Send a test alert" small outline color={colors.gold} onPress={test} style={{ marginTop: 12 }} />
      {result ? <Text style={[styles.text, { marginTop: 8 }]}>{result}</Text> : null}
    </>
  );
}

/** Turns on alerts (and the web version's reminder). Hidden once they work, unless `always` is set. */
export function PushCard({ app, always }: { app: AppModel; always?: boolean }) {
  return Platform.OS === 'web' ? <WebCard app={app} always={always} /> : <AppCard app={app} always={always} />;
}

/** The Android app: the browser receives its alerts, and asks for permission on a page of its own. */
function AppCard({ app, always }: { app: AppModel; always?: boolean }) {
  const { id, groupCode } = app.profile!;
  const on = app.group.alerts;
  if (!groupCode || on === undefined || (on && !always)) return null;
  return (
    <SystemWindow title="Alerts" accent={colors.gold}>
      <Text style={styles.text}>
        {on ? 'On. Party alerts arrive through your browser.' : `${WHAT} Your browser opens and asks if it may notify you.`}
      </Text>
      {on ? (
        <TestAlert code={groupCode} id={id} />
      ) : (
        <GlowButton
          label="Turn on alerts"
          color={colors.gold}
          onPress={() => Linking.openURL(alertsLink(groupCode, id))}
          style={{ marginTop: 12 }}
        />
      )}
    </SystemWindow>
  );
}

function WebCard({ app, always }: { app: AppModel; always?: boolean }) {
  const [state, setState] = useState<PushState | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    pushState().then(setState);
  }, []);
  if (!state || (!always && (state === 'on' || state === 'none'))) return null;
  const { id, groupCode } = app.profile!;

  const turnOn = async () => {
    setError(null);
    try {
      setState(await enablePush());
      await app.sync();
    } catch (e: any) {
      setError(`That didn't work: ${e?.message ?? e}. Try again when you're online.`);
    }
  };
  return (
    <SystemWindow title="Alerts" accent={colors.gold}>
      <Text style={styles.text}>
        {state === 'on'
          ? 'On. Your daily reminder and party alerts arrive on this phone.'
          : state === 'off'
            ? 'Get your daily reminder and hear when someone in your party clears the quest.'
            : state === 'blocked'
              ? "Notifications are blocked for Duo Leveling. Allow them in your phone's Settings, under Notifications."
              : 'This browser has no notifications. On an iPhone, open Duo Leveling from its Home Screen icon.'}
      </Text>
      {state === 'off' ? (
        <GlowButton label="Turn on alerts" color={colors.gold} onPress={turnOn} style={{ marginTop: 12 }} />
      ) : null}
      {state === 'on' && groupCode ? <TestAlert code={groupCode} id={id} /> : null}
      {error ? <Text style={[styles.text, { color: colors.danger, marginTop: 8 }]}>{error}</Text> : null}
    </SystemWindow>
  );
}

const styles = StyleSheet.create({ text: { color: colors.text, fontSize: 15, lineHeight: 21 } });

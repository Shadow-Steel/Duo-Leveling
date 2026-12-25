import React, { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { enablePush, PushState, pushState } from '../push';
import { colors } from '../theme';
import { AppModel } from '../useApp';
import { GlowButton, SystemWindow } from './ui';

/** Web version: turns on alerts and the daily reminder. Hidden once they work, unless `always` is set. */
export function PushCard({ app, always }: { app: AppModel; always?: boolean }) {
  const [state, setState] = useState<PushState | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    pushState().then(setState);
  }, []);
  if (!state || (!always && (state === 'on' || state === 'none'))) return null;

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
      {error ? <Text style={[styles.text, { color: colors.danger, marginTop: 8 }]}>{error}</Text> : null}
    </SystemWindow>
  );
}

const styles = StyleSheet.create({ text: { color: colors.text, fontSize: 15, lineHeight: 21 } });

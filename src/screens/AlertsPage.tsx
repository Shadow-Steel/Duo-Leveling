import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { TestAlert, WHAT } from '../components/PushCard';
import { GlowButton, SystemWindow } from '../components/ui';
import { enablePush, pushSubscription } from '../push';
import { syncParty } from '../relay';
import { colors } from '../theme';

/** The one page Android players see in their browser: it receives the alerts the app can't receive itself. */
export function AlertsPage({ code, id }: { code: string; id: string }) {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const turnOn = async () => {
    setError(null);
    setBusy(true);
    try {
      const state = await enablePush();
      const sub = await pushSubscription();
      if (state === 'none') setError('This browser has no notifications. Open this page in Chrome instead.');
      else if (state !== 'on' || !sub) setError("Notifications are blocked. Allow them in this page's site settings, then try again.");
      else {
        await syncParty(code, { id, rev: 0, push: { sub, tz: Intl.DateTimeFormat().resolvedOptions().timeZone } });
        setOn(true);
      }
    } catch (e: any) {
      setError(`That didn't work: ${e?.message ?? e}. Try again when you're online.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <SystemWindow title="Party alerts" accent={colors.gold}>
        <Text style={styles.text}>{on ? 'Alerts are on. You can go back to Duo Leveling.' : WHAT}</Text>
        {on ? (
          <TestAlert code={code} id={id} />
        ) : (
          <GlowButton
            label={busy ? 'Turning on...' : 'Turn on alerts'}
            color={colors.gold}
            disabled={busy}
            onPress={turnOn}
            style={{ marginTop: 12 }}
          />
        )}
        {error ? <Text style={[styles.text, { color: colors.danger, marginTop: 8 }]}>{error}</Text> : null}
      </SystemWindow>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, flexGrow: 1, justifyContent: 'center' },
  text: { color: colors.text, fontSize: 15, lineHeight: 21 },
});

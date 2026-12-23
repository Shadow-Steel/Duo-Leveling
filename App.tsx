import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Calendar } from './src/screens/Calendar';
import { Journal } from './src/screens/Journal';
import { Onboarding } from './src/screens/Onboarding';
import { Quest } from './src/screens/Quest';
import { Settings } from './src/screens/Settings';
import { Status } from './src/screens/Status';
import { colors, mono } from './src/theme';
import { useAppUpdate } from './src/updates';
import { useApp } from './src/useApp';

type Tab = 'quest' | 'journal' | 'calendar' | 'status' | 'settings';
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'quest', label: 'QUEST', icon: '⚔' },
  { key: 'journal', label: 'JOURNAL', icon: '✎' },
  { key: 'calendar', label: 'CALENDAR', icon: '▦' },
  { key: 'status', label: 'STATUS', icon: '◆' },
  { key: 'settings', label: 'SYSTEM', icon: '⚙' },
];

export default function App() {
  const app = useApp();
  const update = useAppUpdate();
  const [tab, setTab] = useState<Tab>('quest');

  let body: React.ReactNode;
  if (!app.ready) body = <ActivityIndicator color={colors.glow} style={{ flex: 1 }} />;
  else if (!app.profile) body = <Onboarding app={app} />;
  else
    body = (
      <>
        {update.state === 'ready' || update.state === 'install' ? (
          <Pressable style={styles.update} onPress={update.apply} accessibilityRole="button">
            <Text style={styles.updateText}>
              {update.state === 'ready' ? 'New version ready. Tap to restart.' : 'New version. Tap to download and install.'}
            </Text>
          </Pressable>
        ) : null}
        <View style={{ flex: 1 }}>
          {tab === 'quest' && <Quest app={app} />}
          {tab === 'journal' && <Journal app={app} />}
          {tab === 'calendar' && <Calendar app={app} />}
          {tab === 'status' && <Status app={app} />}
          {tab === 'settings' && <Settings app={app} update={update} />}
        </View>
        <View style={styles.tabs}>
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <Pressable key={t.key} style={styles.tab} onPress={() => setTab(t.key)}>
                <Text style={[styles.tabIcon, active && styles.active]}>{t.icon}</Text>
                <Text style={[styles.tabLabel, active && styles.active]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </>
    );

  return (
    <SafeAreaProvider>
      {/* On the web the page itself pads for the notch and home indicator (see public/index.html). */}
      <SafeAreaView style={styles.root} edges={Platform.OS === 'web' ? [] : ['top', 'bottom']}>
        <StatusBar style="light" />
        {body}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  update: { backgroundColor: colors.success, paddingVertical: 12, paddingHorizontal: 16 },
  updateText: { color: colors.bg, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  tabs: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderColor: 'rgba(42,127,255,0.4)',
    backgroundColor: colors.bgAlt,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 10 },
  tabIcon: { color: colors.textDim, fontSize: 18 },
  tabLabel: { color: colors.textDim, fontFamily: mono, fontSize: 10, letterSpacing: 1, marginTop: 2 },
  active: { color: colors.glow, textShadowColor: colors.glow, textShadowRadius: 8 },
});

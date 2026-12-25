import { StatusBar } from 'expo-status-bar';
import { ChakraPetch_600SemiBold, ChakraPetch_700Bold, useFonts } from '@expo-google-fonts/chakra-petch';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Celebration } from './src/flow/Celebration';
import { CoachPage, FlowContext } from './src/flow/context';
import { say } from './src/flow/speech';
import { VoicePlayer } from './src/flow/VoicePlayer';
import { Train } from './src/flow/Train';
import { alertsVisit } from './src/push';
import { AlertsPage } from './src/screens/AlertsPage';
import { Coach } from './src/screens/Coach';
import { Calendar } from './src/screens/Calendar';
import { Journal } from './src/screens/Journal';
import { Onboarding } from './src/screens/Onboarding';
import { Quest } from './src/screens/Quest';
import { Settings } from './src/screens/Settings';
import { Status } from './src/screens/Status';
import { colors, display } from './src/theme';
import { useAppUpdate } from './src/updates';
import { useApp } from './src/useApp';
import { useGame } from './src/useGame';

type Tab = 'quest' | 'coach' | 'journal' | 'calendar' | 'status' | 'settings';
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'quest', label: 'Quest', icon: '⚔' },
  { key: 'coach', label: 'Coach', icon: '✦' },
  { key: 'journal', label: 'Journal', icon: '✎' },
  { key: 'calendar', label: 'Calendar', icon: '▦' },
  { key: 'status', label: 'Status', icon: '◆' },
  { key: 'settings', label: 'System', icon: '⚙' },
];

const visit = alertsVisit();

export default function App() {
  const app = useApp();
  const game = useGame(app);
  const update = useAppUpdate();
  const [fontsLoaded, fontError] = useFonts({ ChakraPetch_600SemiBold, ChakraPetch_700Bold });
  const [training, setTraining] = useState(false);
  const [tab, setTab] = useState<Tab>('quest');
  const [coachPage, setCoachPage] = useState<CoachPage>('Today');
  const step = training ? undefined : game.steps[0];
  const covered = training || !!step;
  const flow = useMemo(
    () => ({
      ...game,
      covered,
      openStatus: () => setTab('status'),
      openCoach: (page: CoachPage = 'Today') => {
        setCoachPage(page);
        setTab('coach');
      },
      train: () => {
        say('Get ready'); // iPhones only allow speech that starts from a tap
        setTraining(true);
      },
    }),
    [game, covered],
  );

  let body: React.ReactNode;
  if (!app.ready || !(fontsLoaded || fontError)) body = <ActivityIndicator color={colors.glow} style={{ flex: 1 }} />;
  else if (visit) body = <AlertsPage {...visit} />;
  else if (!app.profile) body = <Onboarding app={app} />;
  else
    body = (
      <FlowContext.Provider value={flow}>
        {update.state === 'ready' || update.state === 'install' ? (
          <Pressable style={styles.update} onPress={update.apply} accessibilityRole="button">
            <Text style={styles.updateText}>
              {update.state === 'ready'
                ? 'New version ready. Tap to restart.'
                : 'New version. Tap to download and install.'}
            </Text>
          </Pressable>
        ) : null}
        <View style={{ flex: 1 }}>
          {tab === 'quest' && <Quest app={app} />}
          {tab === 'coach' && <Coach app={app} page={coachPage} setPage={setCoachPage} />}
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
        {training ? (
          <Train
            app={app}
            today={game.me.today}
            onClose={(result) => {
              setTraining(false);
              if (result) game.celebrate(result);
            }}
          />
        ) : null}
        <VoicePlayer />
        {step ? <Celebration key={step.kind} step={step} abs={app.profile.abExercise} onNext={game.next} /> : null}
      </FlowContext.Provider>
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
  tabLabel: { color: colors.textDim, fontFamily: display, fontSize: 11, marginTop: 2 },
  active: { color: colors.glow, textShadowColor: colors.glow, textShadowRadius: 8 },
});

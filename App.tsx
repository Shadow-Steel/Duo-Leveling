import { StatusBar } from 'expo-status-bar';
import { ChakraPetch_600SemiBold, ChakraPetch_700Bold, useFonts } from '@expo-google-fonts/chakra-petch';
import React, { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Icon, iconFont } from './src/components/icons';
import { Celebration } from './src/flow/Celebration';
import { Arrival, Flow, FlowContext, SheetPage, Tab } from './src/flow/context';
import { say } from './src/flow/speech';
import { VoicePlayer } from './src/flow/VoicePlayer';
import { Train } from './src/flow/Train';
import { alertsVisit } from './src/push';
import { AlertsPage } from './src/screens/AlertsPage';
import { Guides } from './src/screens/Guides';
import { Onboarding } from './src/screens/Onboarding';
import { Party } from './src/screens/Party';
import { Plan } from './src/screens/Plan';
import { Progress } from './src/screens/Progress';
import { Today } from './src/screens/Today';
import { SheetView } from './src/sheets';
import { colors, display } from './src/theme';
import { useAppUpdate } from './src/updates';
import { useApp } from './src/useApp';
import { useGame } from './src/useGame';

const TABS: { key: Tab; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'plan', label: 'Plan' },
  { key: 'guides', label: 'Guides' },
  { key: 'party', label: 'Party' },
  { key: 'progress', label: 'Progress' },
];

const visit = alertsVisit();

export default function App() {
  const app = useApp();
  const game = useGame(app);
  const update = useAppUpdate();
  const [fontsLoaded, fontError] = useFonts({ ChakraPetch_600SemiBold, ChakraPetch_700Bold, ...iconFont });
  const [training, setTraining] = useState(false);
  const [tab, setTab] = useState<Tab>('today');
  const [arrival, setArrival] = useState<Arrival | null>(null);
  const [sheets, setSheets] = useState<{ key: number; page: SheetPage }[]>([]);
  const nextKey = useRef(1);
  const step = training ? undefined : game.steps[0];
  const covered = training || !!step;

  const go = useCallback((to: Tab, with_?: Arrival) => {
    setSheets([]);
    setArrival(with_ ?? null);
    setTab(to);
  }, []);
  const open = useCallback((page: SheetPage) => {
    const key = nextKey.current++;
    setSheets((s) => [...s, { key, page }]);
  }, []);
  const back = useCallback(() => setSheets((s) => s.slice(0, -1)), []);
  const healthy = app.fit.health === 'ok';

  const flow = useMemo<Flow>(
    () => ({
      ...game,
      covered,
      open,
      back,
      go,
      train: () => {
        say('Get ready'); // iPhones only allow speech that starts from a tap
        setTraining(true);
      },
      startSession: (day) => {
        if (!healthy) return open({ kind: 'health', day });
        say('Get ready');
        open({ kind: 'session', day });
      },
    }),
    [game, covered, open, back, go, healthy],
  );

  // Android's back button closes the page on top, then returns to Today. This listener has to be the first one:
  // the latest is asked first, so training and celebrations can answer before it does.
  const onBack = useRef<() => boolean>(() => false);
  onBack.current = () => {
    if (sheets.length) back();
    else if (tab !== 'today') go('today');
    else return false;
    return true;
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => onBack.current());
    return () => sub.remove();
  }, []);

  let body: ReactNode;
  if (!app.ready || !(fontsLoaded || fontError)) body = <ActivityIndicator color={colors.glow} style={{ flex: 1 }} />;
  else if (visit) body = <AlertsPage {...visit} />;
  else if (!app.profile) body = <Onboarding app={app} />;
  else
    body = (
      <FlowContext.Provider value={flow}>
        <View style={styles.fill} {...hidden(training || !!step)}>
          <Layer flow={flow} under={sheets.length > 0}>
            {update.state === 'ready' || update.state === 'install' ? (
              <Pressable style={styles.update} onPress={update.apply} accessibilityRole="button">
                <Text style={styles.updateText}>
                  {update.state === 'ready'
                    ? 'New version ready. Tap to restart.'
                    : 'New version. Tap to download and install.'}
                </Text>
              </Pressable>
            ) : null}
            <View style={styles.fill}>
              {tab === 'today' && <Today app={app} />}
              {tab === 'plan' && <Plan app={app} note={arrival?.note} />}
              {tab === 'guides' && <Guides app={app} />}
              {tab === 'party' && <Party app={app} hit={arrival?.hit} />}
              {tab === 'progress' && <Progress app={app} />}
            </View>
            <View style={styles.tabs} accessibilityRole="tablist">
              {TABS.map((t) => {
                const active = tab === t.key;
                return (
                  <Pressable
                    key={t.key}
                    style={styles.tab}
                    onPress={() => go(t.key)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                  >
                    <Icon name={t.key} size={24} color={active ? colors.glow : colors.textDim} />
                    <Text style={[styles.tabLabel, active && { color: colors.glow }]}>{t.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Layer>
          {sheets.map(({ key, page }, i) => (
            <Layer key={key} flow={flow} under={i < sheets.length - 1} sheet>
              <SheetView page={page} app={app} update={update} />
            </Layer>
          ))}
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

/** Keeps screen readers and the keyboard out of what is under something else. */
const hidden = (under: boolean) =>
  Platform.OS === 'web'
    ? { inert: under }
    : ({ importantForAccessibility: under ? 'no-hide-descendants' : 'auto' } as const);

/** The tabs, or one full-screen page. Whatever is under another one keeps its state, but rests and can't be reached. */
function Layer({ flow, under, sheet, children }: { flow: Flow; under: boolean; sheet?: boolean; children: ReactNode }) {
  const value = useMemo(() => (under ? { ...flow, covered: true } : flow), [flow, under]);
  return (
    <View style={sheet ? styles.sheet : styles.fill} {...hidden(under)}>
      <FlowContext.Provider value={value}>{children}</FlowContext.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1 },
  sheet: { ...StyleSheet.absoluteFill, backgroundColor: colors.bg },
  update: { backgroundColor: colors.success, paddingVertical: 12, paddingHorizontal: 16 },
  updateText: { color: colors.bg, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  tabs: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderColor: colors.hair,
    backgroundColor: colors.bgAlt,
  },
  tab: { flex: 1, alignItems: 'center', gap: 4, paddingTop: 9, paddingBottom: 8 },
  tabLabel: { color: colors.textDim, fontFamily: display, fontSize: 12 },
});

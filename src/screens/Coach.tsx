import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LineId } from '../coach/lines';
import { Facts } from '../coach/plan';
import { CoachPage } from '../flow/context';
import { endSpeech, sayLine } from '../flow/speech';
import { colors, display } from '../theme';
import { AppModel } from '../useApp';
import { Body } from './coach/Body';
import { Goals } from './coach/Goals';
import { InjuryGuide } from './coach/InjuryGuide';
import { Message, Today } from './coach/Today';

const PAGES: CoachPage[] = ['Today', 'Goals', 'Body', 'Injury'];

export interface PageProps {
  app: AppModel;
  facts: Facts;
  /** Says a line when the coach's voice is on. */
  speak: (id: LineId) => void;
}

export function Coach({ app, page, setPage }: { app: AppModel; page: CoachPage; setPage: (p: CoachPage) => void }) {
  const { today, profile, logs, extras, rest, coach } = app;
  const facts = useMemo<Facts>(
    () => ({ today, profile: profile!, logs, extras, rest, coach }),
    [today, profile, logs, extras, rest, coach],
  );
  const [talking, setTalking] = useState(false);
  const [chat, setChat] = useState<Message[]>([]);
  const turn = useRef(0);
  useEffect(() => endSpeech, []);

  const speakNow = useCallback((id: LineId) => {
    const mine = ++turn.current;
    setTalking(true);
    sayLine(id, () => mine === turn.current && setTalking(false));
  }, []);
  const speak = useCallback(
    (id: LineId) => {
      if (coach.voice) speakNow(id);
    },
    [coach.voice, speakNow],
  );
  const quiet = useCallback(() => {
    turn.current++;
    endSpeech();
    setTalking(false);
  }, []);

  const props = { app, facts, speak };
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.pages}>
        {PAGES.map((p) => (
          <Pressable
            key={p}
            onPress={() => setPage(p)}
            accessibilityRole="tab"
            accessibilityState={{ selected: p === page }}
            style={[styles.page, p === page && styles.pageOn]}
          >
            <Text style={[styles.pageText, p === page && { color: colors.bg }]}>{p}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView key={page} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {page === 'Today' ? (
          <Today
            {...props}
            talking={talking}
            speakNow={speakNow}
            quiet={quiet}
            chat={chat}
            setChat={setChat}
            openInjury={() => setPage('Injury')}
          />
        ) : page === 'Goals' ? (
          <Goals {...props} />
        ) : page === 'Body' ? (
          <Body {...props} />
        ) : (
          <InjuryGuide {...props} />
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  pages: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 2 },
  page: {
    flex: 1,
    minHeight: 44,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#0f2547',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageOn: { backgroundColor: colors.glow, borderColor: colors.glow },
  pageText: { color: colors.glow, fontFamily: display, fontSize: 15 },
});

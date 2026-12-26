import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { LineId } from '../coach/lines';
import { Facts } from '../coach/plan';
import { Seg, Sheet } from '../components/kit';
import { CoachPage, useFlow } from '../flow/context';
import { endSpeech, sayLine } from '../flow/speech';
import { AppModel } from '../useApp';
import { Body } from './coach/Body';
import { InjuryGuide } from './coach/InjuryGuide';
import { Message, Today } from './coach/Today';

const PAGES = [
  ['Today', 'Today'],
  ['Body', 'Body'],
  ['Injury', 'Injury'],
] as const;

export interface PageProps {
  app: AppModel;
  facts: Facts;
  /** Says a line when the coach's voice is on. */
  speak: (id: LineId) => void;
}

export function Coach({ app, start = 'Today' }: { app: AppModel; start?: CoachPage }) {
  const { back } = useFlow();
  const [page, setPage] = useState(start);
  const { today, profile, logs, extras, rest, coach, fit } = app;
  const watch = app.watch.data;
  const facts = useMemo<Facts>(
    () => ({ today, profile: profile!, logs, extras, rest, coach, fit, watch }),
    [today, profile, logs, extras, rest, coach, fit, watch],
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
    <Sheet
      key={page} // each page starts at the top
      title="Coach"
      onBack={back}
      above={
        <View style={{ marginHorizontal: 16, marginBottom: 4 }}>
          <Seg label="Coach pages" options={PAGES} value={page} onChange={setPage} />
        </View>
      }
    >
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
      ) : page === 'Body' ? (
        <Body {...props} />
      ) : (
        <InjuryGuide {...props} />
      )}
    </Sheet>
  );
}

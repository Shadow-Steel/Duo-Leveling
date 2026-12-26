import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import React, { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../components/icons';
import { Card, Cta, Numbered, Seg, Sheet, text } from '../components/kit';
import { Thumb } from '../components/moves';
import { WatchChip } from '../components/watch';
import { EXERCISES } from '../fit/exercises';
import { tidy } from '../fit/goals';
import { damageByDay, SESSION_DAMAGE, sessionDamage } from '../fit/raid';
import { clock, Dose, doseOf, Move, placeOf, unitOf, weekPlan } from '../fit/week';
import { useFlow } from '../flow/context';
import { endSpeech, say } from '../flow/speech';
import { useBack } from '../flow/useBack';
import { usePlan } from '../flow/usePlan';
import { GuideView } from '../guide/GuideView';
import { FEELS } from '../screens/Progress';
import { loadTraining } from '../storage';
import { colors, display, displayBold } from '../theme';
import type { AppModel, SessionResult } from '../useApp';
import { openLink, slow } from './Guide';

const WARM_UP = 300;
const WARM_MOVES = [
  'March on the spot',
  'Circle your arms, forwards and back',
  'Slow squats, as deep as feels easy',
  'A few easy reps of the first exercise',
];
const REST = { min: 15, max: 600, step: 15 };

const buzz = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

/**
 * Counts down against the clock, so it stays right when the phone sleeps. `onZero` hears how many seconds too late
 * it was called.
 */
function useCountdown(onZero: (late: number) => void, onSecond: (left: number) => void) {
  const [left, setLeft] = useState(0);
  // Every start has its own number: one that follows straight after the last second must start a new clock.
  const [turn, setTurn] = useState(0);
  const turns = useRef(0);
  const end = useRef(0);
  const live = useRef({ onZero, onSecond });
  live.current = { onZero, onSecond };
  const said = useRef(-1);

  useEffect(() => {
    if (!turn) return;
    const id = setInterval(() => {
      const ms = end.current - Date.now();
      if (ms <= 0) {
        clearInterval(id);
        setTurn(0);
        setLeft(0);
        return live.current.onZero(-ms / 1000);
      }
      const s = Math.ceil(ms / 1000);
      setLeft(s);
      if (said.current !== s) live.current.onSecond((said.current = s));
    }, 200);
    return () => clearInterval(id);
  }, [turn]);

  const start = useCallback((seconds: number) => {
    end.current = Date.now() + seconds * 1000;
    said.current = -1;
    setLeft(Math.ceil(seconds));
    setTurn(++turns.current);
  }, []);
  const pause = useCallback(() => {
    setLeft(Math.max(1, Math.ceil((end.current - Date.now()) / 1000)));
    setTurn(0);
  }, []);
  return { left, running: turn > 0, start, pause, stop: useCallback(() => setTurn(0), []) };
}

type Mode = 'warm' | 'set' | 'hold' | 'rest' | 'time' | 'end';

/** A guided session, from the warm-up to how it felt. One tap a set, never one a rep. */
export function SessionSheet({ app, day }: { app: AppModel; day: number }) {
  const flow = useFlow();
  const plan = usePlan(app);
  // The session stays as it was at the start, whatever changes in the plan meanwhile.
  const [start] = useState(() => {
    const { fit, today, extras } = app;
    const isToday = plan.session?.day === day;
    const session = isToday ? plan.session! : weekPlan(fit, plan.ctx, plan.level).find((x) => x.day === day);
    const place = placeOf(fit, day);
    return {
      session,
      sets: plan.sets,
      doses: session?.moves.map((m) => doseOf(m, fit, place)) ?? [],
      hard: plan.level !== 'less' && plan.level !== 'light',
      damaged: damageByDay(extras, today)[today] ?? 0,
      from: new Date().toISOString(),
    };
  });
  const { session, sets, doses } = start;
  const lift = session?.kind === 'lift';
  const moves = session?.moves ?? [];
  const parts = session?.parts ?? [];

  const [mode, setMode] = useState<Mode>(lift ? 'warm' : 'time');
  const [asking, setAsking] = useState<'stop' | 'hurt' | null>(null);
  const [i, setI] = useState(0); // the exercise or the part
  const [set, setSet] = useState(0);
  const [done, setDone] = useState(0); // sets
  const seconds = useRef(0); // of the parts that count
  const [result, setResult] = useState<{ r: SessionResult; share: number; damage: number } | null>(null);
  const [felt, setFelt] = useState<(typeof FEELS)[number][0] | null>(null);
  const voice = useRef(true);
  const speak = (t: string) => voice.current && say(t);

  // Walking breaks don't count: a run is whole once all of the running is done.
  const counts = (k: number) => !!parts[k] && (session?.kind !== 'run' || parts[k].kind === 'run');
  const total = lift
    ? moves.length * sets
    : parts.reduce((n, p, k) => n + (counts(k) ? p.seconds : 0), 0);

  const finish = (setsDone = done) => {
    timer.stop();
    setAsking(null);
    const raw = (lift ? setsDone : seconds.current) / (total || 1);
    const share = raw > 0.985 ? 1 : Math.floor(raw * 100) / 100;
    const r = session && share > 0 ? app.finishSession(session, share, start.hard, start.from) : null;
    if (!r) return flow.back();
    buzz();
    const damage = Math.min(SESSION_DAMAGE - start.damaged, sessionDamage(share));
    setResult({ r, share, damage: Math.max(0, damage) });
    setMode('end');
  };

  const endNow = () => {
    if (!lift && counts(i)) seconds.current += parts[i].seconds - timer.left;
    finish();
  };

  /** The next part of a run or stretch, or the one after it when the phone slept through the change. */
  const toPart = (from: number, late: number) => {
    let k = from;
    while (k < parts.length && late >= parts[k].seconds) {
      if (counts(k)) seconds.current += parts[k].seconds;
      late -= parts[k].seconds;
      k++;
    }
    if (k >= parts.length) return finish();
    setI(k);
    speak(parts[k].name);
    buzz();
    timer.start(parts[k].seconds - late);
  };

  const toSet = () => {
    timer.stop();
    setMode('set');
  };
  const setFinished = () => {
    const n = done + 1;
    setDone(n);
    const last = set + 1 >= sets;
    if (last && i + 1 >= moves.length) return finish(n);
    if (last) setI(i + 1);
    setSet(last ? 0 : set + 1);
    setMode('rest');
    timer.start(app.fit.rest);
  };
  const skipExercise = () => {
    setAsking(null);
    timer.stop();
    if (!lift) {
      if (counts(i)) seconds.current += parts[i].seconds - timer.left;
      return toPart(i + 1, 0);
    }
    if (i + 1 >= moves.length) return finish();
    setI(i + 1);
    setSet(0);
    setMode('set');
  };

  const timer = useCountdown(
    (late) => {
      if (mode === 'time') {
        if (counts(i)) seconds.current += parts[i].seconds;
        return toPart(i + 1, late);
      }
      buzz();
      if (mode === 'hold') return setFinished();
      toSet();
    },
    (left) => {
      if (left <= 3 && (mode === 'rest' || mode === 'hold')) speak(String(left));
    },
  );

  useEffect(() => {
    if (!session) return;
    timer.start(lift ? WARM_UP : parts[0].seconds);
    loadTraining().then((p) => {
      voice.current = p.voice;
    });
    activateKeepAwakeAsync('session').catch(() => {});
    return () => {
      endSpeech();
      deactivateKeepAwake('session').catch(() => {});
    };
  }, []);

  const paused = useRef(false); // by a question, not by the player
  const ask = (what: 'stop' | 'hurt') => {
    if (!asking) {
      paused.current = timer.running;
      if (timer.running) timer.pause();
    }
    setAsking(what);
  };
  const goOn = () => {
    setAsking(null);
    if (paused.current) timer.start(timer.left);
  };
  const leave = (hit: boolean) => {
    if (!result) return flow.back();
    if (hit && result.damage) flow.go('party', { hit: result.damage });
    else flow.go('today');
    flow.celebrate(result.r);
  };
  useBack(() => {
    if (!session) return false;
    if (mode === 'end') leave(false);
    else if (asking) goOn();
    else ask('stop');
    return true;
  });

  if (!session)
    return (
      <Sheet title="Training" onBack={flow.back}>
        <Text style={text.body}>There is no session on this day any more.</Text>
      </Sheet>
    );

  const frame = (title: string, children: ReactNode, footer: ReactNode) => (
    <Sheet
      title={title}
      right={
        asking === 'stop' ? null : (
          <Pressable
            onPress={() => (asking === 'hurt' ? goOn() : ask('stop'))}
            accessibilityRole="button"
            style={s.stop}
          >
            <Text style={s.stopText}>{asking === 'hurt' ? 'Go back' : 'Stop'}</Text>
          </Pressable>
        )
      }
      above={lift ? <Pips count={moves.length} at={i} /> : null}
      footer={footer}
    >
      {children}
    </Sheet>
  );

  if (mode === 'end' && result) {
    const { r, share, damage } = result;
    return (
      <Sheet
        title={session.name}
        footer={
          <>
            <Cta
              label={damage ? 'See the hit on the boss' : 'Back to my day'}
              onPress={() => leave(true)}
              style={{ marginTop: 0 }}
            />
            {damage ? <Cta quiet label="Back to my day" onPress={() => leave(false)} /> : null}
          </>
        }
      >
        <View style={s.middle}>
          <Text style={s.complete}>{share === 1 ? 'Session complete' : 'Saved'}</Text>
          <Text style={s.xp}>{r.xp > 0 ? `+${r.xp} XP` : 'You have all the extra XP of today'}</Text>
          <Text style={text.dim}>
            {damage ? `${damage} damage on the raid boss` : 'The boss already took its full training damage today'}
          </Text>
          {app.watch.data.on.includes('heart') ? (
            <View style={{ marginTop: 8 }}>
              <WatchChip>Heart rate follows when your watch syncs</WatchChip>
            </View>
          ) : null}
          <Text style={[text.dim, { marginTop: 22, marginBottom: 8 }]}>How did it feel?</Text>
          <View style={{ alignSelf: 'stretch' }}>
            <Seg
              label="How did it feel?"
              options={FEELS}
              value={felt}
              onChange={(how) => {
                setFelt(how);
                app.rateSession(r.id, how);
              }}
            />
          </View>
        </View>
      </Sheet>
    );
  }

  if (asking === 'hurt')
    return frame(
      'Something hurts',
      <>
        <Text style={text.ask}>Stop this exercise</Text>
        <Text style={text.body}>Sit or lie down and let it settle. Do not push through sharp pain.</Text>
        <Card style={slow}>
          <Text style={text.small}>
            For chest pain, or trouble breathing that does not settle, call 112 or your local emergency number. If a
            pain stays, see a doctor.
          </Text>
        </Card>
        <Cta quiet label="Tell the coach what hurts" onPress={() => flow.open({ kind: 'coach', page: 'Injury' })} />
      </>,
      <>
        <Cta label={lift ? 'Skip this exercise' : 'Skip this part'} onPress={skipExercise} style={{ marginTop: 0 }} />
        <Cta quiet label="End the session" onPress={endNow} />
      </>,
    );

  if (asking === 'stop') {
    const some = lift ? done > 0 : seconds.current > 0 || counts(i);
    return frame(
      'Stop here?',
      <>
        <Text style={text.ask}>End the session?</Text>
        <Text style={text.body}>
          {lift
            ? done
              ? `You did ${done} of ${total} sets. I save that part.`
              : 'You have not finished a set yet, so there is nothing to save.'
            : some
              ? 'I save the part that you did.'
              : 'You have not started the main part yet, so there is nothing to save.'}
        </Text>
      </>,
      <>
        <Cta label="Keep going" onPress={goOn} style={{ marginTop: 0 }} />
        <Cta quiet label={some ? 'End and save' : 'Leave'} onPress={endNow} />
      </>,
    );
  }

  if (mode === 'time') {
    const part = parts[i];
    const next = parts[i + 1];
    const run = session.kind === 'run';
    return frame(
      session.name,
      <>
        <View style={s.middle}>
          <Text style={[s.part, { color: part.kind === 'run' ? colors.fire : colors.glow }]}>{part.name}</Text>
          <Text style={s.huge} accessibilityRole="timer">
            {clock(timer.left)}
          </Text>
          <Text style={text.dim}>{next ? `Next: ${next.name.toLowerCase()}, ${clock(next.seconds)}` : 'Last part'}</Text>
          {part.how ? <Text style={[text.body, { textAlign: 'center', marginTop: 14 }]}>{part.how}</Text> : null}
        </View>
        <View style={s.parts}>
          {parts.map((p, k) => (
            <View
              key={k}
              style={[
                s.bar,
                { flex: p.seconds, opacity: k < i ? 0.4 : 1 },
                p.kind === 'run' && { height: '100%', backgroundColor: colors.fire },
                k === i && s.barNow,
              ]}
            />
          ))}
        </View>
        <Text style={[text.dim, { textAlign: 'center', marginTop: 14 }]}>
          {run
            ? `${Array.isArray(plan.zone) ? `Check your watch. Above ${plan.zone[1]}? Slow down.` : 'You should still be able to talk while you run.'} Keep this screen open, so I can call the changes.`
            : 'Slow and easy. A stretch should never hurt.'}
        </Text>
      </>,
      <>
        <View style={s.row}>
          <Cta
            quiet
            label={timer.running ? 'Pause' : 'Go on'}
            onPress={() => (timer.running ? timer.pause() : timer.start(timer.left))}
            style={s.third}
          />
          <Cta quiet label="Skip part" onPress={skipExercise} style={s.third} />
        </View>
        <Hurts onPress={() => ask('hurt')} />
      </>,
    );
  }

  if (mode === 'warm')
    return frame(
      'Warm up',
      <>
        <View style={s.middle}>
          <Text style={s.huge} accessibilityRole="timer">
            {clock(timer.left)}
          </Text>
          <Text style={text.dim}>Warm muscles move better and get hurt less.</Text>
        </View>
        <Card>
          <Numbered items={WARM_MOVES} style={{ marginTop: 0 }} />
        </Card>
      </>,
      <Cta label="I am warm, start" onPress={toSet} style={{ marginTop: 0 }} />,
    );

  const move = moves[i];
  const dose = doses[i];
  const tips = move.id ? EXERCISES[move.id].safe : [];
  const tip = tips.length ? tips[set % tips.length] : 'Move slowly, and stop when your form breaks.';

  if (mode === 'rest') {
    const change = (d: number) => {
      const rest = Math.max(REST.min, Math.min(REST.max, app.fit.rest + d));
      app.setFit({ rest });
      timer.start(Math.max(5, Math.min(REST.max, timer.left + d)));
    };
    return frame(
      'Rest',
      <>
        <View style={s.middle}>
          <Text style={s.huge} accessibilityRole="timer">
            {clock(timer.left)}
          </Text>
          <View style={[s.row, { width: 250 }]}>
            <Cta quiet label="15 s less" onPress={() => change(-REST.step)} style={s.third} />
            <Cta quiet label="15 s more" onPress={() => change(REST.step)} style={s.third} />
          </View>
        </View>
        <Card>
          <Text style={text.dim}>
            Next, set {set + 1} of {sets}
          </Text>
          <View style={[s.row, { alignItems: 'center', gap: 12, marginTop: 8 }]}>
            <Thumb id={move.id} />
            <View style={{ flex: 1 }}>
              <Text style={text.title}>{move.name}</Text>
              <Text style={text.dim}>{shortDose(move, dose)}</Text>
            </View>
          </View>
          <Tip>{tip}</Tip>
        </Card>
      </>,
      <Cta label="Start next set" onPress={toSet} style={{ marginTop: 0 }} />,
    );
  }

  const holding = mode === 'hold';
  return frame(
    `Exercise ${i + 1} of ${moves.length}`,
    <>
      {move.id ? (
        <GuideView id={move.id} />
      ) : (
        <View style={s.noGuide}>
          <Text style={text.dim}>Your own exercise</Text>
        </View>
      )}
      <View style={[s.row, { alignItems: 'center', marginTop: 14 }]}>
        <Text style={s.move}>{move.name}</Text>
        {move.id || move.link ? (
          <Pressable
            onPress={() => (move.id ? flow.open({ kind: 'guide', id: move.id }) : openLink(move.link!))}
            accessibilityRole="button"
            style={s.stop}
          >
            <Text style={s.stopText}>{move.id ? 'How to' : 'Video'}</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={s.now}>
        <Text style={s.reps} accessibilityRole={holding ? 'timer' : undefined}>
          {holding ? timer.left : dose.reps}
        </Text>
        <Text style={s.unit}>
          {unitOf(move)}
          {dose.kg ? `, ${tidy(dose.kg)} kg` : ''}
        </Text>
        <Text style={text.dim}>
          Set {set + 1} of {sets}
        </Text>
      </View>
      <Tip>{dose.pick ? `Take a weight that you could lift two more times. ${tip}` : tip}</Tip>
    </>,
    <>
      {move.hold && !holding ? (
        <Cta
          big
          icon="play"
          label={`Start ${dose.reps} seconds`}
          onPress={() => {
            setMode('hold');
            timer.start(dose.reps);
          }}
          style={{ marginTop: 0 }}
        />
      ) : (
        <Cta
          big
          label="Set done"
          onPress={() => {
            timer.stop();
            setFinished();
          }}
          style={{ marginTop: 0 }}
        />
      )}
      <Hurts onPress={() => ask('hurt')} />
    </>,
  );
}

const shortDose = (m: Move, d: Dose) =>
  `${d.reps} ${unitOf(m)}${d.kg ? `, ${tidy(d.kg)} kg` : ''}`;

const Tip = ({ children }: { children: string }) => (
  <View style={[s.row, { marginTop: 10 }]}>
    <Icon name="shield" color={colors.success} />
    <Text style={s.tip}>{children}</Text>
  </View>
);

const Hurts = ({ onPress }: { onPress: () => void }) => (
  <Pressable onPress={onPress} accessibilityRole="button" style={s.hurts}>
    <Text style={s.hurtsText}>Something hurts</Text>
  </Pressable>
);

const Pips = ({ count, at }: { count: number; at: number }) => (
  <View style={s.pips}>
    {Array.from({ length: count }, (_, k) => (
      <View
        key={k}
        style={[s.pip, k < at && { backgroundColor: colors.success }, k === at && { backgroundColor: colors.glow }]}
      />
    ))}
  </View>
);

const s = StyleSheet.create({
  stop: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 12, backgroundColor: colors.raised },
  stopText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  middle: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 24 },
  huge: { color: colors.text, fontFamily: displayBold, fontSize: 76, lineHeight: 88, fontVariant: ['tabular-nums'] },
  part: { fontFamily: displayBold, fontSize: 26, lineHeight: 32 },
  parts: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 64 },
  bar: { height: '34%', borderRadius: 3, backgroundColor: '#2C4577' },
  barNow: { borderWidth: 2, borderColor: '#fff' },
  row: { flexDirection: 'row', gap: 10 },
  third: { flex: 1, marginTop: 0, paddingHorizontal: 6 },
  pips: { flexDirection: 'row', gap: 4, marginHorizontal: 16, marginBottom: 12 },
  pip: { flex: 1, height: 5, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.11)' },
  noGuide: { height: 160, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: colors.card },
  move: { flex: 1, color: colors.text, fontFamily: display, fontSize: 26, lineHeight: 31 },
  now: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 4 },
  reps: { color: colors.glow, fontFamily: displayBold, fontSize: 40, lineHeight: 48, fontVariant: ['tabular-nums'] },
  unit: { flex: 1, color: colors.text, fontSize: 17 },
  tip: { flex: 1, color: '#C8D5EC', fontSize: 15, lineHeight: 21 },
  hurts: { alignSelf: 'center', minHeight: 46, justifyContent: 'center', paddingHorizontal: 24, marginTop: 4 },
  hurtsText: { color: colors.danger, fontSize: 16, fontWeight: '600' },
  complete: { color: colors.text, fontFamily: display, fontSize: 32, lineHeight: 40, textAlign: 'center' },
  xp: { color: colors.gold, fontFamily: displayBold, fontSize: 20, textAlign: 'center' },
});

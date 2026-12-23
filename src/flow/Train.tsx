import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { GlowButton } from '../components/ui';
import { ABS_GOAL, PUSHUP_GOAL } from '../config';
import { FxHandle } from '../fx/types';
import { loadTraining, saveTraining, TrainingPrefs } from '../storage';
import { colors, display, displayBold } from '../theme';
import { AppModel, LogResult } from '../useApp';
import { endSpeech, hush, say } from './speech';
import { AURA, Size, Stage, StageScene, useCalm, useQuake, useTimers } from './Stage';

type Mode = 'push' | 'abs';
type Phase = 'set' | 'count' | 'rest';

const COUNTDOWN = 5; // time to put the phone down and get into position
const PACE = { min: 1, max: 6, step: 0.5 };
const REST = { min: 15, max: 600, step: 15, choices: [60, 90, 120, 180] };

const clamp = (n: number, { min, max }: { min: number; max: number }) => Math.max(min, Math.min(max, n));
/**
 * The words for the way up. Each new word cuts off the last one, so the count is said with "up", not after it.
 * A fast pace leaves room for one word: "up", or the count on every fifth rep.
 */
const upCall = (rep: number, pace: number, goal: number) => {
  if (pace >= 2.5) return `up, ${rep}`;
  return rep % 5 === 0 || rep === goal ? String(rep) : 'up';
};

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/**
 * Hands-free training. The coach counts out loud at the chosen pace, so nobody has to touch the phone mid-set.
 * It can't see the player, so the count is corrected before it is saved.
 */
export function Train({
  app,
  today,
  onClose,
}: {
  app: AppModel;
  today: { pushups: number; abs: number };
  onClose: (result: LogResult | null) => void;
}) {
  const [prefs, setPrefs] = useState<TrainingPrefs | null>(null);
  const left = { push: Math.max(0, PUSHUP_GOAL - today.pushups), abs: Math.max(0, ABS_GOAL - today.abs) };
  const [mode, setMode] = useState<Mode>(left.push === 0 && left.abs > 0 ? 'abs' : 'push');
  const [phase, setPhase] = useState<Phase>('set');
  const [count, setCount] = useState(0);
  const result = useRef<LogResult | null>(null);

  useEffect(() => {
    loadTraining().then(setPrefs);
    activateKeepAwakeAsync('training').catch(() => {});
    return () => {
      endSpeech();
      deactivateKeepAwake('training').catch(() => {});
    };
  }, []);

  const finish = () => onClose(result.current);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (phase === 'set') setPhase('count');
      else if (phase === 'rest') finish();
      return true;
    });
    return () => sub.remove();
  });

  if (!prefs) return <View style={styles.blank} />;
  const change = (patch: Partial<TrainingPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    saveTraining(next);
  };

  const label = (m: Mode) => (m === 'push' ? 'Pushups' : app.profile!.abExercise);
  // Still short of the quest: the goal is what is left. Otherwise it is a full bonus set.
  const goal = left[mode] || (mode === 'push' ? PUSHUP_GOAL : ABS_GOAL);

  const save = () => {
    hush();
    const r = count > 0 ? app.logSet(mode === 'push' ? count : 0, mode === 'abs' ? count : 0) : null;
    if (r) {
      const before = result.current;
      result.current = {
        ...r,
        clearedNow: r.clearedNow || !!before?.clearedNow,
        levelBefore: before?.levelBefore ?? r.levelBefore,
      };
    }
    const pushLeft = left.push - (mode === 'push' ? count : 0);
    const absLeft = left.abs - (mode === 'abs' ? count : 0);
    const wasBonus = left.push === 0 && left.abs === 0;
    if (r?.clearedNow || (pushLeft <= 0 && absLeft <= 0 && !(wasBonus && mode === 'push'))) return finish();
    setMode(pushLeft > 0 ? 'push' : 'abs');
    setPhase('rest');
  };

  if (phase === 'set')
    return (
      <SetScreen
        key={mode}
        mode={mode}
        title={label(mode)}
        goal={goal}
        prefs={prefs}
        change={change}
        onStop={(n) => {
          hush();
          setCount(n);
          setPhase('count');
        }}
      />
    );
  if (phase === 'count')
    return (
      <View style={[styles.blank, styles.countScreen]}>
        <Text style={styles.title}>How many did you do?</Text>
        <Text style={styles.sub}>Correct the count if you were faster or slower</Text>
        <View style={styles.countRow}>
          <RoundButton label="−" name="One less" onPress={() => setCount((n) => Math.max(0, n - 1))} />
          <Text style={styles.countValue}>{count}</Text>
          <RoundButton label="+" name="One more" onPress={() => setCount((n) => Math.min(500, n + 1))} />
        </View>
        <GlowButton label={count > 0 ? 'Save set' : 'Skip this set'} solid onPress={save} style={styles.wide} />
      </View>
    );
  return (
    <RestScreen
      next={`${goal} ${label(mode).toLowerCase()}`}
      seconds={prefs.rest}
      voice={prefs.voice}
      onChoose={(rest) => change({ rest })}
      onDone={() => setPhase('set')}
      onFinish={finish}
    />
  );
}

function SetScreen({
  mode,
  title,
  goal,
  prefs,
  change,
  onStop,
}: {
  mode: Mode;
  title: string;
  goal: number;
  prefs: TrainingPrefs;
  change: (p: Partial<TrainingPrefs>) => void;
  onStop: (n: number) => void;
}) {
  const [shown, setShown] = useState(COUNTDOWN);
  const [counting, setCounting] = useState(false);
  const [cue, setCue] = useState('Get ready');
  const n = counting ? shown : 0;
  const kind = mode === 'push' ? 'water' : 'flame';
  const fx = useRef<FxHandle>(null);
  const calm = useCalm();
  const { later, clear } = useTimers();
  const { quake, style: shake } = useQuake(calm);
  // The beat runs on timers, so it reads the latest choices from here.
  const live = useRef({ prefs, quake });
  live.current = { prefs, quake };
  const ring = useRef(0);

  useEffect(() => {
    const speak = (t: string) => live.current.prefs.voice && say(t);
    let done = 0;
    const down = () => {
      const half = () => live.current.prefs.pace * 500;
      setCue('Down');
      speak('down');
      later(() => {
        setCue('Up');
        speak(upCall(done + 1, live.current.prefs.pace, goal));
        later(() => {
          rep();
          down();
        }, half());
      }, half());
    };
    const rep = () => {
      setShown(++done);
      const y = ring.current;
      if (done === goal) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        fx.current?.play('lines', [1100, 0.5, y, 150, '#ffe9a8']);
        fx.current?.play('word', ['ドン!!', 0.5, y - 0.27, 84]);
        live.current.quake();
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        if (done % 5 === 0) live.current.quake(0.5);
      }
      if (done % 5 === 0) fx.current?.play('bolts', [320, 0.5, y, 150]);
    };
    const count = (left: number) => {
      if (left === 0) {
        setCounting(true);
        setShown(0);
        return down();
      }
      setShown(left);
      speak(String(left));
      later(() => count(left - 1), 1000);
    };
    later(() => count(COUNTDOWN), 900); // let "Get ready" finish
    return clear;
  }, [goal, later, clear]);

  // The middle of the screen, unless a short phone needs the room for the buttons.
  const y = ({ h, k }: Size) => Math.min(h / 2, h - 172 - 158 * k);
  const scene = (s: Size): StageScene => {
    ring.current = y(s) / s.h;
    const done = Math.min(1, n / goal);
    return {
      aura: {
        x: 0.5,
        y: ring.current,
        power: 0.35 + 0.5 * done,
        colors: n >= goal ? AURA.gold : AURA[kind],
        alpha: 0.8,
      },
      trail: { x: 0.5, y: ring.current, r: 142 * s.k, w: 24 * s.k, v: done, kind },
    };
  };

  return (
    <Stage fx={fx} scene={scene} shake={shake}>
      {(s) => (
        <View style={[styles.column, { paddingTop: 36 * s.k }]}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.sub}>{n >= goal ? 'Goal reached. Keep going for extra XP' : `Goal: ${goal}`}</Text>
          <Text
            style={[styles.number, { top: y(s) - 90 * s.k, fontSize: 132 * s.k, lineHeight: 150 * s.k }]}
            accessibilityLiveRegion="none"
          >
            {shown}
          </Text>
          <Text
            style={[
              styles.cue,
              { top: y(s) + 58 * s.k, fontSize: 26 * s.k, color: mode === 'push' ? colors.glow : colors.fire },
            ]}
          >
            {cue}
          </Text>
          <View style={styles.bottom}>
            <Text style={styles.sub}>
              Pace: <Text style={{ color: colors.text, fontFamily: displayBold }}>{prefs.pace}</Text>{' '}
              {prefs.pace === 1 ? 'second' : 'seconds'} a rep
            </Text>
            <View style={styles.row}>
              <GlowButton
                label="Slower"
                small
                onPress={() => change({ pace: clamp(prefs.pace + PACE.step, PACE) })}
                style={styles.flex}
              />
              <GlowButton
                label="Faster"
                small
                onPress={() => change({ pace: clamp(prefs.pace - PACE.step, PACE) })}
                style={styles.flex}
              />
              <GlowButton
                label={prefs.voice ? 'Voice on' : 'Voice off'}
                small
                onPress={() => {
                  if (prefs.voice) hush();
                  change({ voice: !prefs.voice });
                }}
                style={styles.flex}
              />
            </View>
            <GlowButton label="I've stopped" solid onPress={() => onStop(n)} />
          </View>
        </View>
      )}
    </Stage>
  );
}

function RestScreen({
  next,
  seconds,
  voice,
  onChoose,
  onDone,
  onFinish,
}: {
  next: string;
  seconds: number;
  voice: boolean;
  onChoose: (s: number) => void;
  onDone: () => void;
  onFinish: () => void;
}) {
  const fx = useRef<FxHandle>(null);
  const calm = useCalm();
  const { later } = useTimers();
  const { quake, style: shake } = useQuake(calm);
  // Counted against the clock, so it stays right when the phone sleeps or another app is open.
  const [end, setEnd] = useState(() => Date.now() + seconds * 1000);
  const [full, setFull] = useState(seconds);
  const [left, setLeft] = useState(seconds);
  const spoken = useRef(-1);
  const over = useRef(false);
  const ring = useRef(0);

  useEffect(() => {
    const id = setInterval(() => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 200);
    return () => clearInterval(id);
  }, [end]);
  useEffect(() => {
    if (left > 3 || spoken.current === left || over.current) return;
    spoken.current = left;
    if (left > 0) {
      if (voice) say(String(left));
      return;
    }
    over.current = true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    fx.current?.play('word', ['ゴ!!', 0.5, ring.current, 120]);
    fx.current?.play('lines', [700, 0.5, ring.current, 60, '#c9ffe9']);
    quake();
    later(onDone, 900);
  }, [left, voice, later, onDone, quake]);

  const choose = (s: number) => {
    if (over.current) return;
    spoken.current = -1;
    setLeft(s);
    setEnd(Date.now() + s * 1000);
    setFull(s);
    onChoose(s);
  };
  const add = (d: number) => {
    if (over.current) return;
    const total = clamp(full + d, REST);
    const rest = Math.max(5, Math.min(REST.max, left + d));
    spoken.current = -1;
    setLeft(rest);
    setEnd(Date.now() + rest * 1000);
    setFull(Math.max(total, rest));
    onChoose(total);
  };

  const y = ({ h, k }: Size) => Math.min(h / 2, h - 290 - 145 * k);
  const scene = (s: Size): StageScene => {
    ring.current = y(s) / s.h;
    return {
      aura: { x: 0.5, y: ring.current, power: 0.68, colors: AURA.wind, alpha: 0.3 },
      trail: { x: 0.5, y: ring.current, r: 130 * s.k, w: 19 * s.k, v: Math.min(1, left / full), kind: 'wind' },
      from: { trail: 1 },
    };
  };

  return (
    <Stage fx={fx} scene={scene} shake={shake}>
      {(s) => (
        <View style={[styles.column, { paddingTop: 30 * s.k }]}>
          <Text style={styles.title}>Rest</Text>
          <Text style={styles.sub}>Next: {next}</Text>
          <Text style={[styles.number, { top: y(s) - 48 * s.k, fontSize: 82 * s.k, lineHeight: 96 * s.k }]}>
            {clock(left)}
          </Text>
          <View style={styles.bottom}>
            <View style={styles.row}>
              {REST.choices.map((c) => (
                <GlowButton
                  key={c}
                  label={clock(c)}
                  small
                  solid={c === full}
                  color={c === full ? colors.success : colors.glow}
                  onPress={() => choose(c)}
                  style={styles.flex}
                />
              ))}
            </View>
            <View style={styles.row}>
              <GlowButton label="− 15 sec" small onPress={() => add(-REST.step)} style={styles.flex} />
              <GlowButton label="+ 15 sec" small onPress={() => add(REST.step)} style={styles.flex} />
            </View>
            <Text style={[styles.sub, { marginBottom: 14 }]}>
              From 15 seconds to 10 minutes. It remembers your choice.
            </Text>
            <GlowButton label="Skip rest" solid color={colors.success} onPress={onDone} />
            <Pressable onPress={onFinish} style={styles.link} accessibilityRole="button">
              <Text style={styles.linkText}>Finish for now</Text>
            </Pressable>
          </View>
        </View>
      )}
    </Stage>
  );
}

function RoundButton({ label, name, onPress }: { label: string; name: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={name} style={styles.round}>
      <Text style={styles.roundText}>{label}</Text>
    </Pressable>
  );
}

const OUTLINE = { textShadowColor: '#050914', textShadowRadius: 10, textShadowOffset: { width: 0, height: 0 } };

const styles = StyleSheet.create({
  blank: { ...StyleSheet.absoluteFill, backgroundColor: '#050914' },
  countScreen: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  column: { flex: 1, alignItems: 'center', paddingHorizontal: 16, paddingBottom: 16 },
  title: { color: colors.text, fontFamily: displayBold, fontSize: 28, textAlign: 'center', ...OUTLINE },
  sub: { color: colors.textDim, fontSize: 15, lineHeight: 21, marginVertical: 6, textAlign: 'center', ...OUTLINE },
  number: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    color: colors.text,
    fontFamily: displayBold,
    fontVariant: ['tabular-nums'],
    ...OUTLINE,
  },
  cue: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: displayBold, ...OUTLINE },
  bottom: { marginTop: 'auto', width: '100%' },
  row: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  flex: { flex: 1, paddingHorizontal: 0 },
  link: { alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 20 },
  linkText: { color: colors.textDim, fontFamily: display, fontSize: 15 },
  countRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 28 },
  countValue: { color: colors.text, fontFamily: displayBold, fontSize: 92, minWidth: 160, textAlign: 'center' },
  round: {
    width: 64,
    height: 64,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.glow,
    backgroundColor: '#0f2547',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundText: { color: colors.glow, fontFamily: display, fontSize: 32, lineHeight: 38 },
  wide: { alignSelf: 'stretch' },
});

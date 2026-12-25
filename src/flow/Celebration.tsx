import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { MEDALS } from '../components/Trophies';
import { GlowButton, RankBadge, SystemWindow } from '../components/ui';
import { FORMS } from '../fx/engine';
import { FxHandle } from '../fx/types';
import { rankFor } from '../logic';
import { colors, displayBold, rankColors } from '../theme';
import { LogResult } from '../useApp';
import { Step } from '../useGame';
import { AURA, Stage, StageScene, useCalm, useQuake, useTimers } from './Stage';

type Of<K extends Step['kind']> = Extract<Step, { kind: K }>;

/** Shows one celebration at a time, full screen. Each waits for a tap. */
export function Celebration({ step, abs, onNext }: { step: Step; abs: string; onNext: () => void }) {
  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onNext();
      return true;
    });
    return () => sub.remove();
  }, [step, onNext]);

  if (step.kind === 'cleared') return <Cleared result={step.result} abs={abs} onNext={onNext} />;
  if (step.kind === 'level') return <LevelUp step={step} onNext={onNext} />;
  if (step.kind === 'duo') return <Duo step={step} onNext={onNext} />;
  return <NewTrophies step={step} onNext={onNext} />;
}

function useStage() {
  const fx = useRef<FxHandle>(null);
  const calm = useCalm();
  const { later } = useTimers();
  const { quake, style: shake } = useQuake(calm);
  return { fx, calm, later, quake, shake };
}

/** Springs from `from` to full size once `on`. */
function usePop(on: boolean, from = 0.4) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (on) Animated.spring(v, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }).start();
  }, [on, v]);
  return {
    opacity: v.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }),
    transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [from, 1] }) }],
  };
}

function CountUp({ to, ms = 1100 }: { to: number; ms?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => {
      const k = Math.min(1, (Date.now() - start) / ms);
      setN(Math.round(to * (1 - (1 - k) ** 3)));
      if (k === 1) clearInterval(id);
    }, 40);
    return () => clearInterval(id);
  }, [to, ms]);
  return <Text style={styles.big}>+{n}</Text>;
}

function Line({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.line}>
      <Text style={styles.lineText}>{label}</Text>
      <Text style={styles.lineValue}>+{value}</Text>
    </View>
  );
}

/** A blow that splits the ground, then the rewards count up. */
function Cleared({ result, abs, onNext }: { result: LogResult; abs: string; onNext: () => void }) {
  const { fx, later, quake, shake } = useStage();
  const [open, setOpen] = useState(false);
  const pop = usePop(open, 0.7);
  useEffect(() => {
    later(() => fx.current?.play('lines', [600, 0.5, 0.5, 30, '#fff']), 60);
    later(() => {
      fx.current?.play('flash', ['#fff']);
      fx.current?.play('cracks', [0.5, 0.5]);
      fx.current?.play('star', [1000, 0.5, 0.5, '#ff3b4e']);
      fx.current?.play('word', ['ドン!!', 0.5, 0.48, 110]);
      fx.current?.play('burst', [0.5, 0.5, '#c9d7ee', 40]);
      quake();
    }, 480);
    later(() => setOpen(true), 1500);
  }, []);
  const { pushups, abs: reps } = result.day;
  const [upper, core] = result.swap ?? ['pushups', abs];
  return (
    <Stage fx={fx} scene={() => ({})} shake={shake}>
      {() => (
        <View style={styles.center}>
          {open ? (
            <Animated.View style={[styles.full, pop]}>
              <SystemWindow style={{ marginBottom: 0 }}>
                <Text style={[styles.title, { color: colors.success }]}>
                  {result.late ? 'Yesterday recovered' : 'Quest cleared'}
                </Text>
                <CountUp to={pushups * 2 + reps + 50} />
                <Text style={styles.sub}>XP earned</Text>
                <Line label={`${pushups} ${upper.toLowerCase()}`} value={pushups * 2} />
                <Line label={`${reps} ${core.toLowerCase()}`} value={reps} />
                <Line label="Daily bonus" value={50} />
                <GlowButton label="Continue" onPress={onNext} style={{ marginTop: 14 }} />
              </SystemWindow>
            </Animated.View>
          ) : null}
        </View>
      )}
    </Stage>
  );
}

const CHARGE_MS = 2500;

/** The aura charges, rocks lift, lightning cracks; then shadows rise behind the new level. */
function LevelUp({ step, onNext }: { step: Of<'level'>; onNext: () => void }) {
  const { fx, later, quake, shake } = useStage();
  const [born, setBorn] = useState(false);
  const pop = usePop(born, 0.1);
  const before = rankFor(step.from);
  const after = rankFor(step.to);
  useEffect(() => {
    later(() => {
      fx.current?.play('rocks', [CHARGE_MS]);
      fx.current?.play('word', ['ゴゴゴ', 0.86, 0.27, 56, true, CHARGE_MS - 100]);
      fx.current?.play('word', ['ゴゴゴ', 0.14, 0.55, 56, true, CHARGE_MS - 100]);
    }, 80);
    for (const t of [300, 900, 1400, 1800, 2150])
      later(() => {
        fx.current?.play('bolts', [260, 0.5, 0.45, 190]);
        quake(0.7);
      }, t);
    later(() => {
      setBorn(true);
      fx.current?.play('flash', ['#fff']);
      fx.current?.play('lines', [900, 0.5, 0.45, 110, '#e6d8ff']);
      fx.current?.play('burst', [0.5, 0.45, '#c7a6ff', 70]);
      fx.current?.play('shadows', []);
      quake();
    }, CHARGE_MS);
  }, []);
  const scene = (): StageScene => ({
    aura: { x: 0.5, y: 0.45, power: 1, rate: 0.07, colors: born ? AURA.violet : ['#ffa51f', '#fff0a0'], alpha: 1 },
    from: { power: 0.3 },
  });
  return (
    <Stage fx={fx} scene={scene} shake={shake}>
      {({ h, k }) => (
        <View style={styles.fill}>
          <View style={[styles.at, { top: h * 0.45 - 150 * k }]}>
            <Text style={[styles.title, { color: colors.gold, opacity: born ? 1 : 0 }]}>Level {step.to}</Text>
          </View>
          <View style={[styles.at, { top: h * 0.45 - 64 }]}>
            {born ? (
              <Animated.View style={pop}>
                <RankBadge letter={after.letter} size={128} solid />
              </Animated.View>
            ) : (
              <RankBadge letter={before.letter} size={128} solid />
            )}
          </View>
          <View style={[styles.at, { top: h * 0.45 + 116 * k }]}>
            <Text style={[styles.after, { opacity: born ? 1 : 0 }]}>
              {after.letter !== before.letter
                ? `You are now ${after.letter} rank, ${after.title}`
                : `${after.letter} rank, ${after.title}`}
            </Text>
            <GlowButton label="Continue" onPress={onNext} style={styles.button} />
          </View>
        </View>
      )}
    </Stage>
  );
}

const FUSE_MS = 1300;

/** Both auras fuse into the streak fighter, in the form the duo streak has unlocked. */
function Duo({ step, onNext }: { step: Of<'duo'>; onNext: () => void }) {
  const { fx, calm, later, quake, shake } = useStage();
  const [born, setBorn] = useState(false);
  const pop = usePop(born);
  const form = FORMS[step.form];
  useEffect(() => {
    if (calm) return setBorn(true);
    if (step.members.length) {
      later(() => fx.current?.play('fuse', [FUSE_MS - 60, 0.5, 0.42]), 60);
      later(() => fx.current?.play('bolts', [300, 0.5, 0.42, 120]), 700);
      later(() => fx.current?.play('bolts', [300, 0.5, 0.42, 150]), 1050);
    }
    later(
      () => {
        setBorn(true);
        fx.current?.play('flash', ['#ffe9c2']);
        fx.current?.play('lines', [900, 0.5, 0.42, 130, form.a[1]]);
        fx.current?.play('burst', [0.5, 0.42, form.a[0], 60]);
        quake();
      },
      step.members.length ? FUSE_MS : 300,
    );
  }, [calm]);
  const scene = ({ k }: { k: number }): StageScene =>
    born ? { fighter: { x: 0.5, y: 0.38, r: 66 * k, form: step.form } } : {};
  return (
    <Stage fx={fx} scene={scene} shake={shake}>
      {({ h, k }) =>
        born ? (
          <Animated.View style={[styles.at, { top: h * 0.38 + 118 * k }, pop]}>
            <Text style={styles.days}>
              {step.days} {step.days === 1 ? 'day' : 'days'}
            </Text>
            <Text style={[styles.after, { color: form.h[2] }]}>
              {step.newForm ? `New form: ${form.name}` : `${form.name} form`}
            </Text>
            <Text style={styles.sub}>{step.members.length ? step.members.length === 1 ? `You and ${step.members[0]}, side by side` : 'Your party streak' : 'Your streak'}</Text>
            <GlowButton label="Continue" onPress={onNext} style={styles.button} />
          </Animated.View>
        ) : null
      }
    </Stage>
  );
}

/** A blade slash, and the medals slam into place. */
function NewTrophies({ step, onNext }: { step: Of<'trophies'>; onNext: () => void }) {
  const { fx, later, quake, shake } = useStage();
  const [out, setOut] = useState(false);
  const slam = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    later(() => {
      fx.current?.play('slash', [520]);
      fx.current?.play('word', ['シャキン', 0.5, 0.75, 64]);
    }, 60);
    later(() => {
      setOut(true);
      Animated.timing(slam, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.back(2)),
        useNativeDriver: true,
      }).start();
      fx.current?.play('star', [700, 0.5, 0.42, '#ff8a3d', 0.7]);
      fx.current?.play('burst', [0.5, 0.42, '#ffd166', 50]);
      quake();
    }, 600);
  }, []);
  const size = step.trophies.length > 3 ? 84 : 120;
  return (
    <Stage fx={fx} scene={() => ({})} shake={shake}>
      {() => (
        <View style={styles.center}>
          {out ? (
            <>
              <Text style={[styles.title, { color: colors.gold }]}>
                {step.trophies.length > 1 ? 'Trophies earned' : 'Trophy earned'}
              </Text>
              <Animated.View
                style={[
                  styles.medals,
                  { transform: [{ scale: slam.interpolate({ inputRange: [0, 1], outputRange: [2.4, 1] }) }] },
                ]}
              >
                {step.trophies.map((t) => (
                  <View key={t.id} style={{ alignItems: 'center', width: size + 16 }}>
                    <Image source={MEDALS[t.id]} style={{ width: size, height: size }} />
                    <Text style={styles.medalName}>{t.name}</Text>
                  </View>
                ))}
              </Animated.View>
              <GlowButton label="Continue" onPress={onNext} style={styles.button} />
            </>
          ) : null}
        </View>
      )}
    </Stage>
  );
}

const OUTLINE = { textShadowColor: '#050914', textShadowRadius: 10, textShadowOffset: { width: 0, height: 0 } };

const styles = StyleSheet.create({
  fill: { flex: 1 },
  full: { width: '100%' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  at: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  title: { fontFamily: displayBold, fontSize: 32, textAlign: 'center', marginBottom: 10, ...OUTLINE },
  big: { color: colors.text, fontFamily: displayBold, fontSize: 58, textAlign: 'center' },
  sub: { color: colors.textDim, fontSize: 15, textAlign: 'center', marginBottom: 10, ...OUTLINE },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderTopWidth: 1,
    borderColor: '#1f3a68',
  },
  lineText: { color: colors.text, fontSize: 16 },
  lineValue: { color: colors.text, fontFamily: displayBold, fontSize: 16 },
  after: {
    color: colors.text,
    fontFamily: displayBold,
    fontSize: 21,
    textAlign: 'center',
    marginBottom: 12,
    ...OUTLINE,
  },
  days: { color: colors.text, fontFamily: displayBold, fontSize: 64, textAlign: 'center', ...OUTLINE },
  button: { width: 200, marginTop: 8, backgroundColor: '#0f2547' },
  medals: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginVertical: 18 },
  medalName: { color: colors.text, fontFamily: displayBold, fontSize: 15, textAlign: 'center', marginTop: 6 },
});

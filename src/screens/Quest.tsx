import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Bar, GlowButton, Label, Stepper, SystemWindow } from '../components/ui';
import { ABS_GOAL, PUSHUP_GOAL } from '../config';
import { dayKey, isCleared, lastNDays, parseDay, statsFor, totalsByDay } from '../logic';
import { colors, mono, rankColors } from '../theme';
import { LogEntry } from '../types';
import { AppModel, LogResult } from '../useApp';

const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function RankBadge({ letter, size = 34 }: { letter: string; size?: number }) {
  const c = rankColors[letter] ?? colors.glow;
  return (
    <View style={[styles.badge, { width: size, height: size, borderColor: c, shadowColor: c }]}>
      <Text style={{ color: c, fontWeight: '900', fontSize: size * 0.5, fontFamily: mono, transform: [{ rotate: '-45deg' }] }}>
        {letter}
      </Text>
    </View>
  );
}

function WeekDots({ logs, playerId, color }: { logs: LogEntry[]; playerId: string; color: string }) {
  const days = totalsByDay(logs, playerId);
  const today = dayKey();
  return (
    <View style={styles.dots}>
      {lastNDays(7).map((d) => {
        const t = days.get(d);
        const done = isCleared(t);
        const partial = !!t && !done;
        return (
          <View key={d} style={{ alignItems: 'center' }}>
            <View
              style={[
                styles.dot,
                { borderColor: color },
                done && { backgroundColor: color, shadowColor: color, shadowOpacity: 0.9, shadowRadius: 6 },
                partial && { backgroundColor: 'rgba(127,147,181,0.35)' },
              ]}
            />
            <Text style={[styles.dotLabel, d === today && { color }]}>{DOW[parseDay(d).getDay()]}</Text>
          </View>
        );
      })}
    </View>
  );
}

function Counter({ label, value, setValue, chips }: { label: string; value: number; setValue: (n: number) => void; chips: number[] }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Label>{label}</Label>
      <View style={styles.counterRow}>
        <Stepper value={value} onChange={setValue} min={0} max={500} />
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {chips.map((c) => (
            <Pressable key={c} onPress={() => setValue(c)} style={[styles.quick, value === c && styles.quickActive]}>
              <Text style={[styles.quickText, value === c && { color: colors.bg }]}>{c}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

function ClearedOverlay({ result, onClose }: { result: LogResult | null; onClose: () => void }) {
  const scale = useRef(new Animated.Value(0.6)).current;
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!result) return;
    scale.setValue(0.6);
    fade.setValue(0);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 5, useNativeDriver: true }),
      Animated.timing(fade, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
  }, [result, scale, fade]);
  const leveled = result && result.levelAfter > result.levelBefore;
  return (
    <Modal transparent visible={!!result} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Animated.View style={{ opacity: fade, transform: [{ scale }], width: '100%' }}>
          <SystemWindow title="NOTIFICATION">
            {result?.clearedNow ? (
              <>
                <Text style={styles.overlayBig}>QUEST CLEARED</Text>
                <Text style={styles.overlayLine}>Reward: +50 bonus XP</Text>
                <Text style={styles.overlayLine}>Streak: {result.streak} day{result.streak === 1 ? '' : 's'}</Text>
              </>
            ) : null}
            {leveled ? (
              <>
                <Text style={[styles.overlayBig, { color: colors.gold, marginTop: result?.clearedNow ? 16 : 0 }]}>LEVEL UP!</Text>
                <Text style={styles.overlayLine}>
                  Level {result!.levelBefore} → {result!.levelAfter}
                </Text>
              </>
            ) : null}
            <Text style={[styles.overlayLine, { color: colors.textDim, marginTop: 16 }]}>Tap to continue</Text>
          </SystemWindow>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

function AlertsCard({ app }: { app: AppModel }) {
  if (app.alerts === 'needs-install')
    return (
      <SystemWindow title="INSTALL" accent={colors.gold}>
        <Text style={styles.news}>Add Ascend to your Home Screen</Text>
        <Text style={styles.questSub}>
          In Safari tap the Share button (square with an arrow), then "Add to Home Screen". Open Ascend from the new icon
          to get your daily reminder and rival alerts.
        </Text>
      </SystemWindow>
    );
  if (app.alerts === 'off')
    return (
      <SystemWindow title="NOTIFICATIONS" accent={colors.gold}>
        <Text style={styles.questSub}>Turn on notifications for your daily reminder and rival alerts.</Text>
        <GlowButton label="TURN ON" small color={colors.gold} onPress={app.enableAlerts} />
      </SystemWindow>
    );
  if (app.alerts === 'blocked')
    return (
      <SystemWindow title="NOTIFICATIONS" accent={colors.danger}>
        <Text style={styles.questSub}>
          Notifications are blocked. On iPhone: Settings, Notifications, Ascend, then Allow Notifications.
        </Text>
      </SystemWindow>
    );
  return null;
}

export function Quest({ app }: { app: AppModel }) {
  const profile = app.profile!;
  const me = useMemo(() => statsFor(app.logs, profile.id), [app.logs, profile.id]);
  const rivals = app.group.players.filter((p) => p.id !== profile.id);
  const todayLogs = app.logs.filter((l) => l.day === dayKey());

  const remainingP = Math.max(0, PUSHUP_GOAL - me.today.pushups);
  const remainingA = Math.max(0, ABS_GOAL - me.today.abs);
  const [push, setPush] = useState(remainingP || 10);
  const [abs, setAbs] = useState(remainingA || 15);
  const [result, setResult] = useState<LogResult | null>(null);

  // When today's totals change, prefill what is left of the quest.
  useEffect(() => {
    setPush(remainingP || 10);
    setAbs(remainingA || 15);
  }, [remainingP, remainingA]);

  const cleared = isCleared(me.today);

  const checkIn = () => {
    const r = app.logSet(push, abs);
    if (r && (r.clearedNow || r.levelAfter > r.levelBefore)) setResult(r);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  };

  const date = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={app.syncing} onRefresh={app.sync} tintColor={colors.glow} />}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Label>{date}</Label>
            <Text style={styles.name}>{profile.name}</Text>
            <Text style={styles.level}>
              Lv. {me.level} · {me.rank.title}
            </Text>
          </View>
          <RankBadge letter={me.rank.letter} size={46} />
        </View>

        <AlertsCard app={app} />

        {app.news ? (
          <Pressable onPress={app.clearNews}>
            <SystemWindow accent={colors.rival}>
              <Text style={styles.news}>⚔ {app.news}</Text>
            </SystemWindow>
          </Pressable>
        ) : null}

        <SystemWindow title="DAILY QUEST" accent={cleared ? colors.success : colors.glow}>
          <Text style={styles.questSub}>Strength Training · resets at midnight</Text>
          <View style={styles.goalRow}>
            <Text style={styles.goalName}>Pushups</Text>
            <Text style={styles.goalCount}>
              [{me.today.pushups}/{PUSHUP_GOAL}]
            </Text>
          </View>
          <Bar value={me.today.pushups} max={PUSHUP_GOAL} color={me.today.pushups >= PUSHUP_GOAL ? colors.success : colors.glow} />
          <View style={[styles.goalRow, { marginTop: 14 }]}>
            <Text style={styles.goalName}>{profile.abExercise}</Text>
            <Text style={styles.goalCount}>
              [{me.today.abs}/{ABS_GOAL}]
            </Text>
          </View>
          <Bar value={me.today.abs} max={ABS_GOAL} color={me.today.abs >= ABS_GOAL ? colors.success : colors.glow} />
          <Text style={[styles.status, { color: cleared ? colors.success : colors.textDim }]}>
            {cleared ? '✓ QUEST CLEARED · extra reps still earn XP' : 'STATUS: IN PROGRESS'}
          </Text>
        </SystemWindow>

        <SystemWindow title="CHECK IN">
          <Counter label="Pushups this set" value={push} setValue={setPush} chips={[10, 20, 30]} />
          <Counter label={`${profile.abExercise} this set`} value={abs} setValue={setAbs} chips={[15, 30, 50]} />
          <GlowButton label="LOG SET" onPress={checkIn} disabled={push + abs === 0} />
          {todayLogs.length > 0 ? (
            <Pressable onPress={app.undoLast} style={{ marginTop: 12, alignSelf: 'center' }}>
              <Text style={styles.undo}>
                Undo last set ({todayLogs[todayLogs.length - 1].pushups} + {todayLogs[todayLogs.length - 1].abs})
              </Text>
            </Pressable>
          ) : null}
        </SystemWindow>

        <SystemWindow title="YOUR WEEK">
          <WeekDots logs={app.logs} playerId={profile.id} color={colors.glow} />
          <Text style={styles.streak}>
            🔥 {me.streak} day streak · best {me.best}
          </Text>
        </SystemWindow>

        {rivals.map((r) => {
          const s = statsFor(app.group.logs, r.id);
          const done = isCleared(s.today);
          return (
            <SystemWindow key={r.id} title="RIVAL" accent={colors.rival}>
              <View style={styles.header}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { fontSize: 20 }]}>{r.name}</Text>
                  <Text style={styles.level}>
                    Lv. {s.level} · {s.rank.title} · 🔥 {s.streak}
                  </Text>
                </View>
                <RankBadge letter={s.rank.letter} />
              </View>
              <View style={styles.goalRow}>
                <Text style={styles.goalNameSmall}>Pushups</Text>
                <Text style={styles.goalCountSmall}>
                  {s.today.pushups}/{PUSHUP_GOAL}
                </Text>
              </View>
              <Bar value={s.today.pushups} max={PUSHUP_GOAL} color={colors.rival} height={6} />
              <View style={[styles.goalRow, { marginTop: 8 }]}>
                <Text style={styles.goalNameSmall}>{r.abExercise}</Text>
                <Text style={styles.goalCountSmall}>
                  {s.today.abs}/{ABS_GOAL}
                </Text>
              </View>
              <Bar value={s.today.abs} max={ABS_GOAL} color={colors.rival} height={6} />
              <Text style={[styles.status, { color: done ? colors.success : colors.textDim }]}>
                {done ? '✓ CLEARED TODAY' : 'Not cleared yet'}
              </Text>
              <WeekDots logs={app.group.logs} playerId={r.id} color={colors.rival} />
            </SystemWindow>
          );
        })}

        {profile.groupCode && rivals.length === 0 ? (
          <SystemWindow title="RIVAL" accent={colors.rival}>
            <Text style={styles.news}>Waiting for your friend to join.</Text>
            <Text style={styles.questSub}>Send them this code. They choose "Join with code" when they open the app.</Text>
            <Text style={styles.code}>{profile.groupCode}</Text>
          </SystemWindow>
        ) : null}

        {app.syncError ? <Text style={styles.syncErr}>Sync paused: {app.syncError}. Pull down to retry.</Text> : null}
      </ScrollView>
      <ClearedOverlay result={result} onClose={() => setResult(null)} />
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  name: { color: colors.text, fontSize: 26, fontWeight: '800', marginTop: 4 },
  level: { color: colors.glow, fontFamily: mono, fontSize: 13, marginTop: 2 },
  badge: {
    borderWidth: 2,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.9,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
    transform: [{ rotate: '45deg' }],
  },
  questSub: { color: colors.textDim, fontSize: 13, marginBottom: 14 },
  goalRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  goalName: { color: colors.text, fontSize: 17, fontWeight: '600' },
  goalCount: { color: colors.glow, fontFamily: mono, fontSize: 16 },
  goalNameSmall: { color: colors.text, fontSize: 14 },
  goalCountSmall: { color: colors.rival, fontFamily: mono, fontSize: 13 },
  status: { fontFamily: mono, fontSize: 12, letterSpacing: 1, marginTop: 14, textAlign: 'center' },
  counterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  quick: { borderWidth: 1, borderColor: colors.panelEdge, borderRadius: 4, paddingVertical: 8, paddingHorizontal: 10 },
  quickActive: { backgroundColor: colors.glow, borderColor: colors.glow },
  quickText: { color: colors.glow, fontFamily: mono, fontSize: 14 },
  undo: { color: colors.textDim, fontSize: 13, textDecorationLine: 'underline' },
  dots: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5 },
  dotLabel: { color: colors.textDim, fontSize: 11, marginTop: 4, fontFamily: mono },
  streak: { color: colors.text, textAlign: 'center', marginTop: 14, fontSize: 15 },
  news: { color: colors.text, fontSize: 16, fontWeight: '600', marginBottom: 4 },
  code: { color: colors.rival, fontFamily: mono, fontSize: 34, letterSpacing: 10, textAlign: 'center', marginTop: 6 },
  syncErr: { color: colors.danger, textAlign: 'center', fontSize: 12 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', padding: 24 },
  overlayBig: { color: colors.success, fontFamily: mono, fontSize: 28, fontWeight: '900', textAlign: 'center', letterSpacing: 3 },
  overlayLine: { color: colors.text, textAlign: 'center', fontSize: 16, marginTop: 6 },
});

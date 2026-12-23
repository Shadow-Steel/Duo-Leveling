import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import {
  Animated,
  Linking,
  Platform,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ring } from '../components/Ring';
import { Bar, GlowButton, Label, Stepper, SystemWindow } from '../components/ui';
import { ABS_GOAL, PUSHUP_GOAL } from '../config';
import {
  DayTotal,
  daysOf,
  dayKey,
  isCleared,
  addDays,
  weekStart,
  parseDay,
  statsFor,
  statsFromState,
  totalsByDay,
} from '../logic';
import { clearedDaysOf, clearedFromState, countBetween, leadLine, seasonFor } from '../season';
import { extraText } from '../extras';
import { needsHomeScreenInstall } from '../notifications';
import { prettyCode } from '../ids';
import { ntfyAppLink, ntfyWebLink } from '../relay';
import { colors, mono, rankColors } from '../theme';
import { AppModel, LogResult } from '../useApp';

const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function timeAgo(iso: string) {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (mins < 2) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
}

export function RankBadge({ letter, size = 34 }: { letter: string; size?: number }) {
  const c = rankColors[letter] ?? colors.glow;
  return (
    <View style={[styles.badge, { width: size, height: size, borderColor: c, shadowColor: c }]}>
      <Text
        style={{
          color: c,
          fontWeight: '900',
          fontSize: size * 0.5,
          fontFamily: mono,
          transform: [{ rotate: '-45deg' }],
        }}
      >
        {letter}
      </Text>
    </View>
  );
}

function WeekDots({ days, color }: { days: Map<string, DayTotal>; color: string }) {
  const today = dayKey();
  return (
    <View style={styles.dots}>
      {[0, 1, 2, 3, 4, 5, 6]
        .map((i) => addDays(weekStart(today), i))
        .map((d) => {
          const t = days.get(d);
          const future = d > today;
          const done = isCleared(t);
          const partial = !!t && !done;
          return (
            <View key={d} style={{ alignItems: 'center', opacity: future ? 0.35 : 1 }}>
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

function Counter({
  label,
  value,
  setValue,
  chips,
}: {
  label: string;
  value: number;
  setValue: (n: number) => void;
  chips: number[];
}) {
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

export function ClearedOverlay({ result, onClose }: { result: LogResult | null; onClose: () => void }) {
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
                <Text style={styles.overlayBig}>{result.late ? 'YESTERDAY RECOVERED' : 'QUEST CLEARED'}</Text>
                <Text style={styles.overlayLine}>Reward: +50 bonus XP</Text>
                <Text style={styles.overlayLine}>
                  Streak: {result.streak} day{result.streak === 1 ? '' : 's'}
                </Text>
              </>
            ) : null}
            {leveled ? (
              <>
                <Text style={[styles.overlayBig, { color: colors.gold, marginTop: result?.clearedNow ? 16 : 0 }]}>
                  LEVEL UP!
                </Text>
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
  const [copied, setCopied] = useState(false);
  if (needsHomeScreenInstall())
    return (
      <SystemWindow title="INSTALL" accent={colors.gold}>
        <Text style={styles.news}>Add Duo Leveling to your Home Screen</Text>
        <Text style={styles.questSub}>
          In Safari tap the Share button (square with an arrow), then "Add to Home Screen". Then open Duo Leveling from
          the new icon. This keeps your progress safe.
        </Text>
      </SystemWindow>
    );
  const p = app.profile!;
  if (p.alertsSetUp || !app.myTopic) return null;
  const topic = app.myTopic;
  return (
    <SystemWindow title="ALERTS" accent={colors.gold}>
      <Text style={styles.news}>Get your alerts with ntfy</Text>
      <Text style={styles.questSub}>
        {p.groupCode ? 'Rival alerts' : 'Alerts'}
        {Platform.OS === 'web' ? ' and your daily reminder' : ''} arrive through the free ntfy app (no sign-up). Install
        "ntfy" from the Play Store or App Store, then tap the button below. On iPhone you can instead use ntfy's web app
        added to your Home Screen.
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
        <GlowButton
          label="NTFY APP"
          small
          color={colors.gold}
          onPress={() => Linking.openURL(ntfyAppLink(topic))}
          style={{ flex: 1 }}
        />
        <GlowButton
          label="NTFY WEB"
          small
          outline
          color={colors.gold}
          onPress={() => Linking.openURL(ntfyWebLink(topic))}
          style={{ flex: 1 }}
        />
      </View>
      <Pressable
        onPress={() => {
          Clipboard.setStringAsync(topic);
          setCopied(true);
        }}
      >
        <Text style={styles.topic}>
          {copied ? 'Copied: ' : 'Your topic (tap to copy): '}
          {topic}
        </Text>
      </Pressable>
      <GlowButton
        label="DONE, I'M SUBSCRIBED"
        small
        outline
        onPress={() => app.updateProfile({ alertsSetUp: true })}
        style={{ marginTop: 10 }}
      />
    </SystemWindow>
  );
}

/** The headline: which day it is, how many are cleared, and who is in front. */
function SeasonCard({ app }: { app: AppModel }) {
  const { today, logs, group } = app;
  const id = app.profile!.id;
  const season = useMemo(() => seasonFor(today), [today]);
  const mine = useMemo(() => clearedDaysOf(totalsByDay(logs, id)), [logs, id]);
  const cleared = countBetween(mine, season.first, season.last);
  const leads = useMemo(
    () =>
      group.players.map((r) =>
        season.warmup
          ? leadLine(mine.size, r.tot.c, r.name)
          : leadLine(cleared, countBetween(clearedFromState(r), season.first, season.last), r.name),
      ),
    [group.players, season, mine, cleared],
  );
  return (
    <SystemWindow>
      <View style={styles.season}>
        <Ring value={season.warmup ? 0 : cleared} max={season.length}>
          <Text style={styles.ringBig}>{season.warmup ? season.startsIn : cleared}</Text>
          <Text style={styles.ringSmall}>{season.warmup ? 'to go' : 'cleared'}</Text>
        </Ring>
        <View style={{ flex: 1 }}>
          <Label>{season.warmup ? 'Warm-up' : `Season ${season.year}`}</Label>
          <Text style={styles.seasonDay}>
            {season.warmup
              ? `Season starts in ${season.startsIn} day${season.startsIn === 1 ? '' : 's'}`
              : `Day ${season.day} of ${season.length}`}
          </Text>
          {leads.map((line, i) => (
            <Text key={i} style={styles.lead}>
              {line}
            </Text>
          ))}
        </View>
      </View>
    </SystemWindow>
  );
}

export function Quest({ app }: { app: AppModel }) {
  const profile = app.profile!;
  const { today } = app;
  const me = useMemo(
    () => statsFor(app.logs, profile.id, today, app.extras),
    [app.logs, app.extras, profile.id, today],
  );
  const rivals = app.group.players;

  // Yesterday can be filled in late, as long as this player had already started by then.
  const yesterday = addDays(today, -1);
  const yTotal = useMemo(() => totalsByDay(app.logs, profile.id).get(yesterday), [app.logs, profile.id, yesterday]);
  const lateLogs = app.logs.filter((l) => l.day === yesterday && l.late);
  const canLogLate = dayKey(new Date(profile.createdAt)) <= yesterday && (!isCleared(yTotal) || lateLogs.length > 0);
  const [wantLate, setWantLate] = useState(false);
  const late = wantLate && canLogLate;
  useEffect(() => setWantLate(false), [today]);

  const target = (late ? yTotal : me.today) ?? { pushups: 0, abs: 0 };
  const undoable = late ? lateLogs : app.logs.filter((l) => l.day === today && !l.late);
  const lastSet = undoable[undoable.length - 1];
  const remainingP = Math.max(0, PUSHUP_GOAL - target.pushups);
  const remainingA = Math.max(0, ABS_GOAL - target.abs);
  const [push, setPush] = useState(remainingP || 10);
  const [abs, setAbs] = useState(remainingA || 15);
  const [result, setResult] = useState<LogResult | null>(null);

  // When the totals change, prefill what is left of the quest.
  useEffect(() => {
    setPush(remainingP || 10);
    setAbs(remainingA || 15);
  }, [remainingP, remainingA, late]);

  const cleared = isCleared(me.today);

  const checkIn = () => {
    const r = app.logSet(push, abs, late);
    if (r?.clearedNow && late) setWantLate(false);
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

        <SeasonCard app={app} />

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
          <Bar
            value={me.today.pushups}
            max={PUSHUP_GOAL}
            color={me.today.pushups >= PUSHUP_GOAL ? colors.success : colors.glow}
          />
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

        <SystemWindow title="CHECK IN" accent={late ? colors.gold : colors.glow}>
          {canLogLate ? (
            <View style={{ marginBottom: 14 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <GlowButton
                  label="TODAY"
                  small
                  outline={late}
                  onPress={() => setWantLate(false)}
                  style={{ flex: 1, ...(late ? {} : { backgroundColor: 'rgba(79,195,255,0.30)' }) }}
                />
                <GlowButton
                  label="YESTERDAY"
                  small
                  outline={!late}
                  color={colors.gold}
                  onPress={() => setWantLate(true)}
                  style={{ flex: 1, ...(late ? { backgroundColor: 'rgba(255,209,102,0.30)' } : {}) }}
                />
              </View>
              <Text style={styles.lateNote}>
                {late
                  ? `Yesterday so far: ${target.pushups}/${PUSHUP_GOAL} pushups, ${target.abs}/${ABS_GOAL} ab reps. Your rival will see it was logged late.`
                  : isCleared(yTotal)
                    ? 'Yesterday was logged late.'
                    : 'Did you train yesterday but forget to check in? You can still log it today.'}
              </Text>
            </View>
          ) : null}
          <Counter label="Pushups this set" value={push} setValue={setPush} chips={[10, 20, 30]} />
          <Counter label={`${profile.abExercise} this set`} value={abs} setValue={setAbs} chips={[15, 30, 50]} />
          <GlowButton label={late ? 'LOG FOR YESTERDAY' : 'LOG SET'} onPress={checkIn} disabled={push + abs === 0} />
          {lastSet ? (
            <Pressable onPress={() => app.undoLast(late)} style={{ marginTop: 12, alignSelf: 'center' }}>
              <Text style={styles.undo}>
                Undo last set ({lastSet.pushups} + {lastSet.abs})
              </Text>
            </Pressable>
          ) : null}
        </SystemWindow>

        <SystemWindow title="YOUR WEEK">
          <WeekDots days={totalsByDay(app.logs, profile.id)} color={colors.glow} />
          <Text style={styles.streak}>
            🔥 {me.streak} day streak · best {me.best}
          </Text>
        </SystemWindow>

        {rivals.map((r) => {
          const s = statsFromState(r, today);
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
                <Text style={styles.goalNameSmall}>{r.ab}</Text>
                <Text style={styles.goalCountSmall}>
                  {s.today.abs}/{ABS_GOAL}
                </Text>
              </View>
              <Bar value={s.today.abs} max={ABS_GOAL} color={colors.rival} height={6} />
              <Text style={[styles.status, { color: done ? colors.success : colors.textDim }]}>
                {done ? '✓ CLEARED TODAY' : 'Not cleared yet'}
              </Text>
              {r.late?.includes(yesterday) ? <Text style={styles.lateTag}>Yesterday was logged late</Text> : null}
              {r.extras?.[today] ? (
                <Text style={styles.also}>Also today: {r.extras[today].map(extraText).join(', ')}</Text>
              ) : null}
              {r.notes?.[today] ? <Text style={styles.also}>“{r.notes[today]}”</Text> : null}
              <WeekDots days={daysOf(r)} color={colors.rival} />
              <Text style={styles.seen}>Last update {timeAgo(r.at)}</Text>
            </SystemWindow>
          );
        })}

        {profile.groupCode && rivals.length === 0 ? (
          <SystemWindow title="RIVAL" accent={colors.rival}>
            <Text style={styles.news}>Waiting for your friend to join.</Text>
            <Text style={styles.questSub}>
              Send them this code. They choose "Join with code" when they open the app.
            </Text>
            <Text style={styles.code}>{prettyCode(profile.groupCode)}</Text>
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
  season: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  seasonDay: { color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 4 },
  lead: { color: colors.rival, fontSize: 14, fontWeight: '600', marginTop: 4 },
  ringBig: { color: colors.text, fontSize: 28, fontWeight: '800' },
  ringSmall: { color: colors.textDim, fontFamily: mono, fontSize: 10 },
  lateNote: { color: colors.textDim, fontSize: 12, lineHeight: 17, marginTop: 8 },
  also: { color: colors.text, fontSize: 13, lineHeight: 18, marginTop: 8 },
  lateTag: { color: colors.gold, fontSize: 12, textAlign: 'center', marginTop: 4 },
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
  code: { color: colors.rival, fontFamily: mono, fontSize: 26, letterSpacing: 4, textAlign: 'center', marginTop: 6 },
  topic: { color: colors.textDim, fontFamily: mono, fontSize: 11 },
  seen: { color: colors.textDim, fontSize: 11, textAlign: 'right', marginTop: 8 },
  syncErr: { color: colors.danger, textAlign: 'center', fontSize: 12 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', padding: 24 },
  overlayBig: {
    color: colors.success,
    fontFamily: mono,
    fontSize: 28,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 3,
  },
  overlayLine: { color: colors.text, textAlign: 'center', fontSize: 16, marginTop: 6 },
});

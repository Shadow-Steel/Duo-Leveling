import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ring } from '../components/Ring';
import { DuelCard } from '../components/Duel';
import { Workouts } from '../components/Workouts';
import { Bar, GlowButton, Label, RankBadge, Stepper, SystemWindow } from '../components/ui';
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
import { colors, display, displayBold } from '../theme';
import { FORMS } from '../fx/engine';
import { FxView } from '../fx/FxView';
import { useFlow } from '../flow/context';
import { AppModel } from '../useApp';

const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function timeAgo(iso: string) {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (mins < 2) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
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

function AlertsCard({ app }: { app: AppModel }) {
  const [copied, setCopied] = useState(false);
  if (needsHomeScreenInstall())
    return (
      <SystemWindow title="Install" accent={colors.gold}>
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
    <SystemWindow title="Alerts" accent={colors.gold}>
      <Text style={styles.news}>Get your alerts with ntfy</Text>
      <Text style={styles.questSub}>
        {p.groupCode ? 'Rival alerts' : 'Alerts'}
        {Platform.OS === 'web' ? ' and your daily reminder' : ''} arrive through the free ntfy app (no sign-up). Install
        "ntfy" from the Play Store or App Store, then tap the button below. On iPhone you can instead use ntfy's web app
        added to your Home Screen.
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
        <GlowButton
          label="ntfy app"
          small
          color={colors.gold}
          onPress={() => Linking.openURL(ntfyAppLink(topic))}
          style={{ flex: 1 }}
        />
        <GlowButton
          label="ntfy web"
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
        label="Done, I'm subscribed"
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

/** Rank, level and the streak fighter, who sleeps until both players have cleared the day. */
function PlayerHeader({ name }: { name: string }) {
  const { me, duo, rival, covered } = useFlow();
  return (
    <View style={styles.header}>
      <RankBadge letter={me.rank.letter} size={46} />
      <View style={{ flex: 1, marginHorizontal: 10 }}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.level}>
          Level {me.level}, {me.rank.title}
        </Text>
        <Bar value={me.xpIntoLevel} max={me.xpForNext} height={6} />
      </View>
      <View style={styles.fighterBox}>
        {covered ? (
          <View style={styles.fighter} />
        ) : (
          <FxView
            scene={{ type: 'fighter', form: duo.form, awake: duo.today }}
            style={styles.fighter}
            label={`${rival ? 'Duo streak' : 'Streak'} ${duo.days} days, ${FORMS[duo.form].name} form${duo.today ? '' : ', asleep'}`}
          />
        )}
        <Text style={[styles.fighterDays, duo.today && { color: colors.gold }]}>{duo.days}</Text>
      </View>
    </View>
  );
}

function QuestCard({ app }: { app: AppModel }) {
  const { me, train, covered, celebrate } = useFlow();
  const { today } = app;
  const profile = app.profile!;
  const [open, setOpen] = useState(false);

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

  // When the totals change, prefill what is left of the quest.
  useEffect(() => {
    setPush(remainingP || 10);
    setAbs(remainingA || 15);
  }, [remainingP, remainingA, late]);

  const cleared = isCleared(me.today);
  const count = (n: number, goal: number) => `${n} / ${goal}`;

  const save = () => {
    const r = app.logSet(push, abs, late);
    if (!r) return;
    if (r.clearedNow) {
      setWantLate(false);
      setOpen(false);
    } else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    celebrate(r);
  };

  return (
    <SystemWindow title="Daily quest">
      {covered ? (
        <View style={styles.trails} />
      ) : (
        <FxView
          scene={{ type: 'quest', push: me.today.pushups / PUSHUP_GOAL, abs: me.today.abs / ABS_GOAL }}
          style={styles.trails}
          label="Pushups shown as a trail of water, ab reps as a trail of flame"
        />
      )}
      <View style={styles.counts}>
        <View>
          <Text style={styles.count}>{count(me.today.pushups, PUSHUP_GOAL)}</Text>
          <Text style={[styles.countName, { color: colors.glow }]}>Pushups</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.count}>{count(me.today.abs, ABS_GOAL)}</Text>
          <Text style={[styles.countName, { color: colors.fire }]}>{profile.abExercise}</Text>
        </View>
      </View>
      <GlowButton label={cleared ? 'Train more' : 'Start quest'} solid onPress={train} style={{ marginTop: 14 }} />
      <Pressable onPress={() => setOpen(!open)} style={styles.link} accessibilityRole="button">
        <Text style={styles.linkText}>{open ? 'Close quick log' : 'Quick log'}</Text>
      </Pressable>
      {!open && canLogLate && !isCleared(yTotal) ? (
        <Text style={styles.lateHint}>Forgot to check in yesterday? Use Quick log to add it.</Text>
      ) : null}
      {open ? (
        <View style={styles.quickLog}>
          {canLogLate ? (
            <View style={{ marginBottom: 14 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <GlowButton label="Today" small solid={!late} onPress={() => setWantLate(false)} style={{ flex: 1 }} />
                <GlowButton
                  label="Yesterday"
                  small
                  solid={late}
                  color={colors.gold}
                  onPress={() => setWantLate(true)}
                  style={{ flex: 1 }}
                />
              </View>
              {late ? (
                <Text style={styles.lateNote}>
                  Yesterday so far: {target.pushups}/{PUSHUP_GOAL} pushups, {target.abs}/{ABS_GOAL} ab reps. Your rival
                  will see it was logged late.
                </Text>
              ) : null}
            </View>
          ) : null}
          <Counter label="Pushups this set" value={push} setValue={setPush} chips={[10, 20, 30]} />
          <Counter label={`${profile.abExercise} this set`} value={abs} setValue={setAbs} chips={[15, 30, 50]} />
          <GlowButton label={late ? 'Save for yesterday' : 'Save set'} onPress={save} disabled={push + abs === 0} />
        </View>
      ) : null}
      {lastSet && (open || !late) ? (
        <Pressable onPress={() => app.undoLast(late)} style={styles.undoBox} accessibilityRole="button">
          <Text style={styles.undo}>
            Undo last set ({lastSet.pushups} + {lastSet.abs})
          </Text>
        </Pressable>
      ) : null}
    </SystemWindow>
  );
}

export function Quest({ app }: { app: AppModel }) {
  const profile = app.profile!;
  const { today } = app;
  const yesterday = addDays(today, -1);
  const { me, myDays, duel, rival, openStatus } = useFlow();
  const rivals = app.group.players;

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={app.syncing} onRefresh={app.sync} tintColor={colors.glow} />}
      >
        <PlayerHeader name={profile.name} />

        <AlertsCard app={app} />

        {app.news ? (
          <Pressable onPress={app.clearNews}>
            <SystemWindow accent={colors.rival}>
              <Text style={styles.news}>{app.news}</Text>
            </SystemWindow>
          </Pressable>
        ) : null}

        <QuestCard app={app} />

        {duel && rival ? <DuelCard duel={duel} rival={rival.name} onPress={openStatus} /> : null}

        <Workouts app={app} day={today} />

        {rivals.map((r) => {
          const s = statsFromState(r, today);
          const done = isCleared(s.today);
          return (
            <SystemWindow key={r.id} title="Rival" accent={colors.rival}>
              <View style={styles.header}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { fontSize: 20 }]}>{r.name}</Text>
                  <Text style={styles.level}>
                    Level {s.level}, {s.rank.title}. {s.streak} day streak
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
                {done ? 'Cleared today' : 'Not cleared yet'}
              </Text>
              {r.late?.includes(yesterday) ? <Text style={styles.lateTag}>Yesterday was logged late</Text> : null}
              {r.extras?.[today] ? (
                <Text style={styles.also}>
                  {['Extra workouts today', ...r.extras[today].map(extraText)].join('\n')}
                </Text>
              ) : null}
              {r.notes?.[today] ? <Text style={styles.also}>“{r.notes[today]}”</Text> : null}
              <WeekDots days={daysOf(r)} color={colors.rival} />
              <Text style={styles.seen}>Last update {timeAgo(r.at)}</Text>
            </SystemWindow>
          );
        })}

        {profile.groupCode && rivals.length === 0 ? (
          <SystemWindow title="Rival" accent={colors.rival}>
            <Text style={styles.news}>Waiting for your friend to join.</Text>
            <Text style={styles.questSub}>
              Send them this code. They choose "Join with code" when they open the app.
            </Text>
            <Text style={styles.code}>{prettyCode(profile.groupCode)}</Text>
          </SystemWindow>
        ) : null}

        <SystemWindow title="Your week">
          <WeekDots days={myDays} color={colors.glow} />
          <Text style={styles.streak}>
            {me.streak} day streak, best {me.best}
          </Text>
        </SystemWindow>

        <SeasonCard app={app} />

        {app.syncError ? <Text style={styles.syncErr}>Sync paused: {app.syncError}. Pull down to retry.</Text> : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  name: { color: colors.text, fontFamily: displayBold, fontSize: 23 },
  level: { color: colors.textDim, fontSize: 14, marginTop: 1, marginBottom: 7 },
  // The drawing has room for the aura, so it reaches past its place in the row.
  fighterBox: { width: 52, height: 78, alignItems: 'center', justifyContent: 'flex-end' },
  fighter: { position: 'absolute', width: 80, height: 88, bottom: 13 },
  fighterDays: { color: colors.textDim, fontFamily: displayBold, fontSize: 16, lineHeight: 18 },
  trails: { height: 252, marginHorizontal: -16, marginTop: -26, marginBottom: -4 },
  counts: { flexDirection: 'row', justifyContent: 'space-between' },
  count: { color: colors.text, fontFamily: displayBold, fontSize: 26 },
  countName: { fontSize: 14 },
  link: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 24, marginTop: 4 },
  linkText: { color: colors.glow, fontFamily: display, fontSize: 16 },
  lateHint: { color: colors.textDim, fontSize: 13, textAlign: 'center' },
  quickLog: { borderTopWidth: 1, borderColor: '#1f3a68', paddingTop: 16, marginTop: 4 },
  undoBox: { alignSelf: 'center', minHeight: 44, justifyContent: 'center' },
  season: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  seasonDay: { color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 4 },
  lead: { color: colors.rival, fontSize: 14, fontWeight: '600', marginTop: 4 },
  ringBig: { color: colors.text, fontSize: 28, fontWeight: '800' },
  ringSmall: { color: colors.textDim, fontFamily: display, fontSize: 10 },
  lateNote: { color: colors.textDim, fontSize: 12, lineHeight: 17, marginTop: 8 },
  also: { color: colors.text, fontSize: 13, lineHeight: 18, marginTop: 8 },
  lateTag: { color: colors.gold, fontSize: 12, textAlign: 'center', marginTop: 4 },
  questSub: { color: colors.textDim, fontSize: 13, marginBottom: 14 },
  goalRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  goalName: { color: colors.text, fontSize: 17, fontWeight: '600' },
  goalCount: { color: colors.glow, fontFamily: display, fontSize: 16 },
  goalNameSmall: { color: colors.text, fontSize: 14 },
  goalCountSmall: { color: colors.rival, fontFamily: display, fontSize: 13 },
  status: { fontFamily: display, fontSize: 12, letterSpacing: 1, marginTop: 14, textAlign: 'center' },
  counterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  quick: { borderWidth: 1, borderColor: colors.panelEdge, borderRadius: 4, paddingVertical: 8, paddingHorizontal: 10 },
  quickActive: { backgroundColor: colors.glow, borderColor: colors.glow },
  quickText: { color: colors.glow, fontFamily: display, fontSize: 14 },
  undo: { color: colors.textDim, fontSize: 13, textDecorationLine: 'underline' },
  dots: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5 },
  dotLabel: { color: colors.textDim, fontSize: 11, marginTop: 4, fontFamily: display },
  streak: { color: colors.text, textAlign: 'center', marginTop: 14, fontSize: 15 },
  news: { color: colors.text, fontSize: 16, fontWeight: '600', marginBottom: 4 },
  code: { color: colors.rival, fontFamily: display, fontSize: 26, letterSpacing: 4, textAlign: 'center', marginTop: 6 },
  topic: { color: colors.textDim, fontFamily: display, fontSize: 11 },
  seen: { color: colors.textDim, fontSize: 11, textAlign: 'right', marginTop: 8 },
  syncErr: { color: colors.danger, textAlign: 'center', fontSize: 12 },
});

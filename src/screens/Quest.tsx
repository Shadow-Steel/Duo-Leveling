import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ring } from '../components/Ring';
import { DuelCard, LeagueCard } from '../components/Duel';
import { Workouts } from '../components/Workouts';
import { Bar, GlowButton, Label, RankBadge, Stepper, SystemWindow, WeekDots } from '../components/ui';
import { PartyCard } from '../components/Party';
import { PushCard } from '../components/PushCard';
import { needsRest, swapFor } from '../coach/injury';
import { ABS_GOAL, PUSHUP_GOAL } from '../config';
import { addDays, dayKey, isCleared, totalsByDay } from '../logic';
import { clearedDaysOf, clearedFromState, countBetween, leadLine, seasonFor } from '../season';
import { needsHomeScreenInstall } from '../notifications';
import { ntfyAppLink } from '../relay';
import { colors, display, displayBold } from '../theme';
import { FORMS } from '../fx/engine';
import { FxView } from '../fx/FxView';
import { useFlow } from '../flow/context';
import { AppModel } from '../useApp';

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
  if (Platform.OS === 'web') return <PushCard app={app} />;
  const p = app.profile!;
  if (p.alertsSetUp || !app.myTopic) return null;
  const topic = app.myTopic;
  return (
    <SystemWindow title="Alerts" accent={colors.gold}>
      <Text style={styles.news}>Get your party alerts with ntfy</Text>
      <Text style={styles.questSub}>
        Party alerts arrive through the free ntfy app (no sign-up). Install "ntfy" from the Play Store, then tap the
        button below. Your daily reminder comes from this app itself.
      </Text>
      <GlowButton label="Open ntfy" small color={colors.gold} onPress={() => Linking.openURL(ntfyAppLink(topic))} />
      <Pressable
        onPress={() => {
          Clipboard.setStringAsync(topic);
          setCopied(true);
        }}
        style={{ marginTop: 10 }}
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
  const lead = useMemo(() => {
    const count = season.warmup ? mine.size : cleared;
    // The strongest of the others, so the line stays useful in a big party.
    const best = group.players
      .map((r) => ({
        name: r.name,
        n: season.warmup ? r.tot.c : countBetween(clearedFromState(r), season.first, season.last),
      }))
      .sort((a, b) => b.n - a.n)[0];
    return best && leadLine(count, best.n, best.name);
  }, [group.players, season, mine, cleared]);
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
          {lead ? <Text style={styles.lead}>{lead}</Text> : null}
        </View>
      </View>
    </SystemWindow>
  );
}

/** Rank, level and the streak fighter, who sleeps until enough of the party has cleared the day. */
function PlayerHeader({ name }: { name: string }) {
  const { me, duo, others, covered } = useFlow();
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
            label={`${others.length ? 'Party streak' : 'Streak'} ${duo.days} days, ${FORMS[duo.form].name} form${duo.today ? '' : ', asleep'}`}
          />
        )}
        <Text style={[styles.fighterDays, duo.today && { color: colors.gold }]}>{duo.days}</Text>
      </View>
    </View>
  );
}

function QuestCard({ app }: { app: AppModel }) {
  const { me, train, covered, celebrate, openCoach } = useFlow();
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
  const resting = needsRest(app.coach.injury);
  const recovery = swapFor(app.coach.injury, profile.abExercise);
  const [upper, core] = recovery ?? ['Pushups', profile.abExercise];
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
    <SystemWindow
      title={resting ? 'Rest day' : recovery ? 'Recovery quest' : 'Daily quest'}
      accent={resting || recovery ? colors.gold : colors.glow}
    >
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
          <Text style={[styles.countName, { color: colors.glow }]}>{upper}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.count}>{count(me.today.abs, ABS_GOAL)}</Text>
          <Text style={[styles.countName, { color: colors.fire }]}>{core}</Text>
        </View>
      </View>
      {resting || recovery ? (
        <Text style={styles.safe}>
          {resting
            ? 'No training on a bad injury. Your streak is paused, so you lose nothing.'
            : `Easier on your ${app.coach.injury!.area.toLowerCase()}, and it still counts. Move slowly and stop if the pain rises.`}
        </Text>
      ) : null}
      {resting ? (
        <GlowButton label="Open the injury guide" onPress={() => openCoach('Injury')} style={{ marginTop: 14 }} />
      ) : (
        <GlowButton label={cleared ? 'Train more' : 'Start quest'} solid onPress={train} style={{ marginTop: 14 }} />
      )}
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
                  Yesterday so far: {target.pushups}/{PUSHUP_GOAL} pushups, {target.abs}/{ABS_GOAL} ab reps. Your
                  party will see it was logged late.
                </Text>
              ) : null}
            </View>
          ) : null}
          <Counter label={`${late ? 'Pushups' : upper} this set`} value={push} setValue={setPush} chips={[10, 20, 30]} />
          <Counter label={`${late ? profile.abExercise : core} this set`} value={abs} setValue={setAbs} chips={[15, 30, 50]} />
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
  const { me, myDays, duel, rival, league, openStatus } = useFlow();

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

        <PartyCard app={app} />

        {!duel || !rival ? null : league.length > 2 ? (
          <LeagueCard league={league} me={profile.id} duel={duel} rival={rival.name} onPress={openStatus} />
        ) : (
          <DuelCard duel={duel} rival={rival.name} onPress={openStatus} />
        )}

        <Workouts app={app} day={today} />

        <SystemWindow title="Your week">
          <WeekDots days={myDays} color={colors.glow} today={today} />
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
  safe: { color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 12 },
  questSub: { color: colors.textDim, fontSize: 13, marginBottom: 14 },
  counterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  quick: { borderWidth: 1, borderColor: colors.panelEdge, borderRadius: 4, paddingVertical: 8, paddingHorizontal: 10 },
  quickActive: { backgroundColor: colors.glow, borderColor: colors.glow },
  quickText: { color: colors.glow, fontFamily: display, fontSize: 14 },
  undo: { color: colors.textDim, fontSize: 13, textDecorationLine: 'underline' },
  streak: { color: colors.text, textAlign: 'center', marginTop: 14, fontSize: 15 },
  news: { color: colors.text, fontSize: 16, fontWeight: '600', marginBottom: 4 },
  topic: { color: colors.textDim, fontFamily: display, fontSize: 11 },
  syncErr: { color: colors.danger, textAlign: 'center', fontSize: 12 },
});

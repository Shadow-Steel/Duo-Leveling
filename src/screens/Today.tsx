import React from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { HabitRing } from '../components/HabitRing';
import { Icon, IconName } from '../components/icons';
import { Card, Cta, IconButton, LinkCard, Page, Section, Tick } from '../components/kit';
import { SessionList } from '../components/moves';
import { PushCard } from '../components/PushCard';
import { QuestCard } from '../components/QuestCard';
import { Bar, RankBadge, SystemWindow } from '../components/ui';
import { Workouts } from '../components/Workouts';
import { needsRest } from '../coach/injury';
import type { HabitDay, Level } from '../fit/data';
import { setHabit } from '../fit/edit';
import { LONG_DAYS, placeOf, weekday } from '../fit/week';
import { useFlow } from '../flow/context';
import { usePlan } from '../flow/usePlan';
import { FORMS } from '../fx/engine';
import { FxView } from '../fx/FxView';
import { needsHomeScreenInstall } from '../notifications';
import { colors, display, displayBold } from '../theme';
import type { AppModel } from '../useApp';

function AlertsCard({ app }: { app: AppModel }) {
  if (needsHomeScreenInstall())
    return (
      <SystemWindow title="Install" accent={colors.gold}>
        <Text style={s.news}>Add Duo Leveling to your Home Screen</Text>
        <Text style={s.dim}>
          In Safari tap the Share button (square with an arrow), then "Add to Home Screen". Then open Duo Leveling from
          the new icon. This keeps your progress safe.
        </Text>
      </SystemWindow>
    );
  return <PushCard app={app} />;
}

/** Rank, level and the streak fighter, who sleeps until enough of the party has cleared the day. */
function Header({ today }: { today: string }) {
  const { me, duo, others, covered, open } = useFlow();
  return (
    <>
      <View style={s.top}>
        <View style={{ flex: 1 }}>
          <Text style={s.weekday} accessibilityRole="header">
            {LONG_DAYS[weekday(today)]}
          </Text>
          <Text style={s.dim}>
            {me.streak} day streak, level {me.level}
          </Text>
        </View>
        <IconButton name="chat" label="Coach" onPress={() => open({ kind: 'coach' })} />
        <IconButton name="gear" label="Settings" onPress={() => open({ kind: 'settings' })} />
      </View>
      <View style={s.power}>
        <RankBadge letter={me.rank.letter} size={40} />
        <View style={{ flex: 1 }}>
          <Text style={s.rank} numberOfLines={1}>
            {me.rank.title}
          </Text>
          <Bar value={me.xpIntoLevel} max={me.xpForNext} height={7} />
          <Text style={s.xp}>
            {me.xpForNext - me.xpIntoLevel} XP to level {me.level + 1}
          </Text>
        </View>
        <View style={s.fighterBox}>
          {covered ? (
            <View style={s.fighter} />
          ) : (
            <FxView
              scene={{ type: 'fighter', form: duo.form, awake: duo.today }}
              style={s.fighter}
              label={`${others.length ? 'Party streak' : 'Streak'} ${duo.days} days, ${FORMS[duo.form].name} form${duo.today ? '' : ', asleep'}`}
            />
          )}
          <Text style={[s.fighterDays, duo.today && { color: colors.gold }]}>{duo.days}</Text>
        </View>
      </View>
    </>
  );
}

const FEELING: Record<Level, { title: string; detail: string }> = {
  full: { title: 'You are ready', detail: 'Full session. Enjoy it.' },
  less: { title: 'A shorter session today', detail: 'I took one set off each exercise.' },
  light: { title: 'An easy day today', detail: 'It still counts for your week.' },
};

function SessionCard({ app }: { app: AppModel }) {
  const { open, go, startSession } = useFlow();
  const { fit } = app;
  const { session, done, sets, next, level } = usePlan(app);
  const seeYou = next === undefined ? 'Done.' : `Done. See you ${LONG_DAYS[next]}.`;

  if (needsRest(app.coach.injury))
    return (
      <Card>
        <Text style={s.title}>Rest</Text>
        <Text style={s.dim}>Training sessions wait until your injury has healed.</Text>
        <Cta quiet label="Open the injury guide" onPress={() => open({ kind: 'coach', page: 'Injury' })} />
      </Card>
    );
  if (done && done.name !== session?.name)
    return (
      <Card>
        <View style={s.row}>
          <Text style={[s.title, { flex: 1 }]}>{done.name}</Text>
          <Text style={s.minutes}>{done.amount} min</Text>
        </View>
        <DoneLine text={seeYou} />
      </Card>
    );
  if (!session)
    return (
      <Card>
        <Text style={s.title}>Rest day</Text>
        <Text style={s.dim}>Your quest is all you need today.</Text>
        <Pressable onPress={() => go('plan')} style={s.link} accessibilityRole="button">
          <Text style={s.linkText}>Train anyway</Text>
        </Pressable>
      </Card>
    );
  const forGoal =
    fit.goals.find((g) => g.id === fit.main && (session.kind === 'lift' || g.focus.some((a) => a === session.kind))) ??
    fit.goals.find((g) => session.areas.some((a) => g.focus.includes(a))) ??
    fit.goals[0];
  return (
    <Card>
      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{session.name}</Text>
          <Text style={s.dim}>
            {session.kind === 'lift' ? `${placeOf(fit, session.day).name}. ` : ''}For: {forGoal?.text ?? 'all-round fitness'}
          </Text>
        </View>
        <Text style={s.minutes}>{session.minutes} min</Text>
      </View>
      <View style={{ marginTop: 10 }}>
        <SessionList session={session} fit={fit} sets={sets} />
      </View>
      {done ? (
        <DoneLine text={seeYou} />
      ) : (
        <Cta icon="play" label="Start session" onPress={() => startSession(session.day)} />
      )}
      {!fit.goals.length && !done && level !== 'light' ? (
        <Pressable onPress={() => open({ kind: 'wizard' })} style={s.link} accessibilityRole="button">
          <Text style={s.linkText}>Write your own goal</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

const DoneLine = ({ text }: { text: string }) => (
  <View style={[s.row, { marginTop: 12, gap: 8 }]}>
    <Icon name="ok" size={20} color={colors.success} />
    <Text style={s.done}>{text}</Text>
  </View>
);

type Counted = Exclude<keyof HabitDay, 'own'>;
const HABITS: { key: Counted; name: string; goal: number; most: number; step: number; color: string }[] = [
  { key: 'water', name: 'Water', goal: 8, most: 12, step: 1, color: colors.glow },
  { key: 'protein', name: 'Protein', goal: 3, most: 6, step: 1, color: colors.fire },
  { key: 'sleep', name: 'Sleep', goal: 7, most: 12, step: 1, color: colors.rival },
  { key: 'steps', name: 'Steps', goal: 8000, most: 20000, step: 1000, color: colors.success },
];
const amount = (key: Counted, n: number, goal: number) =>
  key === 'steps' ? n.toLocaleString('en') : `${n} of ${goal}${key === 'sleep' ? ' h' : ''}`;

function Habits({ app }: { app: AppModel }) {
  const { today, fit, setFit } = app;
  const day = fit.habits[today] ?? {};
  const own = day.own ?? [];
  const change = (key: Counted, by: number, most: number) =>
    setFit((f) => {
      const now = f.habits[today]?.[key] ?? 0;
      return setHabit(f, today, { [key]: Math.max(0, Math.min(most, now + by)) });
    });
  return (
    <Card>
      <View style={s.rings}>
        {HABITS.map(({ key, name, goal, most, step, color }) => {
          const n = day[key] ?? 0;
          return (
            <Pressable
              key={key}
              onPress={() => change(key, step, most)}
              onLongPress={() => change(key, -step, most)}
              accessibilityRole="button"
              accessibilityLabel={`Add to ${name}, ${amount(key, n, goal)}`}
              accessibilityHint="Hold to take one away"
              style={({ pressed }) => [s.habit, pressed && { opacity: 0.7 }]}
            >
              <HabitRing share={n / goal} icon={key as IconName} color={color} />
              <Text style={s.habitName}>{name}</Text>
              <Text style={s.habitCount}>{amount(key, n, goal)}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={s.hint}>Tap to add, hold to take away. Water in glasses, protein in meals.</Text>
      {fit.ownHabits.map((h) => (
        <Tick
          key={h.id}
          label={h.text}
          on={own.includes(h.id)}
          onPress={() =>
            setFit((f) => {
              const done = f.habits[today]?.own ?? [];
              return setHabit(f, today, {
                own: done.includes(h.id) ? done.filter((x) => x !== h.id) : [...done, h.id],
              });
            })
          }
        />
      ))}
    </Card>
  );
}

export function Today({ app }: { app: AppModel }) {
  const { open } = useFlow();
  const { level } = usePlan(app);
  const feeling = level && FEELING[level];
  return (
    <Page
      top={<Header today={app.today} />}
      refresh={<RefreshControl refreshing={app.syncing} onRefresh={app.sync} tintColor={colors.glow} />}
    >
      <AlertsCard app={app} />
      {app.news ? (
        <Pressable onPress={app.clearNews} accessibilityRole="button" accessibilityHint="Closes this message">
          <SystemWindow accent={colors.rival}>
            <Text style={s.news}>{app.news}</Text>
          </SystemWindow>
        </Pressable>
      ) : null}
      <QuestCard app={app} />
      <LinkCard
        icon={level === 'full' ? 'ok' : 'chat'}
        title={feeling?.title ?? 'How do you feel?'}
        detail={feeling?.detail ?? "Three taps and I adjust today's session"}
        onPress={() => open({ kind: 'check' })}
      />
      <Section title="Today's session" />
      <SessionCard app={app} />
      <Section title="Habits" action="Add your own" onAction={() => open({ kind: 'habit' })} />
      <Habits app={app} />
      <Workouts app={app} day={app.today} own />
      {app.syncError ? <Text style={s.error}>Sync paused: {app.syncError}. Pull down to retry.</Text> : null}
    </Page>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  weekday: { color: colors.text, fontFamily: display, fontSize: 26, lineHeight: 32 },
  dim: { color: colors.textDim, fontSize: 14, lineHeight: 20 },
  power: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, marginBottom: 2 },
  rank: { color: colors.text, fontFamily: display, fontSize: 15, marginBottom: 6 },
  xp: { color: colors.textDim, fontSize: 13, marginTop: 5 },
  // The drawing has room for the aura, so it reaches past its place in the row.
  fighterBox: { width: 60, height: 78, alignItems: 'center', justifyContent: 'flex-end' },
  fighter: { position: 'absolute', width: 80, height: 88, bottom: 13 },
  fighterDays: { color: colors.textDim, fontFamily: displayBold, fontSize: 16, lineHeight: 18 },
  news: { color: colors.text, fontSize: 16, fontWeight: '600', marginBottom: 4 },
  title: { color: colors.text, fontFamily: display, fontSize: 18, lineHeight: 23 },
  minutes: { color: colors.glow, fontFamily: displayBold, fontSize: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  done: { flex: 1, color: colors.success, fontFamily: display, fontSize: 16 },
  link: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 20, marginTop: 4 },
  linkText: { color: colors.glow, fontFamily: display, fontSize: 16 },
  rings: { flexDirection: 'row', gap: 4 },
  habit: { flex: 1, alignItems: 'center', paddingVertical: 6 },
  habitName: { color: colors.text, fontSize: 13, fontWeight: '500', marginTop: 7 },
  habitCount: { color: colors.textDim, fontSize: 13, marginTop: 1 },
  hint: { color: colors.textDim, fontSize: 13, lineHeight: 18, textAlign: 'center', marginTop: 8, marginBottom: 4 },
  error: { color: colors.danger, textAlign: 'center', fontSize: 13, marginTop: 14 },
});

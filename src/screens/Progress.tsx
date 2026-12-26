import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Card, Cta, IconBox, ListRow, Page, Section, Seg } from '../components/kit';
import type { IconName } from '../components/icons';
import { SeasonCard } from '../components/SeasonCard';
import { Bar, SystemWindow, WeekDots } from '../components/ui';
import { Beats, Nights, WatchChip } from '../components/watch';
import type { Feel } from '../coach/data';
import { MUSCLES, Muscle } from '../fit/exercises';
import { goalShare, stateText } from '../fit/goals';
import { recovery, review, sessionsIn, sessionWeeks, weekToReview } from '../fit/recovery';
import { weekday } from '../fit/week';
import { SheetPage, useFlow } from '../flow/context';
import { usePlan } from '../flow/usePlan';
import { FxView } from '../fx/FxView';
import { addDays, isCleared, weekStart } from '../logic';
import { colors, display } from '../theme';
import type { AppModel } from '../useApp';
import { CARDIO_GOAL, cardioMinutes, hoursText, restWeeks } from '../watch/body';

function Row({ label, value, share }: { label: string; value: string; share: number }) {
  return (
    <View style={{ paddingVertical: 7 }}>
      <View style={s.between}>
        <Text style={s.small}>{label}</Text>
        <Text style={s.value}>{value}</Text>
      </View>
      <View style={{ marginTop: 7 }}>
        <Bar value={share} max={100} color={share >= 100 ? colors.success : colors.glow} height={8} />
      </View>
    </View>
  );
}

// ---- The Sunday check ------------------------------------------------------------------

export const FEELS: readonly (readonly [Feel, string])[] = [
  ['Easy', 'Easy'],
  ['Right', 'Just right'],
  ['Hard', 'Too hard'],
];

function SundayCheck({ app }: { app: AppModel }) {
  const { fit, extras, today, setFit } = app;
  const week = weekToReview(fit, extras, today);
  const answered = week && fit.review?.week === week ? fit.review : null;
  const [picked, setPicked] = useState<Feel | null>(null);
  if (!week)
    return (
      <Card>
        <Text style={s.title}>Sunday check with your coach</Text>
        <Text style={[s.dim, { marginTop: 6 }]}>
          On Sunday you tell me how your sessions felt, and I suggest the next week. You need one session for that.
        </Text>
      </Card>
    );
  const felt = picked ?? answered?.felt ?? 'Right';
  const when = week === weekStart(today) ? 'next week' : 'this week';
  const advice = {
    Easy: `You are ready for more. I would add 2 reps to every set ${when}.`,
    Right: `This works. I would add 1 rep to every set ${when}.`,
    Hard: `Then we hold. Same exercises ${when}, one set fewer each.`,
  }[felt];
  const settled = answered && answered.felt === felt ? answered : null;
  return (
    <Card>
      <Text style={s.title}>Sunday check with your coach</Text>
      <Text style={[s.dim, { marginTop: 6, marginBottom: 10 }]}>How did your sessions feel?</Text>
      <Seg label="How did your sessions feel?" options={FEELS} value={felt} onChange={setPicked} />
      <Text style={[s.body, { marginTop: 14 }]}>{advice}</Text>
      <View style={[s.between, { marginTop: 14 }]}>
        <Cta
          style={s.half}
          label={settled?.used ? `${when === 'next week' ? 'Next' : 'This'} week is set` : 'Use this'}
          onPress={() => setFit((f) => review(f, week, felt, true))}
        />
        <Cta
          quiet
          style={s.half}
          label={settled && !settled.used ? 'Staying the same' : 'Keep it the same'}
          onPress={() => setFit((f) => review(f, week, felt, false))}
        />
      </View>
    </Card>
  );
}

// ---- Sleep, heart and cardio from the watch ----------------------------------------------

function Body({ app }: { app: AppModel }) {
  const { today, extras } = app;
  const { data } = app.watch;
  const { body } = usePlan(app);
  const weeks = restWeeks(data, today);
  const known = weeks.filter((v): v is number => v !== undefined);
  const nights = Object.values(data.days).some((d) => d.sleep !== undefined);
  const cardio = cardioMinutes(data, extras, today);
  if (!data.brand || (!nights && !known.length && !data.activities.length)) return null;
  const [first, now] = [known[0], known[known.length - 1]];
  return (
    <Card>
      <View style={s.between}>
        <Text style={s.title}>Your body</Text>
        <WatchChip />
      </View>
      {nights ? (
        <>
          <Reading label="Sleep, last 7 nights" value={body.sleep === undefined ? '' : hoursText(body.sleep)} />
          <Nights data={data} today={today} usual={body.usualSleep} />
        </>
      ) : null}
      {known.length ? (
        <>
          <Reading
            label={known.length > 1 ? 'Resting heart rate, 8 weeks' : 'Resting heart rate'}
            value={known.length > 1 && first !== now ? `${first} to ${now}` : `${now}`}
          />
          {known.length > 1 ? <Beats weeks={weeks} /> : null}
          <Text style={[s.small, { marginTop: 8 }]}>
            Lower is better here. Your heart needs fewer beats for the same work.
          </Text>
        </>
      ) : null}
      {data.on.includes('work') ? (
        <>
          <Reading label="Cardio minutes this week" value={`${cardio} of ${CARDIO_GOAL}`} />
          <Bar value={cardio} max={CARDIO_GOAL} color={colors.fire} height={8} />
        </>
      ) : null}
    </Card>
  );
}

const Reading = ({ label, value }: { label: string; value: string }) => (
  <View style={[s.between, { marginTop: 16, marginBottom: 8 }]}>
    <Text style={s.dim}>{label}</Text>
    <Text style={s.value}>{value}</Text>
  </View>
);

// ---- Muscles ---------------------------------------------------------------------------

// Where each muscle sits on the drawing in fx/engine.js: the front on the left, the back on the right.
const MAP: [Muscle, x: number, y: number, rx: number, ry: number][] = [
  ['Shoulders', 45, 64, 10, 9],
  ['Shoulders', 107, 64, 10, 9],
  ['Chest', 66, 80, 11, 10],
  ['Chest', 87, 80, 11, 10],
  ['Arms', 37, 98, 7, 17],
  ['Arms', 115, 98, 7, 17],
  ['Core', 76, 118, 14, 20],
  ['Legs', 62, 188, 10, 30],
  ['Legs', 90, 188, 10, 30],
  ['Back', 234, 92, 20, 28],
  ['Legs', 224, 152, 10, 11],
  ['Legs', 244, 152, 10, 11],
  ['Legs', 220, 224, 8, 20],
  ['Legs', 248, 224, 8, 20],
  ['Arms', 195, 98, 7, 17],
  ['Arms', 273, 98, 7, 17],
];
const W = 310;
const H = 270;
const TOUCH = 12;
const tone = (p: number) => (p >= 80 ? colors.glow : p >= 50 ? colors.gold : colors.fire);

function Muscles({ app }: { app: AppModel }) {
  const { covered } = useFlow();
  const { logs, today } = app;
  const { trained } = usePlan(app);
  const playerId = app.profile!.id;
  const rested = useMemo(() => recovery(logs, trained, playerId, today), [logs, trained, playerId, today]);
  const [picked, setPicked] = useState<Muscle | null>(null);
  const muscle = picked ?? [...MUSCLES].sort((a, b) => rested[a] - rested[b])[0];
  const p = rested[muscle];
  return (
    <Card>
      <Text style={s.title}>Muscle recovery</Text>
      <View style={s.map}>
        {covered ? null : (
          <FxView
            scene={{
              type: 'body',
              spots: MAP.map(([m, x, y, rx, ry]) => [x, y, rx, ry, tone(rested[m]), m === muscle]),
            }}
            style={StyleSheet.absoluteFill}
            label={MUSCLES.map((m) => `${m} ${rested[m]}%`).join(', ')}
          />
        )}
        {MAP.map(([m, x, y, rx, ry], i) => {
          const [w, h] = [Math.max(TOUCH, rx + 3), Math.max(TOUCH, ry + 3)];
          return (
            <Pressable
              key={i}
              onPress={() => setPicked(m)}
              importantForAccessibility="no"
              aria-hidden
              focusable={false}
              style={{
                position: 'absolute',
                left: `${((x - w) / W) * 100}%`,
                top: `${((y - h) / H) * 100}%`,
                width: `${((2 * w) / W) * 100}%`,
                height: `${((2 * h) / H) * 100}%`,
              }}
            />
          );
        })}
      </View>
      <View style={[s.mapWidth, { flexDirection: 'row' }]}>
        <Text style={s.side}>Front</Text>
        <Text style={s.side}>Back</Text>
      </View>
      {MUSCLES.map((m) => {
        const v = rested[m];
        return (
          <Pressable
            key={m}
            onPress={() => setPicked(m)}
            accessibilityRole="button"
            accessibilityState={{ selected: m === muscle }}
            style={s.muscle}
          >
            <Text style={[s.small, { width: 78 }, m === muscle && { fontWeight: '700' }]}>{m}</Text>
            <View style={{ flex: 1 }}>
              <Bar value={v} max={100} color={tone(v)} height={8} />
            </View>
            <Text style={[s.rested, { color: tone(v) }]}>
              {v >= 80 ? 'Fresh' : v >= 50 ? 'Nearly' : 'Resting'} {v}%
            </Text>
          </Pressable>
        );
      })}
      <Text style={[s.dim, { marginTop: 10 }]}>
        {muscle}:{' '}
        {p >= 80
          ? 'ready to train hard.'
          : p >= 50
            ? 'light work is fine today.'
            : 'still resting. Go easy here today.'}{' '}
        An estimate from when and how hard you trained.
      </Text>
    </Card>
  );
}

// ---- The page --------------------------------------------------------------------------

const MORE: { icon: IconName; title: string; detail: string; page: SheetPage }[] = [
  { icon: 'trophy', title: 'Stats and trophies', detail: 'Your radar chart, rank and badges', page: { kind: 'stats' } },
  { icon: 'calendar', title: 'Calendar', detail: 'Every day of your season', page: { kind: 'calendar' } },
  { icon: 'journal', title: 'Journal', detail: 'Notes and extra workouts', page: { kind: 'journal' } },
  { icon: 'shield', title: 'Body and injuries', detail: 'Weight, height, BMI and recovery quests', page: { kind: 'coach', page: 'Body' } },
];

export function Progress({ app }: { app: AppModel }) {
  const { me, myDays, open } = useFlow();
  const { today } = app;
  const { week, goal, measures, trained } = usePlan(app);
  const monday = weekStart(today);
  const done = sessionsIn(trained, monday);
  const planned = Math.max(week.length, done);
  const quests = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).filter((d) => isCleared(myDays.get(d))).length;
  const soFar = weekday(today) + 1;
  const bars = sessionWeeks(trained, today);
  const most = Math.max(4, ...bars);
  return (
    <Page
      title="Progress"
      sub="Only you can see this page"
      refresh={<RefreshControl refreshing={app.syncing} onRefresh={app.sync} tintColor={colors.glow} />}
    >
      <Card>
        <Text style={s.title}>This week so far</Text>
        <View style={{ marginTop: 6 }}>
          <Row label="Training sessions" value={`${done} of ${planned}`} share={planned ? (100 * done) / planned : 0} />
          <Row label="Daily quests" value={`${quests} of ${soFar}`} share={(100 * quests) / soFar} />
          {goal ? <Row label={goal.text} value={stateText(goal, measures)} share={goalShare(goal, measures)} /> : null}
        </View>
      </Card>

      <SystemWindow title="Daily quests this week">
        <WeekDots days={myDays} color={colors.glow} today={today} />
        <Text style={s.streak}>
          {me.streak} day streak, best {me.best}
        </Text>
      </SystemWindow>

      <Body app={app} />
      <SundayCheck app={app} />

      <Card>
        <Text style={s.title}>Sessions each week</Text>
        <View
          style={s.columns}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Sessions in the last eight weeks: ${bars.join(', ')}`}
        >
          {bars.map((n, i) => {
            const now = i === bars.length - 1;
            return (
              <View key={i} style={s.column}>
                <Text style={s.count}>{n}</Text>
                <View
                  style={[s.stick, { height: Math.max(3, (n / most) * 56) }, now && { backgroundColor: colors.glow }]}
                />
                <Text style={s.axis}>{now ? 'Now' : i - bars.length + 1}</Text>
              </View>
            );
          })}
        </View>
      </Card>

      <Muscles app={app} />
      <SeasonCard app={app} />

      <Section title="Also on this page" />
      <Card style={{ paddingVertical: 4 }}>
        {MORE.map((x, i) => (
          <ListRow
            key={x.title}
            first={!i}
            title={x.title}
            detail={x.detail}
            left={<IconBox name={x.icon} />}
            onPress={() => open(x.page)}
          />
        ))}
      </Card>
    </Page>
  );
}

const s = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { color: colors.text, fontFamily: display, fontSize: 18, lineHeight: 23 },
  body: { color: colors.text, fontSize: 15.5, lineHeight: 22 },
  small: { color: colors.text, fontSize: 14, lineHeight: 20, flexShrink: 1 },
  dim: { color: colors.textDim, fontSize: 14, lineHeight: 20 },
  value: { color: colors.text, fontFamily: display, fontSize: 16 },
  half: { flex: 1, marginTop: 0, paddingHorizontal: 6 },
  streak: { color: colors.text, textAlign: 'center', marginTop: 14, fontSize: 15 },
  columns: { flexDirection: 'row', gap: 4, alignItems: 'flex-end', height: 104, marginTop: 14 },
  column: { flex: 1, alignItems: 'center', gap: 6 },
  stick: {
    width: '100%',
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    backgroundColor: '#2C4577',
  },
  count: { color: colors.text, fontFamily: display, fontSize: 13 },
  axis: { color: colors.textDim, fontSize: 13 },
  map: { width: '100%', maxWidth: 290, aspectRatio: W / H, alignSelf: 'center', marginTop: 10 },
  mapWidth: { width: '100%', maxWidth: 290, alignSelf: 'center', marginBottom: 8 },
  side: { flex: 1, textAlign: 'center', color: colors.textDim, fontSize: 14 },
  muscle: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 34 },
  rested: { width: 92, textAlign: 'right', fontSize: 14 },
});

import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import { GoalChart } from '../components/GoalChart';
import { Icon } from '../components/icons';
import { Card, Chips, Cta, IconButton, LinkCard, Note, Page, Section, Seg } from '../components/kit';
import { SessionList } from '../components/moves';
import { Bar } from '../components/ui';
import { WatchChip } from '../components/watch';
import { MAX_PLACES, MINUTES, Minutes } from '../fit/data';
import { savePlace } from '../fit/edit';
import { goalShare, onTrack, reached, stateText } from '../fit/goals';
import { DAYS, kitText, LONG_DAYS, placeOf, Session, sessionOn, weekday } from '../fit/week';
import type { Goal } from '../fit/data';
import type { Measures } from '../fit/goals';
import { useFlow } from '../flow/context';
import { usePlan } from '../flow/usePlan';
import { uuid } from '../ids';
import { addDays, weekStart } from '../logic';
import { colors, display } from '../theme';
import type { AppModel } from '../useApp';
import { activityOn, isCardio, updateText } from '../watch/body';
import { Activity, BRAND_NAMES, BRANDS } from '../watch/data';
import { isFilled } from '../watch/goals';

export function PaceText({ goal, measures }: { goal: Goal; measures: Measures }) {
  if (reached(goal, measures)) return <Text style={[s.pace, { color: colors.gold }]}>Reached</Text>;
  const ok = onTrack(goal, measures);
  if (ok === null) return null;
  return (
    <Text style={[s.pace, { color: ok ? colors.success : colors.gold }]}>{ok ? 'On track' : 'A little behind'}</Text>
  );
}

const KIND = {
  lift: { icon: 'today', color: colors.glow },
  run: { icon: 'run', color: colors.fire },
  move: { icon: 'stretch', color: colors.rival },
} as const;

/** Monday to Sunday: what is planned, and what is done. */
function WeekRow({
  week,
  doneOn,
  seenOn,
  today,
  value,
  editing,
  onPress,
}: {
  week: Session[];
  doneOn: (day: number) => boolean;
  seenOn: (day: number) => Activity | undefined; // by the watch
  today: number;
  value: number;
  editing: boolean;
  onPress: (day: number) => void;
}) {
  return (
    <View style={s.week}>
      {DAYS.map((name, i) => {
        const x = week.find((w) => w.day === i);
        const done = doneOn(i);
        const missed = !!x && !done && i < today;
        const seen = x || done ? undefined : seenOn(i);
        const { icon, color } = x
          ? KIND[x.kind]
          : seen
            ? { icon: 'watch' as const, color: colors.gold }
            : { icon: null, color: colors.edge };
        const on = editing ? !!x : i === value;
        return (
          <Pressable
            key={name}
            onPress={() => onPress(i)}
            accessibilityRole={editing ? 'checkbox' : 'button'}
            accessibilityState={editing ? { checked: on } : { selected: on }}
            accessibilityLabel={`${LONG_DAYS[i]}, ${x ? x.name : seen ? `${seen.name}, from your watch` : 'rest'}${done ? ', done' : missed ? ', missed' : ''}`}
            style={[s.day, on && s.dayOn]}
          >
            <Text style={[s.dayName, on && { color: '#fff' }, i === today && !on && { color: colors.glow }]}>{name}</Text>
            <View
              style={[
                s.dayDot,
                { borderColor: color },
                done && { backgroundColor: colors.success, borderColor: colors.success },
                missed && { opacity: 0.4 },
              ]}
            >
              {done ? (
                <Icon name="ok" size={16} color={colors.ink} />
              ) : icon ? (
                <Icon name={icon} size={15} color={color} />
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Plan({ app, note }: { app: AppModel; note?: string }) {
  const { open, startSession } = useFlow();
  const { today, fit, setFit, extras } = app;
  const { measures: m, week, session: todays, sets, level, goal, trained, zone } = usePlan(app);
  const watch = app.watch.data;
  const now = weekday(today);
  const [day, setDay] = useState(now);
  const [editing, setEditing] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const [weekAt, setWeekAt] = useState<number | null>(null);
  useEffect(() => setDay(now), [now]);
  useEffect(() => {
    if (note && weekAt !== null) scroll.current?.scrollTo({ y: weekAt - 16, animated: false });
  }, [note, weekAt]);

  const others = fit.goals.filter((g) => g !== goal);
  const shown = day === now ? todays : week.find((w) => w.day === day);
  const dateOf = (d: number) => addDays(weekStart(today), d);
  const doneOn = (d: number) => !!sessionOn(trained, dateOf(d), week.find((w) => w.day === d)?.kind);
  const seenOn = (d: number) => activityOn(watch, dateOf(d), extras);
  const seen = seenOn(day);
  const shorter = seen && week.find((w) => w.cut?.id === seen.id);
  const canTrain = !!shown && day !== now && !doneOn(now);

  const tapDay = (d: number) => {
    if (!editing) return setDay(d);
    setFit((f) => {
      const days = f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d];
      return days.length ? { days } : {};
    });
  };
  const addPlace = () => {
    const id = uuid();
    setFit((f) => savePlace(f, { id, name: 'New place', kit: [], weights: {} }));
    open({ kind: 'kit', id });
  };

  return (
    <Page
      scrollRef={scroll}
      title="Plan"
      sub="Built around your own goals"
      right={
        fit.goals.length ? (
          <Pressable onPress={() => open({ kind: 'wizard' })} accessibilityRole="button" style={s.add}>
            <Icon name="plus" size={18} />
            <Text style={s.addText}>New goal</Text>
          </Pressable>
        ) : null
      }
    >
      {goal ? (
        <Card onPress={() => open({ kind: 'goal', id: goal.id })} label={`Main goal: ${goal.text}, ${stateText(goal, m)}`}>
          <View style={s.between}>
            <Text style={s.tag}>Main goal</Text>
            <PaceText goal={goal} measures={m} />
          </View>
          <Text style={s.goal}>{goal.text}</Text>
          {goal.why ? <Text style={s.dim}>{goal.why}</Text> : null}
          {isFilled(goal, watch) ? <WatchChip>Your watch fills this in</WatchChip> : null}
          {goal.kind === 'number' ? (
            <GoalChart goal={goal} measures={m} />
          ) : (
            <>
              <View style={{ marginTop: 14 }}>
                <Bar value={goalShare(goal, m)} max={100} />
              </View>
              <Text style={[s.dim, { marginTop: 8 }]}>{stateText(goal, m)}</Text>
            </>
          )}
        </Card>
      ) : (
        <Card>
          <Text style={s.title}>What do you want to be able to do?</Text>
          <Text style={[s.dim, { marginTop: 6 }]}>
            Write it in your own words. The coach builds your week around it.
          </Text>
          <Cta label="Write your first goal" onPress={() => open({ kind: 'wizard' })} />
        </Card>
      )}

      {others.length ? (
        <Card style={s.list}>
          {others.map((g, i) => (
            <Pressable
              key={g.id}
              onPress={() => open({ kind: 'goal', id: g.id })}
              accessibilityRole="button"
              style={[s.other, i > 0 && s.hair]}
            >
              <View style={s.between}>
                <Text style={[s.name, { flex: 1 }]}>{g.text}</Text>
                <Icon name="go" size={18} color={colors.textDim} />
              </View>
              <View style={s.state}>
                <Text style={s.dim}>{stateText(g, m)}</Text>
                {isFilled(g, watch) ? <WatchChip>Your watch fills this in</WatchChip> : null}
              </View>
              <Bar value={goalShare(g, m)} max={100} color={colors.rival} height={8} />
            </Pressable>
          ))}
        </Card>
      ) : null}

      <View onLayout={(e) => setWeekAt(e.nativeEvent.layout.y)}>
        <Section title="This week" action={editing ? 'Done' : 'Change days'} onAction={() => setEditing(!editing)} />
      </View>
      {note ? <Note>{note}</Note> : null}
      <Card>
        <WeekRow
          week={week}
          doneOn={doneOn}
          seenOn={seenOn}
          today={now}
          value={day}
          editing={editing}
          onPress={tapDay}
        />
        {editing ? (
          <Text style={[s.dim, { marginTop: 10 }]}>
            Tap the days you want to train. {fit.days.length} {fit.days.length === 1 ? 'day' : 'days'} chosen.
          </Text>
        ) : (
          <View style={{ marginTop: 14 }}>
            <View style={s.between}>
              <Text style={[s.title, { flex: 1 }]}>{shown?.name ?? seen?.name ?? 'Rest'}</Text>
              <Text style={s.dim}>
                {day === now ? 'Today' : LONG_DAYS[day]}
                {shown ? `, ${shown.minutes} min` : ''}
              </Text>
            </View>
            {shown?.kind === 'lift' ? (
              <Chips
                scroll
                style={{ marginTop: 12 }}
                options={fit.places.map((p) => [p.id, p.name] as const)}
                value={placeOf(fit, day).id}
                onChange={(id) => setFit((f) => ({ at: { ...f.at, [day]: id } }))}
              />
            ) : null}
            {shown ? (
              <View style={{ marginTop: 8 }}>
                <SessionList
                  session={shown}
                  fit={fit}
                  sets={sets}
                  zone={zone}
                  right={(move) => (
                    <IconButton
                      plain
                      name="swap"
                      color={colors.glow}
                      label={`Swap ${move.name}`}
                      onPress={() => open({ kind: 'swap', slot: move.slot, day })}
                    />
                  )}
                />
              </View>
            ) : seen ? null : (
              <Text style={[s.dim, { marginTop: 6 }]}>
                {app.coach.injury && !week.length
                  ? 'Training sessions wait until your injury has healed.'
                  : 'Only the daily quest. Muscle grows while you rest.'}
              </Text>
            )}
            {seen ? (
              <View style={{ marginTop: 8, gap: 6 }}>
                <Text style={s.seen}>
                  {shown ? `${seen.name}, ` : ''}
                  {seen.min} minutes{seen.hr ? `, average ${seen.hr} beats a minute` : ''}.
                </Text>
                <WatchChip />
                {isCardio(seen) ? (
                  <Text style={s.dim}>
                    I count it as cardio{shorter ? `, so ${shorter.day === now ? 'today' : LONG_DAYS[shorter.day]}'s run is shorter` : ''}.
                  </Text>
                ) : null}
              </View>
            ) : null}
            {canTrain && level !== 'light' ? (
              <Cta quiet icon="play" label="Do this one today" onPress={() => startSession(day)} />
            ) : null}
          </View>
        )}
      </Card>

      <Section title="Your setup" />
      <Card>
        <Text style={[s.dim, { marginBottom: 7 }]}>Minutes each time</Text>
        <Seg<Minutes>
          label="Minutes each time"
          options={MINUTES.map((n) => [n, String(n)] as const)}
          value={fit.minutes}
          onChange={(minutes) => setFit({ minutes })}
        />
      </Card>

      <Section
        title="Your equipment"
        action={fit.places.length < MAX_PLACES ? 'Add a place' : undefined}
        onAction={addPlace}
      />
      <Card style={s.list}>
        {fit.places.map((p, i) => (
          <Pressable
            key={p.id}
            onPress={() => open({ kind: 'kit', id: p.id })}
            accessibilityRole="button"
            style={[s.other, i > 0 && s.hair]}
          >
            <View style={s.between}>
              <Text style={[s.name, { flex: 1 }]}>{p.name}</Text>
              <Icon name="go" size={18} color={colors.textDim} />
            </View>
            <Text style={[s.dim, { marginTop: 4 }]}>{kitText(fit, p)}</Text>
          </Pressable>
        ))}
      </Card>
      <LinkCard
        icon="watch"
        title={
          watch.brand
            ? `${BRANDS[watch.brand].name} watch connected`.replace('Watch watch', 'Watch')
            : 'Connect your watch'
        }
        detail={watch.brand ? updateText(watch, today) : BRAND_NAMES}
        onPress={() => open({ kind: 'watch' })}
      />
    </Page>
  );
}

const s = StyleSheet.create({
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.raised,
  },
  addText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  tag: {
    color: colors.glow,
    fontSize: 13,
    fontWeight: '600',
    borderRadius: 6,
    overflow: 'hidden',
    paddingVertical: 3,
    paddingHorizontal: 8,
    backgroundColor: 'rgba(79, 195, 255, 0.14)',
  },
  pace: { fontSize: 14, fontWeight: '600' },
  goal: { color: colors.text, fontFamily: display, fontSize: 19, lineHeight: 24, marginTop: 10 },
  title: { color: colors.text, fontFamily: display, fontSize: 18, lineHeight: 23 },
  name: { color: colors.text, fontFamily: display, fontSize: 16, lineHeight: 21 },
  dim: { color: colors.textDim, fontSize: 14, lineHeight: 20 },
  seen: { color: colors.text, fontSize: 15.5, lineHeight: 22 },
  state: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, marginTop: 4, marginBottom: 8 },
  list: { paddingVertical: 4 },
  other: { paddingVertical: 13 },
  hair: { borderTopWidth: 1, borderColor: colors.hair },
  week: { flexDirection: 'row', gap: 4 },
  day: { flex: 1, minHeight: 62, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 7 },
  dayOn: { backgroundColor: colors.picked },
  dayName: { color: colors.textDim, fontSize: 13 },
  dayDot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});

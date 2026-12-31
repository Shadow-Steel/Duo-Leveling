import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Sheet } from '../components/kit';
import { MemberPicker, SystemWindow } from '../components/ui';
import { extraText, summarise } from '../extras';
import { useFlow } from '../flow/context';
import { addDays, daysOf, DayTotal, isCleared, lateDays, parseDay, totalsByDay, weekStart } from '../logic';
import { clearedDaysOf, clearedFromState, clearedSince, countBetween, daysBetween, Season, seasonFor } from '../season';
import { colors, display } from '../theme';
import { SharedExtra } from '../types';
import { AppModel } from '../useApp';

const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const monthOf = (day: string) => day.slice(0, 7);
const shiftMonth = (month: string, n: number) => {
  const [y, m] = month.split('-').map(Number);
  const i = y * 12 + (m - 1) + n;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
};
const longDate = (day: string) =>
  parseDay(day).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

interface Person {
  name: string;
  color: string;
  days: Map<string, DayTotal>;
  cleared: Set<string>;
  from?: string; // the day of their last stats reset; the season counts from there
  late: Set<string>;
  extrasOn: (day: string) => SharedExtra[];
  noteOn: (day: string) => string | undefined;
}

function DayDetail({ day, today, people }: { day: string; today: string; people: Person[] }) {
  return (
    <View style={styles.detail}>
      <Text style={styles.detailDate}>{longDate(day)}</Text>
      {people.map((p, i) => {
        const t = p.days.get(day);
        const done = p.cleared.has(day);
        const reps = t ? `${t.pushups} pushups · ${t.abs} ab reps` : done ? 'Cleared' : 'Nothing logged';
        const extras = p.extrasOn(day);
        const note = p.noteOn(day);
        const mark = p.late.has(day) ? '✓ late' : done ? '✓' : day === today ? 'in progress' : '✕';
        return (
          <View key={i} style={styles.detailPerson}>
            <View style={styles.detailRow}>
              <Text style={[styles.detailName, { color: p.color }]} numberOfLines={1}>
                {p.name}
              </Text>
              <Text style={styles.detailReps}>{reps}</Text>
              <Text style={[styles.detailMark, { color: done ? colors.success : colors.textDim }]}>{mark}</Text>
            </View>
            {extras.length ? (
              <Text style={styles.detailMore}>{extras.map((e) => `+ ${extraText(e)}`).join('\n')}</Text>
            ) : null}
            {note ? <Text style={styles.detailMore}>“{note}”</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

const SeasonMap = React.memo(function SeasonMap({
  person,
  season,
  today,
}: {
  person: Person;
  season: Season;
  today: string;
}) {
  const start = weekStart(season.first);
  const weeks = Math.ceil((daysBetween(start, season.last) + 1) / 7);
  const cleared = clearedSince(person.cleared, person.from);
  const total = countBetween(cleared, season.first, season.last);
  return (
    <View style={{ marginBottom: 14 }}>
      <View style={styles.mapHead}>
        <Text style={[styles.detailName, { color: person.color }]}>{person.name}</Text>
        <Text style={styles.mapCount}>
          {total} of {season.day} days
        </Text>
      </View>
      <View style={{ flexDirection: 'row' }}>
        {Array.from({ length: weeks }, (_, w) => (
          <View key={w} style={{ flex: 1 }}>
            {DOW.map((_d, i) => {
              const d = addDays(start, w * 7 + i);
              const outside = d < season.first || d > season.last;
              const color = outside
                ? 'transparent'
                : cleared.has(d)
                  ? person.color
                  : d < today
                    ? 'rgba(127,147,181,0.30)'
                    : 'rgba(127,147,181,0.10)';
              return (
                <View
                  key={i}
                  style={[
                    styles.mapCell,
                    { backgroundColor: color },
                    d === today && { backgroundColor: cleared.has(d) ? person.color : colors.gold },
                  ]}
                />
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
});

export function Calendar({ app }: { app: AppModel }) {
  const { back } = useFlow();
  const { today, logs, extras, notes, group } = app;
  const profile = app.profile!;
  const season = useMemo(() => seasonFor(today), [today]);
  const [picked, setPicked] = useState<string | null>(null);
  const rival = group.players.find((o) => o.id === picked) ?? group.players[0];

  const people = useMemo<Person[]>(() => {
    const mine = totalsByDay(logs, profile.id);
    const out: Person[] = [
      {
        name: profile.name,
        color: colors.glow,
        days: mine,
        cleared: clearedDaysOf(mine),
        from: profile.statsFrom,
        late: lateDays(logs, profile.id),
        extrasOn: (d) => summarise(extras, d),
        noteOn: (d) => notes[d]?.text.trim(),
      },
    ];
    if (rival)
      out.push({
        name: rival.name,
        color: colors.rival,
        days: daysOf(rival),
        cleared: clearedFromState(rival),
        from: rival.fresh?.day,
        late: new Set(rival.late ?? []),
        extrasOn: (d) => rival.extras?.[d] ?? [],
        noteOn: (d) => rival.notes?.[d],
      });
    return out;
  }, [logs, extras, notes, profile.id, profile.name, profile.statsFrom, rival]);
  const me = people[0];
  const them = people[1];

  const [month, setMonth] = useState(monthOf(today));
  const [selected, setSelected] = useState(today);
  // When the day rolls over, follow it.
  useEffect(() => {
    setMonth(monthOf(today));
    setSelected(today);
  }, [today]);

  const firstMonth = useMemo(() => {
    let min = today;
    for (const p of people) {
      for (const d of p.days.keys()) if (d < min) min = d;
      for (const d of p.cleared) if (d < min) min = d;
    }
    return monthOf(min);
  }, [people, today]);
  const canBack = month > firstMonth;
  const canNext = month < monthOf(today);

  const first = `${month}-01`;
  const length = daysBetween(first, `${shiftMonth(month, 1)}-01`);
  const cells: (string | null)[] = [
    ...Array<null>(daysBetween(weekStart(first), first)).fill(null),
    ...Array.from({ length }, (_, i) => addDays(first, i)),
  ];
  while (cells.length % 7) cells.push(null);
  const [y, m] = month.split('-').map(Number);

  return (
    <Sheet
      title="Calendar"
      onBack={back}
      refresh={<RefreshControl refreshing={app.syncing} onRefresh={app.sync} tintColor={colors.glow} />}
    >
      <SystemWindow>
        <View style={styles.monthRow}>
          <Pressable
            accessibilityLabel="Previous month"
            disabled={!canBack}
            onPress={() => setMonth(shiftMonth(month, -1))}
            style={[styles.nav, !canBack && styles.navOff]}
          >
            <Text style={styles.navText}>‹</Text>
          </Pressable>
          <View style={{ alignItems: 'center' }}>
            <Text style={styles.month}>
              {MONTHS[m - 1]} {y}
            </Text>
            <Text style={styles.monthCount}>
              {countBetween(me.cleared, first, addDays(first, length - 1))} / {length} cleared
            </Text>
          </View>
          <Pressable
            accessibilityLabel="Next month"
            disabled={!canNext}
            onPress={() => setMonth(shiftMonth(month, 1))}
            style={[styles.nav, !canNext && styles.navOff]}
          >
            <Text style={styles.navText}>›</Text>
          </Pressable>
        </View>
        <View style={styles.grid}>
          {DOW.map((d, i) => (
            <View key={`h${i}`} style={styles.cell}>
              <Text style={styles.dow}>{d}</Text>
            </View>
          ))}
          {cells.map((d, i) => {
            if (!d) return <View key={i} style={styles.cell} />;
            const future = d > today;
            const done = me.cleared.has(d);
            const partial = !done && !!me.days.get(d) && !isCleared(me.days.get(d));
            return (
              <Pressable
                key={i}
                disabled={future}
                accessibilityLabel={`${longDate(d)}${done ? ', cleared' : ''}`}
                onPress={() => setSelected(d)}
                style={[styles.cell, future && { opacity: 0.35 }]}
              >
                <View
                  style={[
                    styles.day,
                    partial && { backgroundColor: 'rgba(127,147,181,0.30)' },
                    done && { backgroundColor: colors.glow, borderColor: colors.glow },
                    me.late.has(d) && { backgroundColor: colors.glowSoft, borderColor: colors.glow },
                    d === today && !done && { borderColor: colors.gold },
                    d === selected && styles.daySelected,
                  ]}
                >
                  <Text style={[styles.dayText, done && !me.late.has(d) && { color: colors.bg, fontWeight: '800' }]}>
                    {Number(d.slice(8))}
                  </Text>
                </View>
                <View
                  style={[styles.rivalDot, them?.cleared.has(d) ? { backgroundColor: colors.rival } : { opacity: 0 }]}
                />
              </Pressable>
            );
          })}
        </View>
        {group.players.length > 1 ? (
          <View style={{ marginTop: 12 }}>
            <MemberPicker members={group.players} value={rival?.id} onChange={setPicked} />
          </View>
        ) : null}
        <DayDetail day={selected} today={today} people={people} />
        <Text style={styles.legend}>
          Filled = cleared. Outline = logged a day late.{them ? ` Purple dot = ${them.name} cleared.` : ''}
        </Text>
      </SystemWindow>

      <SystemWindow title={`Season ${season.year}`} accent={colors.rival}>
        {season.warmup ? (
          <Text style={styles.legend}>
            Your year map starts on 1 January. Days cleared before then are warm-up and still earn XP.
          </Text>
        ) : (
          people.map((p, i) => <SeasonMap key={i} person={p} season={season} today={today} />)
        )}
      </SystemWindow>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  nav: {
    width: 40,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.panelEdge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navOff: { opacity: 0.25 },
  navText: { color: colors.glow, fontSize: 22, fontWeight: '700' },
  month: { color: colors.text, fontSize: 18, fontWeight: '700' },
  monthCount: { color: colors.textDim, fontFamily: display, fontSize: 12, marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 3 },
  dow: { color: colors.textDim, fontFamily: display, fontSize: 11 },
  day: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: 'rgba(127,147,181,0.30)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySelected: { borderColor: colors.text },
  dayText: { color: colors.text, fontSize: 13 },
  rivalDot: { width: 5, height: 5, borderRadius: 2.5, marginTop: 3 },
  detail: { marginTop: 10, paddingTop: 12, borderTopWidth: 1, borderColor: 'rgba(127,147,181,0.25)' },
  detailDate: { color: colors.text, fontSize: 15, fontWeight: '700', marginBottom: 6 },
  detailPerson: { paddingVertical: 2 },
  detailMore: { color: colors.textDim, fontSize: 13, lineHeight: 18, marginBottom: 4 },
  detailRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, gap: 8 },
  detailName: { fontSize: 14, fontWeight: '700', maxWidth: 90 },
  detailReps: { color: colors.text, fontSize: 13, flex: 1 },
  detailMark: { fontFamily: display, fontSize: 12 },
  legend: { color: colors.textDim, fontSize: 12, lineHeight: 18, marginTop: 8 },
  mapHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  mapCount: { color: colors.textDim, fontFamily: display, fontSize: 12 },
  mapCell: { aspectRatio: 1, margin: 0.6, borderRadius: 1 },
});

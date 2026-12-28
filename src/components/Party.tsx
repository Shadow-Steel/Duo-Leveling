import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ABS_GOAL, MAX_MEMBERS, PUSHUP_GOAL } from '../config';
import { extraText } from '../extras';
import { confirmDestructive } from '../confirm';
import { useFlow } from '../flow/context';
import { prettyCode } from '../ids';
import { addDays, daysOf, DayTotal, isCleared, statsFromState } from '../logic';
import { FULL } from '../relay';
import { colors, display, displayBold } from '../theme';
import { PlayerState } from '../types';
import { AppModel } from '../useApp';
import { Bar, RankBadge, SystemWindow, WeekDots } from './ui';

function timeAgo(iso: string) {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (mins < 2) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
}

function Row({
  name,
  letter,
  day,
  recovery,
  mine,
  open,
  onPress,
}: {
  name: string;
  letter: string;
  day: DayTotal;
  recovery: boolean;
  mine?: boolean;
  open?: boolean;
  onPress?: () => void;
}) {
  const done = isCleared(day);
  const state = done ? 'Cleared' : day.pushups + day.abs ? 'In progress' : 'Not started';
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={onPress ? { expanded: open } : undefined}
      accessibilityLabel={`${name}, ${recovery ? 'Recovery, ' : ''}${state}, ${day.pushups} pushups, ${day.abs} ab reps`}
      style={styles.row}
    >
      <RankBadge letter={letter} size={22} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.name, mine && { color: colors.glow }]} numberOfLines={1}>
          {name}
        </Text>
        <Text style={[styles.state, done && { color: colors.success }]}>
          {recovery ? <Text style={{ color: colors.gold }}>Recovery{done ? ', ' : ''}</Text> : null}
          {recovery && !done ? '' : recovery ? 'cleared' : state}
        </Text>
      </View>
      <View style={styles.bars}>
        <Bar value={day.pushups} max={PUSHUP_GOAL} height={6} />
        <Bar value={day.abs} max={ABS_GOAL} height={6} color={colors.fire} />
      </View>
    </Pressable>
  );
}

function Details({ r, app }: { r: PlayerState; app: AppModel }) {
  const { today } = app;
  const s = statsFromState(r, today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const remove = async () => {
    setBusy(true);
    setError(await app.removeMember(r.id));
    setBusy(false);
  };
  const askRemove = () =>
    confirmDestructive(
      `Remove ${r.name}?`,
      `Last update ${timeAgo(r.at)}. This is for a profile left on an old phone. It disappears for the whole party, and its progress does not move to a new profile. If that phone uses the app again, the profile comes back.`,
      'Remove',
      remove,
    );
  return (
    <View style={styles.details}>
      <Text style={styles.line}>
        Level {s.level}, {s.rank.title}. {s.streak} day streak
      </Text>
      <Text style={styles.line}>
        Today: {s.today.pushups} pushups, {s.today.abs} ab reps
      </Text>
      {r.late?.includes(addDays(today, -1)) ? (
        <Text style={[styles.line, { color: colors.gold }]}>Yesterday was logged late</Text>
      ) : null}
      {r.extras?.[today] ? (
        <Text style={styles.line}>{['Extra workouts today', ...r.extras[today].map(extraText)].join('\n')}</Text>
      ) : null}
      {r.notes?.[today] ? <Text style={styles.line}>“{r.notes[today]}”</Text> : null}
      <WeekDots days={daysOf(r)} color={colors.rival} today={today} />
      <View style={styles.foot}>
        <Pressable
          onPress={askRemove}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${r.name} from the party`}
          style={({ pressed }) => [styles.remove, (pressed || busy) && { opacity: 0.5 }]}
        >
          <Text style={styles.removeText}>{busy ? 'Removing...' : 'Remove from party'}</Text>
        </Pressable>
        <Text style={styles.seen}>Last update {timeAgo(r.at)}</Text>
      </View>
      {error ? <Text style={[styles.line, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

/** Everyone's day, and what the party streak still needs. */
export function PartyCard({ app }: { app: AppModel }) {
  const { me, duo, others } = useFlow();
  const { today } = app;
  const profile = app.profile!;
  const [open, setOpen] = useState<string | null>(null);
  if (!profile.groupCode) return null;
  const size = others.length + 1;
  const missing = duo.need - duo.done;
  const single = others.length === 1;
  return (
    <SystemWindow title="Your party" accent={colors.rival}>
      {others.length ? (
        <>
          <View style={styles.streak}>
            <Text style={styles.streakText}>
              {duo.done} of {duo.of} cleared today.{' '}
              {duo.today ? (
                <Text style={{ color: colors.success }}>The streak is safe.</Text>
              ) : (
                `${missing} more to keep the streak.`
              )}
            </Text>
            <Text style={styles.days} accessibilityLabel={`Party streak ${duo.days} days`}>
              {duo.days}
            </Text>
          </View>
          <Bar value={duo.done} max={duo.need} color={colors.gold} height={6} />
          <View style={{ height: 8 }} />
          <Row
            name={profile.name}
            letter={me.rank.letter}
            day={me.today}
            recovery={app.rest.has(today) || !!app.logs.findLast((l) => l.day === today)?.swap}
            mine
          />
          {others.map((r) => {
            const s = statsFromState(r, today);
            const shown = single || open === r.id;
            return (
              <View key={r.id}>
                <Row
                  name={r.name}
                  letter={s.rank.letter}
                  day={s.today}
                  recovery={!!r.rec?.includes(today) || !!r.rest?.includes(today)}
                  open={shown}
                  onPress={single ? undefined : () => setOpen(open === r.id ? null : r.id)}
                />
                {shown ? <Details r={r} app={app} /> : null}
              </View>
            );
          })}
          {single ? null : <Text style={styles.hint}>Tap a member for their week, notes and extra workouts.</Text>}
        </>
      ) : app.syncError === FULL ? (
        <>
          <Text style={styles.wait}>{FULL}</Text>
          <Text style={styles.hint}>Ask someone to leave it, or join another party in Settings.</Text>
        </>
      ) : (
        <>
          <Text style={styles.wait}>Waiting for your friends to join.</Text>
          <Text style={styles.hint}>
            Send them this code. They choose "Join with code" when they open the app. A party has room for {MAX_MEMBERS}.
          </Text>
          <Text style={styles.code}>{prettyCode(profile.groupCode)}</Text>
        </>
      )}
      {others.length && size < MAX_MEMBERS ? (
        <Text style={styles.hint}>
          {size} of {MAX_MEMBERS} places taken. Invite more with code {prettyCode(profile.groupCode)}.
        </Text>
      ) : null}
    </SystemWindow>
  );
}

const styles = StyleSheet.create({
  streak: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  streakText: { color: colors.text, fontSize: 14, lineHeight: 20, flex: 1 },
  days: { color: colors.gold, fontFamily: displayBold, fontSize: 32 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 50,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderColor: '#1b3560',
  },
  name: { color: colors.text, fontFamily: display, fontSize: 16 },
  state: { color: colors.textDim, fontSize: 13, marginTop: 1 },
  bars: { width: 92, gap: 5 },
  details: { paddingBottom: 14, paddingLeft: 6 },
  line: { color: colors.text, fontSize: 14, lineHeight: 20, marginBottom: 2 },
  seen: { color: colors.textDim, fontSize: 12 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  remove: { minHeight: 44, justifyContent: 'center', paddingRight: 12 },
  removeText: { color: colors.danger, fontSize: 14, fontWeight: '600' },
  hint: { color: colors.textDim, fontSize: 13, lineHeight: 19, marginTop: 8 },
  wait: { color: colors.text, fontSize: 16, fontWeight: '600' },
  code: { color: colors.rival, fontFamily: display, fontSize: 26, letterSpacing: 4, textAlign: 'center', marginTop: 10 },
});

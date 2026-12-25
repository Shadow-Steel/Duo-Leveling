import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Duel, duelLine, LeagueRow, neededOf, PartyStreak } from '../duo';
import { FORMS } from '../fx/engine';
import { FxView } from '../fx/FxView';
import { colors, display, displayBold } from '../theme';
import { Bar, SystemWindow } from './ui';

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** Our share of the points so far, kept off the edges so both beams always show. */
const shareOf = (d: Duel) =>
  d.mine + d.theirs === 0 ? 0.5 : Math.max(0.14, Math.min(0.86, d.mine / (d.mine + d.theirs)));

function Scores({ duel, rival }: { duel: Duel; rival: string }) {
  return (
    <View style={styles.scores}>
      <Text style={[styles.score, { color: colors.glow }]}>You {duel.mine}</Text>
      <Text style={[styles.score, { color: colors.rival }]}>
        {rival} {duel.theirs}
      </Text>
    </View>
  );
}

/** The short version on the Quest screen. */
export function DuelCard({ duel, rival, onPress }: { duel: Duel; rival: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <SystemWindow title="Weekly duel">
        <Scores duel={duel} rival={rival} />
        <View style={styles.tug}>
          <View style={[styles.tugMine, { width: `${shareOf(duel) * 100}%` }]} />
        </View>
        <Text style={styles.note}>{duelLine(duel, rival)} Ends Sunday.</Text>
      </SystemWindow>
    </Pressable>
  );
}

/** The beam struggle and every day of the week. */
export function DuelArena({
  duel,
  rival,
  won,
  covered,
  league,
}: {
  duel: Duel;
  rival: string;
  won: number;
  covered: boolean;
  league: boolean; // more than two members
}) {
  return (
    <SystemWindow title={league ? 'Beam battle' : 'Weekly duel'}>
      <Text style={styles.intro}>
        {league ? `Against ${rival}, next to you in the league. ` : ''}Up to 100 points a day for quest progress
      </Text>
      <Scores duel={duel} rival={rival} />
      {covered ? (
        <View style={styles.beams} />
      ) : (
        <FxView
          scene={{ type: 'beams', share: shareOf(duel), from: { share: 0.3 } }}
          style={styles.beams}
          label={`Two energy beams pushing against each other. ${duelLine(duel, rival)}`}
        />
      )}
      <View style={styles.week}>
        {duel.days.map((d, i) => (
          <View key={d.day} style={styles.day} accessible accessibilityLabel={`You ${d.mine}, ${rival} ${d.theirs}`}>
            <View style={styles.bars}>
              <View style={[styles.bar, { height: `${d.mine}%`, backgroundColor: colors.glow }]} />
              <View style={[styles.bar, { height: `${d.theirs}%`, backgroundColor: colors.rival }]} />
            </View>
            <Text style={styles.letter}>{LETTERS[i]}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.note}>
        {duelLine(duel, rival)} A new week starts every Monday. Weeks {league ? 'finished first' : 'won'}: {won}.
      </Text>
    </SystemWindow>
  );
}

/** Everyone's points this week. */
export function LeagueCard({
  league,
  me,
  duel,
  rival,
  onPress,
}: {
  league: LeagueRow[];
  me: string;
  duel: Duel;
  rival: string;
  onPress?: () => void;
}) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined}>
      <SystemWindow title="Weekly league">
        {league.map((r, i) => {
          const mine = r.id === me;
          return (
            <View key={r.id} style={styles.row} accessible accessibilityLabel={`${i + 1}, ${r.name}, ${r.points} points`}>
              <Text style={[styles.place, mine && styles.me]}>{i + 1}</Text>
              <Text style={[styles.rowName, mine && styles.me]} numberOfLines={1}>
                {r.name}
              </Text>
              <View style={{ flex: 1 }}>
                <Bar value={r.points} max={700} height={10} color={mine ? colors.glow : colors.rival} />
              </View>
              <Text style={[styles.points, mine && styles.me]}>{r.points}</Text>
            </View>
          );
        })}
        <Text style={styles.note}>
          Your beam battle this week is against {rival}. {duelLine(duel, rival)} Ends Sunday.
        </Text>
      </SystemWindow>
    </Pressable>
  );
}

export function DuoCard({ duo, members }: { duo: PartyStreak; members: number }) {
  const rival = members > 1;
  const next = FORMS[duo.form + 1];
  const days = `${duo.days} day${duo.days === 1 ? '' : 's'}`;
  return (
    <SystemWindow title={!rival ? 'Streak power' : members === 2 ? 'Duo streak' : 'Party streak'} accent={colors.gold}>
      <Text style={styles.duo}>
        {!rival
          ? `${days} in a row. It becomes a party streak once a friend joins your party.`
          : members === 2
            ? `${days} you both cleared the quest. If either of you misses a day, it ends for both.`
            : `${days} in a row. It grows when at least ${neededOf(members)} of your ${members} members clear the quest. Members on a rest day for an injury don't count against it.`}
      </Text>
      <Text style={styles.form}>
        {FORMS[duo.form].name} form
        {next
          ? `. ${next.name} in ${next.n - duo.days} day${next.n - duo.days === 1 ? '' : 's'}`
          : ', the highest there is'}
      </Text>
    </SystemWindow>
  );
}

const styles = StyleSheet.create({
  intro: { color: colors.textDim, fontSize: 14, marginTop: -6, marginBottom: 12 },
  scores: { flexDirection: 'row', justifyContent: 'space-between' },
  score: { fontFamily: displayBold, fontSize: 19 },
  tug: {
    flexDirection: 'row',
    height: 14,
    borderRadius: 7,
    overflow: 'hidden',
    backgroundColor: colors.rival,
    marginTop: 10,
    marginBottom: 6,
  },
  tugMine: { backgroundColor: colors.glow, borderRightWidth: 3, borderColor: '#fff' },
  note: { color: colors.textDim, fontSize: 14, lineHeight: 20, marginTop: 4 },
  beams: { height: 120, marginHorizontal: -16, marginVertical: 4 },
  week: { flexDirection: 'row', marginTop: 6, marginBottom: 8 },
  day: { flex: 1, alignItems: 'center' },
  bars: { height: 110, flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  bar: { width: 12, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  letter: { color: colors.textDim, fontFamily: display, fontSize: 13, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  place: { color: colors.text, fontFamily: display, fontSize: 15, width: 22 },
  rowName: { color: colors.text, fontFamily: display, fontSize: 15, width: 84 },
  points: { color: colors.text, fontFamily: display, fontSize: 15, width: 34, textAlign: 'right' },
  me: { color: colors.glow },
  duo: { color: colors.text, fontSize: 15, lineHeight: 22 },
  form: { color: colors.gold, fontFamily: display, fontSize: 15, marginTop: 8 },
});

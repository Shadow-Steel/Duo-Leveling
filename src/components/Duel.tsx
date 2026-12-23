import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Duel, duelLine, DuoStreak } from '../duo';
import { FORMS } from '../fx/engine';
import { FxView } from '../fx/FxView';
import { colors, display, displayBold } from '../theme';
import { SystemWindow } from './ui';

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
export function DuelArena({ duel, rival, won, covered }: { duel: Duel; rival: string; won: number; covered: boolean }) {
  return (
    <SystemWindow title="Weekly duel">
      <Text style={styles.intro}>Up to 100 points a day for quest progress</Text>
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
        {duelLine(duel, rival)} A new duel starts every Monday. Duels won: {won}.
      </Text>
    </SystemWindow>
  );
}

export function DuoCard({ duo, rival }: { duo: DuoStreak; rival?: string }) {
  const next = FORMS[duo.form + 1];
  const days = `${duo.days} day${duo.days === 1 ? '' : 's'}`;
  return (
    <SystemWindow title={rival ? 'Duo streak' : 'Streak power'} accent={colors.gold}>
      <Text style={styles.duo}>
        {rival
          ? `${days} you both cleared the quest. If either of you misses a day, it ends for both.`
          : `${days} in a row. It becomes a duo streak once a friend joins your party.`}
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
  duo: { color: colors.text, fontSize: 15, lineHeight: 22 },
  form: { color: colors.gold, fontFamily: display, fontSize: 15, marginTop: 8 },
});

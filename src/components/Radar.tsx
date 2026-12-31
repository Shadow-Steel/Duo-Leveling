import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { HOW, statLetter, statPoints, statValue } from '../coach/stats';
import { FxView } from '../fx/FxView';
import { since } from '../logic';
import { colors, display, displayBold, rankColors } from '../theme';
import { STATS } from '../types';
import { useFlow } from '../flow/context';
import { AppModel } from '../useApp';
import { Pill, SystemWindow } from './ui';

// The chart is drawn on 340 x 312; each label sits outside its corner.
const LABELS: { left: number; top: number; align: 'left' | 'center' | 'right' }[] = [
  { left: 122, top: 0, align: 'center' },
  { left: 248, top: 60, align: 'right' },
  { left: 248, top: 208, align: 'right' },
  { left: 122, top: 264, align: 'center' },
  { left: -4, top: 208, align: 'left' },
  { left: -4, top: 60, align: 'left' },
];
const share = (n: number, of: number): `${number}%` => `${(n / of) * 100}%`;

/** The player's six stats, which spread towards the corners with training. */
export function StatsCard({ app }: { app: AppModel }) {
  const { covered, others } = useFlow();
  const { id, statsFrom } = app.profile!;
  const values = useMemo(
    () => statPoints(since(app.logs, statsFrom), since(app.extras, statsFrom), id).map(statValue),
    [app.logs, app.extras, id, statsFrom],
  );
  const [pick, setPick] = useState(0);
  const [other, setOther] = useState<string | null>(null);
  const shared = others.filter((o) => o.stats?.length === STATS.length);
  const them = shared.find((o) => o.id === other);
  // Starts in the middle and spreads out each time the page opens.
  const from = useMemo(() => Object.fromEntries(STATS.map((_, i) => [`v${i}`, 0])), []);
  useEffect(() => {
    if (other && !them) setOther(null);
  }, [other, them]);

  return (
    <SystemWindow title="Player stats">
      <View style={styles.chart}>
        {covered ? null : (
          <FxView
            scene={{ type: 'radar', values, compare: them?.stats!.map(statValue), pick, from }}
            style={StyleSheet.absoluteFill}
            label={STATS.map((s, i) => `${s} ${Math.round(values[i])}`).join(', ')}
          />
        )}
        {STATS.map((s, i) => {
          const { left, top, align } = LABELS[i];
          const letter = statLetter(values[i]);
          return (
            <Pressable
              key={s}
              onPress={() => setPick(i)}
              accessibilityRole="button"
              accessibilityLabel={`${s} ${Math.round(values[i])}, rank ${letter}`}
              style={[styles.label, { left: share(left, 340), top: share(top, 312) }]}
            >
              <Text style={[styles.name, { textAlign: align }, i === pick && { color: colors.gold }]}>{s}</Text>
              <Text style={[styles.value, { textAlign: align, color: rankColors[letter] }]}>
                {letter} {Math.round(values[i])}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.how}>
        <Text style={{ color: colors.gold, fontFamily: displayBold }}>{STATS[pick]}</Text> grows with{' '}
        {HOW[STATS[pick]]}.{them ? ` ${them.name} is at ${Math.round(statValue(them.stats![pick]))}.` : ''}
      </Text>
      {shared.length ? (
        <>
          <Text style={styles.compare}>Compare with</Text>
          <View style={styles.pills}>
            {shared.map((o) => (
              <Pill
                key={o.id}
                label={o.name}
                active={o.id === other}
                onPress={() => setOther(o.id === other ? null : o.id)}
              />
            ))}
          </View>
        </>
      ) : null}
    </SystemWindow>
  );
}

const styles = StyleSheet.create({
  chart: { width: '100%', maxWidth: 380, alignSelf: 'center', aspectRatio: 340 / 312 },
  label: { position: 'absolute', width: share(96, 340), minHeight: 44, justifyContent: 'center' },
  name: { color: colors.text, fontFamily: display, fontSize: 14 },
  value: { fontFamily: displayBold, fontSize: 16 },
  how: { color: colors.text, fontSize: 15, lineHeight: 21, marginTop: 8 },
  compare: { color: colors.textDim, fontFamily: display, fontSize: 14, marginTop: 14, marginBottom: 8 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});

import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { clearedDaysOf, clearedFromState, clearedSince, countBetween, leadLine, seasonFor } from '../season';
import { useFlow } from '../flow/context';
import { colors, display } from '../theme';
import { AppModel } from '../useApp';
import { Ring } from './Ring';
import { Label, SystemWindow } from './ui';

/** The headline: which day it is, how many are cleared, and who is in front. */
export function SeasonCard({ app }: { app: AppModel }) {
  const { today, group } = app;
  const { freshDays } = useFlow();
  const season = useMemo(() => seasonFor(today), [today]);
  const mine = useMemo(() => clearedDaysOf(freshDays), [freshDays]);
  const cleared = countBetween(mine, season.first, season.last);
  const lead = useMemo(() => {
    const count = season.warmup ? mine.size : cleared;
    // The strongest of the others, so the line stays useful in a big party.
    const best = group.players
      .map((r) => ({
        name: r.name,
        n: season.warmup
          ? r.tot.c
          : countBetween(clearedSince(clearedFromState(r), r.fresh?.day), season.first, season.last),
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

const styles = StyleSheet.create({
  season: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  seasonDay: { color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 4 },
  lead: { color: colors.rival, fontSize: 14, fontWeight: '600', marginTop: 4 },
  ringBig: { color: colors.text, fontSize: 28, fontWeight: '800' },
  ringSmall: { color: colors.textDim, fontFamily: display, fontSize: 10 },
});

import React from 'react';
import { Image, ImageSourcePropType, StyleSheet, Text, View } from 'react-native';
import { Trophy } from '../duo';
import { colors, display } from '../theme';
import { SystemWindow } from './ui';

const [blue, gold, violet, mint, fire, locked]: ImageSourcePropType[] = [
  require('../../assets/medals/blue.png'),
  require('../../assets/medals/gold.png'),
  require('../../assets/medals/violet.png'),
  require('../../assets/medals/mint.png'),
  require('../../assets/medals/fire.png'),
  require('../../assets/medals/locked.png'),
];

/** Medal of each trophy, by id. */
export const MEDALS: Record<string, ImageSourcePropType> = {
  first: gold,
  streak7: blue,
  push1000: mint,
  duel1: violet,
  streak30: fire,
  block: gold,
  streak100: violet,
  duel10: blue,
  year: mint,
};

export function Trophies({ trophies }: { trophies: Trophy[] }) {
  return (
    <SystemWindow title="Trophies">
      <Text style={styles.count}>
        {trophies.filter((t) => t.earned).length} of {trophies.length} earned
      </Text>
      <View style={styles.grid}>
        {trophies.map((t) => (
          <View
            key={t.id}
            style={styles.cell}
            accessible
            accessibilityLabel={`${t.name}: ${t.earned ? 'earned' : t.how}`}
          >
            <Image source={t.earned ? MEDALS[t.id] : locked} style={styles.medal} />
            <Text style={[styles.name, t.earned && { color: colors.text }]}>{t.name}</Text>
            {t.earned ? null : <Text style={styles.how}>{t.how}</Text>}
          </View>
        ))}
      </View>
    </SystemWindow>
  );
}

const styles = StyleSheet.create({
  count: { color: colors.textDim, fontSize: 14, marginTop: -6, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 },
  cell: { width: '33.33%', alignItems: 'center', paddingHorizontal: 4 },
  medal: { width: 68, height: 68 },
  name: { color: colors.textDim, fontFamily: display, fontSize: 14, textAlign: 'center', marginTop: 6 },
  how: { color: colors.textDim, fontSize: 12, lineHeight: 16, textAlign: 'center', marginTop: 2 },
});

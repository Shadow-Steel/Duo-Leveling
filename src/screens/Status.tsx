import React, { useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import { DuelArena, DuoCard, LeagueCard } from '../components/Duel';
import { Sheet } from '../components/kit';
import { StatsCard } from '../components/Radar';
import { Trophies } from '../components/Trophies';
import { Bar, Label, MemberPicker, RankBadge, SystemWindow } from '../components/ui';
import { useFlow } from '../flow/context';
import { daysOf, daysSince, lastNDays, parseDay, statsFromState, Stats, weekTotals } from '../logic';
import { Block, blocksFor, clearedDaysOf, clearedFromState, clearedSince, seasonFor } from '../season';
import { colors, display, rankColors } from '../theme';
import { AppModel } from '../useApp';

function StatCell({ label, value }: { label: string; value: string | number }) {
  return (
    <View style={styles.cell}>
      <Label>{label}</Label>
      <Text style={styles.cellValue}>{value}</Text>
    </View>
  );
}

function H2HRow({ label, a, b }: { label: string; a: number; b: number }) {
  const aWins = a > b;
  const bWins = b > a;
  return (
    <View style={styles.h2hRow}>
      <Text style={[styles.h2hVal, { color: aWins ? colors.glow : colors.textDim, textAlign: 'left' }]}>
        {a}
        {aWins ? ' ◀' : ''}
      </Text>
      <Text style={styles.h2hLabel}>{label}</Text>
      <Text style={[styles.h2hVal, { color: bWins ? colors.rival : colors.textDim, textAlign: 'right' }]}>
        {bWins ? '▶ ' : ''}
        {b}
      </Text>
    </View>
  );
}

function Chart({ series }: { series: { color: string; days: Map<string, { pushups: number; abs: number }> }[] }) {
  const days = lastNDays(14);
  const max = Math.max(
    50,
    ...series.flatMap((s) =>
      days.map((d) => {
        const t = s.days.get(d);
        return t ? t.pushups + t.abs : 0;
      }),
    ),
  );
  return (
    <View>
      <View style={styles.chart}>
        {days.map((d) => (
          <View key={d} style={styles.chartCol}>
            <View style={styles.chartBars}>
              {series.map((s, i) => {
                const t = s.days.get(d);
                const v = t ? t.pushups + t.abs : 0;
                return (
                  <View
                    key={i}
                    style={{
                      width: series.length > 1 ? 6 : 10,
                      height: `${(v / max) * 100}%`,
                      backgroundColor: s.color,
                      borderRadius: 2,
                      marginHorizontal: 1,
                    }}
                  />
                );
              })}
            </View>
            <Text style={styles.chartLabel}>{parseDay(d).getDate()}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.chartGoal, { bottom: 18 + (110 * 50) / max }]} />
    </View>
  );
}

function PlayerCard({ name, s, color }: { name: string; s: Stats; color: string }) {
  return (
    <SystemWindow title="Status" accent={color}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{name}</Text>
          <Text style={[styles.title, { color: rankColors[s.rank.letter] }]}>
            {s.rank.letter}-Rank · {s.rank.title}
          </Text>
        </View>
        <RankBadge letter={s.rank.letter} size={42} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
        <Text style={styles.lv}>LV. {s.level}</Text>
        <Text style={styles.xp}>
          {s.xpIntoLevel}/{s.xpForNext} XP
        </Text>
      </View>
      <Bar value={s.xpIntoLevel} max={s.xpForNext} color={color} />
      <View style={styles.grid}>
        <StatCell label="Streak" value={`${s.streak}d`} />
        <StatCell label="Best" value={`${s.best}d`} />
        <StatCell label="Cleared" value={s.clearedDays} />
        <StatCell label="Pushups" value={s.totalPushups} />
        <StatCell label="Ab reps" value={s.totalAbs} />
        <StatCell label="Total XP" value={s.xp} />
      </View>
    </SystemWindow>
  );
}

const BLOCK_STATE = {
  complete: { mark: '◆', note: 'Perfect', color: colors.gold },
  live: { mark: '◈', note: 'Live', color: colors.glow },
  missed: { mark: '◇', note: 'Missed', color: colors.textDim },
  upcoming: { mark: '◇', note: 'Locked', color: colors.textDim },
};

/** Badges for clearing every single day of a two-month block. They sit beside XP ranks and never lower them. */
function Blocks({ mine, rival, year }: { mine: Block[]; rival?: { name: string; blocks: Block[] }; year: number }) {
  const earned = (b: Block[]) => b.filter((x) => x.state === 'complete').length;
  return (
    <SystemWindow title="Perfect blocks" accent={colors.gold}>
      <Text style={styles.blockIntro}>Clear every day of a two-month block in {year} to earn its badge.</Text>
      <View style={styles.grid}>
        {mine.map((b) => {
          const st = BLOCK_STATE[b.state];
          return (
            <View key={b.label} style={[styles.block, b.state === 'upcoming' && { opacity: 0.5 }]}>
              <Text style={[styles.blockMark, { color: st.color }]}>{st.mark}</Text>
              <Text style={styles.blockLabel}>{b.label}</Text>
              <Text style={styles.blockCount}>
                {b.cleared}/{b.length}
              </Text>
              <Text style={[styles.blockNote, { color: st.color }]}>{st.note}</Text>
            </View>
          );
        })}
      </View>
      <Text style={styles.legend}>
        You: {earned(mine)} of 6{rival ? ` · ${rival.name}: ${earned(rival.blocks)} of 6` : ''}
      </Text>
    </SystemWindow>
  );
}

export function Status({ app }: { app: AppModel }) {
  const profile = app.profile!;
  const { today } = app;
  const { me, myDays, freshDays, others, rival: opponent, duo, duel, league, won, trophies, covered, back } = useFlow();
  // Who the comparisons below are with: this week's opponent until the player picks someone.
  const [picked, setPicked] = useState<string | null>(null);
  const rival = others.find((o) => o.id === picked) ?? opponent;
  const them = useMemo(() => (rival ? statsFromState(rival, today) : null), [rival, today]);
  const theirDays = useMemo(() => (rival ? daysOf(rival) : null), [rival]);
  const myWeek = weekTotals(myDays, today);
  const theirWeek = theirDays ? weekTotals(theirDays, today) : null;
  const myBlocks = useMemo(() => blocksFor(clearedDaysOf(freshDays), today), [freshDays, today]);
  const theirBlocks = useMemo(
    () => (rival ? { name: rival.name, blocks: blocksFor(clearedSince(clearedFromState(rival), rival.fresh?.day), today) } : undefined),
    [rival, today],
  );

  return (
    <Sheet
      title="Stats and trophies"
      onBack={back}
      refresh={<RefreshControl refreshing={app.syncing} onRefresh={app.sync} tintColor={colors.glow} />}
    >
      <StatsCard app={app} />
      <PlayerCard name={profile.name} s={me} color={colors.glow} />

      {opponent && duel ? (
        <>
          {league.length > 2 ? (
            <LeagueCard league={league} me={profile.id} duel={duel} rival={opponent.name} />
          ) : null}
          <DuelArena duel={duel} rival={opponent.name} won={won} covered={covered} league={league.length > 2} />
        </>
      ) : null}
      <DuoCard duo={duo} members={others.length + 1} />
      <Trophies trophies={trophies} />

      {rival && them && theirWeek ? (
        <SystemWindow title="Head to head" accent={colors.rival}>
          <MemberPicker members={others} value={rival.id} onChange={setPicked} />
          <View style={styles.h2hRow}>
            <Text style={[styles.h2hName, { color: colors.glow, textAlign: 'left' }]}>{profile.name}</Text>
            <Text style={styles.h2hLabel}>vs</Text>
            <Text style={[styles.h2hName, { color: colors.rival, textAlign: 'right' }]}>{rival.name}</Text>
          </View>
          <H2HRow label="Level" a={me.level} b={them.level} />
          <H2HRow label="Streak" a={me.streak} b={them.streak} />
          <H2HRow label="Best streak" a={me.best} b={them.best} />
          <H2HRow label="Cleared this week" a={myWeek.cleared} b={theirWeek.cleared} />
          <H2HRow label="Reps this week" a={myWeek.reps} b={theirWeek.reps} />
          <H2HRow label="All-time reps" a={me.totalPushups + me.totalAbs} b={them.totalPushups + them.totalAbs} />
          <H2HRow label="Days cleared" a={me.clearedDays} b={them.clearedDays} />
        </SystemWindow>
      ) : null}

      <Blocks mine={myBlocks} rival={theirBlocks} year={seasonFor(today).year} />

      <SystemWindow title="Last 14 days">
        <Chart
          series={[
            { color: colors.glow, days: freshDays },
            ...(theirDays ? [{ color: colors.rival, days: daysSince(theirDays, rival?.fresh?.day) }] : []),
          ]}
        />
        <Text style={styles.legend}>Total reps per day. Dashed line = daily quest (50).</Text>
      </SystemWindow>

      {rival && them ? <PlayerCard name={rival.name} s={them} color={colors.rival} /> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  name: { color: colors.text, fontSize: 22, fontWeight: '800' },
  title: { fontFamily: display, fontSize: 13, marginTop: 2 },
  lv: { color: colors.text, fontFamily: display, fontSize: 16 },
  xp: { color: colors.textDim, fontFamily: display, fontSize: 13 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12 },
  cell: { width: '33.33%', paddingVertical: 10 },
  cellValue: { color: colors.text, fontSize: 22, fontWeight: '700', marginTop: 4 },
  h2hRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(127,147,181,0.25)',
  },
  h2hName: { flex: 1, fontWeight: '800', fontSize: 15 },
  h2hVal: { flex: 1, fontFamily: display, fontSize: 17 },
  h2hLabel: { color: colors.textDim, fontSize: 12, textAlign: 'center', flex: 1.4 },
  chart: { flexDirection: 'row', height: 128, alignItems: 'flex-end' },
  chartCol: { flex: 1, alignItems: 'center' },
  chartBars: { height: 110, flexDirection: 'row', alignItems: 'flex-end' },
  chartLabel: { color: colors.textDim, fontSize: 9, marginTop: 4, fontFamily: display },
  chartGoal: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.gold,
    opacity: 0.6,
  },
  blockIntro: { color: colors.textDim, fontSize: 13, textAlign: 'center' },
  block: { width: '33.33%', alignItems: 'center', paddingVertical: 8 },
  blockMark: { fontSize: 26 },
  blockLabel: { color: colors.text, fontFamily: display, fontSize: 12, marginTop: 2 },
  blockCount: { color: colors.textDim, fontFamily: display, fontSize: 12, marginTop: 2 },
  blockNote: { fontFamily: display, fontSize: 10, letterSpacing: 1, marginTop: 2 },
  legend: { color: colors.textDim, fontSize: 12, marginTop: 10 },
});

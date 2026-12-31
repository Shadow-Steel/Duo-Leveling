import React, { useEffect, useMemo, useRef } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { DuelCard, LeagueCard } from '../components/Duel';
import { Icon } from '../components/icons';
import { Card, LinkCard, Page, Section } from '../components/kit';
import { PartyCard } from '../components/Party';
import { Bar, SystemWindow } from '../components/ui';
import { BOSSES, cheeredBy, damageByDay, feedOf, newsOf, Raider, raidOf } from '../fit/raid';
import { useFlow } from '../flow/context';
import { useTimers } from '../flow/Stage';
import { FxView } from '../fx/FxView';
import { FxHandle } from '../fx/types';
import { daysOf, runEndingAt } from '../logic';
import { colors, display, displayBold } from '../theme';
import type { AppModel } from '../useApp';

/** You first, then the others in the order they joined the snapshot. */
const TINTS = [colors.glow, colors.gold, colors.rival, colors.fire, '#FF7AB6', '#6EE7B7', '#8FA3BF', '#F4A6FF', '#9BE15D', '#7FA8FF'];

function ago(at: number) {
  const mins = Math.max(0, Math.round((Date.now() / 1000 - at) / 60));
  if (mins < 2) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'Yesterday' : `${d} days ago`;
}

export function Party({ app, hit }: { app: AppModel; hit?: number }) {
  const { myDays, freshDays, others, duel, rival, league, covered, open } = useFlow();
  const { today, logs, extras, rest, fit } = app;
  const { id, name, groupCode } = app.profile!;
  const fx = useRef<FxHandle>(null);
  const { later } = useTimers();

  const tint = useMemo(
    () => new Map([id, ...others.map((o) => o.id).sort()].map((x, i) => [x, TINTS[i % TINTS.length]])),
    [id, others],
  );
  const raid = useMemo(() => {
    const party: Raider[] = [
      { id, name: 'You', days: myDays, raid: damageByDay(extras, today), rest },
      ...others.map((o) => ({
        id: o.id,
        name: o.name,
        days: daysOf(o),
        raid: o.raid,
        rest: new Set(Array.isArray(o.rest) ? o.rest : []),
      })),
    ];
    return raidOf(party, today);
  }, [id, myDays, extras, rest, others, today]);
  const feed = useMemo(() => {
    const mine = newsOf(logs, extras, id, today, (day) => runEndingAt(freshDays, day, rest).n);
    return feedOf({ id, name, feed: mine }, others);
  }, [logs, extras, id, name, today, rest, freshDays, others]);
  const most = Math.max(1, ...raid.damage.map((d) => d.points));

  // The blow of the session that was just finished lands once the boss is in sight.
  const shown = useRef(false);
  useEffect(() => {
    if (!hit || covered || shown.current) return;
    shown.current = true;
    later(() => fx.current?.play('hit', [`-${hit}`, colors.glow]), 700);
  }, [hit, covered, later]);

  const boss = BOSSES[raid.boss];
  return (
    <Page
      title="Party"
      sub={`Weekly raid, ${raid.daysLeft === 1 ? 'last day' : `${raid.daysLeft} days left`}`}
      refresh={<RefreshControl refreshing={app.syncing} onRefresh={app.sync} tintColor={colors.glow} />}
    >
      <SystemWindow>
        {covered ? (
          <View style={s.boss} />
        ) : (
          <FxView
            ref={fx}
            scene={{ type: 'boss', look: raid.boss, hurt: 1 - raid.left / raid.hp }}
            style={s.boss}
            label={`This week's boss, the ${boss}${raid.left ? '' : ', defeated'}`}
          />
        )}
        <View style={s.between}>
          <Text style={s.title}>{boss}</Text>
          <Text style={[s.hp, !raid.left && { color: colors.success }]}>{raid.left ? `${raid.left} HP` : 'Defeated'}</Text>
        </View>
        <View style={{ marginTop: 10 }}>
          <Bar value={raid.left} max={raid.hp} color={colors.danger} height={14} />
        </View>
      </SystemWindow>

      <Card>
        <Text style={s.title}>Damage this week</Text>
        <View style={{ marginTop: 8 }}>
          {raid.damage.map((d) => (
            <View key={d.id} style={s.damage} accessible accessibilityLabel={`${d.name}, ${d.points} damage`}>
              <Text style={[s.who, d.id === id && { color: colors.glow }]} numberOfLines={1}>
                {d.name}
              </Text>
              <View style={{ flex: 1 }}>
                <Bar value={d.points} max={most} color={tint.get(d.id)} height={8} />
              </View>
              <Text style={s.points}>{d.points}</Text>
            </View>
          ))}
        </View>
        <Text style={[s.dim, { marginTop: 8 }]}>
          A cleared quest does 10, a training session 30.{' '}
          {others.length ? 'Everyone helps, whatever their own goal is.' : 'A new boss comes every Monday.'}
        </Text>
      </Card>

      {groupCode ? null : (
        <LinkCard
          icon="party"
          title="Raid with friends"
          detail="Start a party or join one with a code. The boss gets stronger with every member"
          onPress={() => open({ kind: 'settings' })}
        />
      )}

      {feed.length ? (
        <>
          <Section title={others.length ? 'What your party did' : 'What you did'} />
          <Card style={{ paddingVertical: 6 }}>
            {feed.map((n, i) => {
              const mine = n.player === id;
              const on = fit.cheers.includes(n.id);
              const fans = mine ? cheeredBy(n.id, others) : [];
              return (
                <View key={n.id} style={[s.news, i > 0 && s.hair]}>
                  <View style={[s.face, { backgroundColor: tint.get(n.player) ?? colors.textDim }]}>
                    <Text style={s.letter}>{(n.name.trim()[0] ?? '?').toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.line}>
                      <Text style={{ fontWeight: '600' }}>{mine ? 'You' : n.name}</Text> {n.text}
                    </Text>
                    <Text style={[s.dim, fans.length > 0 && { color: colors.gold }]}>
                      {fans.length ? `${fans.join(', ')} cheered` : ago(n.at)}
                    </Text>
                  </View>
                  {mine ? null : (
                    <Pressable
                      onPress={() => app.cheer(n.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={`${on ? 'Cheered' : 'Cheer'} for ${n.name}, who ${n.text}`}
                      style={({ pressed }) => [s.cheer, pressed && { transform: [{ scale: 0.95 }] }]}
                    >
                      <Icon name="cheer" size={18} color={on ? colors.gold : colors.text} />
                      <Text style={[s.cheerText, on && { color: colors.gold }]}>{on ? 'Cheered' : 'Cheer'}</Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
          </Card>
        </>
      ) : null}

      <PartyCard app={app} />
      {!duel || !rival ? null : league.length > 2 ? (
        <LeagueCard league={league} me={id} duel={duel} rival={rival.name} onPress={() => open({ kind: 'stats' })} />
      ) : (
        <DuelCard duel={duel} rival={rival.name} onPress={() => open({ kind: 'stats' })} />
      )}
    </Page>
  );
}

const s = StyleSheet.create({
  boss: { height: 190 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 8 },
  title: { color: colors.text, fontFamily: display, fontSize: 18, lineHeight: 23, flexShrink: 1 },
  hp: { color: colors.danger, fontFamily: displayBold, fontSize: 18 },
  dim: { color: colors.textDim, fontSize: 14, lineHeight: 20 },
  damage: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  who: { width: 76, color: colors.text, fontSize: 15 },
  points: { width: 36, textAlign: 'right', color: colors.text, fontFamily: display, fontSize: 15 },
  news: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  hair: { borderTopWidth: 1, borderColor: colors.hair },
  face: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  letter: { color: colors.ink, fontFamily: displayBold, fontSize: 15 },
  line: { color: colors.text, fontSize: 15, lineHeight: 21 },
  cheer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.raised,
  },
  cheerText: { color: colors.text, fontSize: 14, fontWeight: '600' },
});

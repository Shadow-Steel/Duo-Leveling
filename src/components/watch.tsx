import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { dayKey, parseDay } from '../logic';
import { useFlow } from '../flow/context';
import { colors, displayBold } from '../theme';
import type { AppModel } from '../useApp';
import { BodyNow, hoursText, lastNights } from '../watch/body';
import { READINGS, WatchData } from '../watch/data';
import { openShortcuts } from '../watch/health';
import { RUN_SHORTCUT } from '../watch/shortcut';
import { Icon } from './icons';
import { Card, Cta, Field, Note, text } from './kit';
import { Line } from './Line';

// Whatever comes from the watch carries the same gold sign, so it never looks like something the player typed.

export function WatchChip({ children = 'From your watch' }: { children?: string }) {
  return (
    <View style={s.chip}>
      <Icon name="watch" size={16} color={colors.gold} />
      <Text style={s.chipText}>{children}</Text>
    </View>
  );
}

/** The numbers of today side by side, gold when they are why today is easier. */
export function BodyNumbers({ body }: { body: BodyNow }) {
  const list: [label: string, value: string | undefined, low: boolean][] = [
    ['Sleep', body.sleep === undefined ? undefined : hoursText(body.sleep), body.low.includes('sleep')],
    ['Resting heart rate', body.rest?.toString(), body.low.includes('heart')],
    ['Steps', body.steps?.toLocaleString('en'), false],
  ];
  return (
    <View style={s.numbers}>
      {list.map(([label, value, low]) =>
        value ? (
          <View key={label}>
            <Text style={[s.number, low && { color: colors.gold }]}>{value}</Text>
            <Text style={s.numberLabel}>{label}</Text>
          </View>
        ) : null,
      )}
    </View>
  );
}

const NIGHTS_H = 72;
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** A bar for each of the last seven nights, with a line at what is usual. */
export function Nights({ data, today, usual }: { data: WatchData; today: string; usual?: number }) {
  const nights = lastNights(data, today);
  const most = Math.max(540, ...nights.map((n) => n.min ?? 0)) * 1.04;
  const label =
    'Sleep: ' +
    nights.map((n) => `${SHORT_DAYS[parseDay(n.day).getDay()]} ${n.min ? hoursText(n.min) : 'not seen'}`).join(', ') +
    (usual ? `. Your usual is ${hoursText(usual)}` : '');
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}>
      <View style={s.nights}>
        {nights.map(({ day, min }) => (
          <View
            key={day}
            style={[
              s.night,
              { height: min ? (min / most) * NIGHTS_H : 3 },
              !min && { backgroundColor: 'rgba(255, 255, 255, 0.09)' },
              !!min && !!usual && min < usual - 60 && { backgroundColor: colors.gold },
            ]}
          />
        ))}
        {usual ? (
          <View style={[s.usual, { bottom: (usual / most) * NIGHTS_H }]}>
            {Array.from({ length: 28 }, (_, i) => (
              <View key={i} style={s.dash} />
            ))}
          </View>
        ) : null}
      </View>
      <View style={s.days}>
        {nights.map(({ day }) => (
          <Text key={day} style={s.dayName}>
            {SHORT_DAYS[parseDay(day).getDay()]}
          </Text>
        ))}
      </View>
    </View>
  );
}

const BEATS_W = 328;
const BEATS_H = 70;

/** The resting heart rate of each of the last eight weeks. */
export function Beats({ weeks }: { weeks: (number | undefined)[] }) {
  const [width, setWidth] = useState(BEATS_W);
  const known = weeks.filter((v): v is number => v !== undefined);
  const [low, high] = [Math.min(...known), Math.max(...known)];
  const points = weeks.flatMap((v, i): [number, number][] =>
    v === undefined
      ? []
      : [[8 + (i * (width - 16)) / (weeks.length - 1), 12 + ((high - v) / Math.max(4, high - low)) * (BEATS_H - 24)]],
  );
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Resting heart rate by week: ${weeks.map((v) => v ?? 'not seen').join(', ')}`}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: BEATS_H, marginTop: 8 }}
    >
      {points.slice(1).map((p, i) => (
        <Line key={i} from={points[i]} to={p} color={colors.danger} width={3} />
      ))}
      {points.map(([x, y], i) => (
        <View key={i} style={[s.beat, { left: x - 3.5, top: y - 3.5 }]} />
      ))}
    </View>
  );
}

// ---- Pasting on an iPhone --------------------------------------------------------------

/** Runs the shortcut and takes in the text that it copied. With `morning` it goes away once today's numbers are in. */
export function PasteCard({ app, morning, onDone }: { app: AppModel; morning?: boolean; onDone?: () => void }) {
  const { open } = useFlow();
  const { data, paste } = app.watch;
  const [typing, setTyping] = useState(false); // the phone didn't let the app read the clipboard
  const [typed, setTyped] = useState('');
  const [good, setGood] = useState('');
  const [bad, setBad] = useState<string[]>([]);

  const read = (value: string) => {
    const r = paste(value);
    if (typeof r === 'string') {
      setGood('');
      return setBad([r]);
    }
    setTyping(false);
    setTyped('');
    setBad(r.trouble);
    const names = READINGS.filter((x) => r.haul.on.includes(x.id)).map((x) => x.title.toLowerCase());
    setGood(`Got it: ${names.join(', ')}.`);
    if (!r.trouble.length) onDone?.();
  };
  const pasteNow = async () => {
    const value = await Clipboard.getStringAsync().catch(() => null);
    if (value === null) {
      setBad([]);
      return setTyping(true);
    }
    read(value);
  };

  if (morning && !bad.length && data.at && dayKey(new Date(data.at)) === app.today) return null;
  return (
    <Card>
      <Text style={text.title}>{morning ? 'How was your night?' : 'Paste your numbers'}</Text>
      <Text style={[text.dim, { marginTop: 4 }]}>
        Run your shortcut, come back, and tap Paste here. Your iPhone asks if that is okay.
      </Text>
      <View style={s.buttons}>
        <Cta quiet label="Run shortcut" onPress={() => openShortcuts(RUN_SHORTCUT)} style={s.half} />
        <Cta label="Paste here" onPress={pasteNow} style={s.half} />
      </View>
      {typing ? (
        <>
          <Field
            label="I could not reach what you copied. Hold your finger here and choose Paste."
            value={typed}
            onChangeText={setTyped}
            multiline
            style={{ maxHeight: 180 }}
          />
          <Cta quiet label="Read it" disabled={!typed.trim()} onPress={() => read(typed)} />
        </>
      ) : null}
      {good ? <Note>{good}</Note> : null}
      {bad.map((x) => (
        <Note key={x} bad>
          {x}
        </Note>
      ))}
      {onDone ? null : (
        <Text accessibilityRole="button" onPress={() => open({ kind: 'shortcut' })} style={s.link}>
          {data.at ? 'How the shortcut is made' : 'I have no shortcut yet'}
        </Text>
      )}
    </Card>
  );
}

const s = StyleSheet.create({
  buttons: { flexDirection: 'row', gap: 10, marginTop: 14 },
  half: { flex: 1, marginTop: 0, paddingHorizontal: 6 },
  link: {
    color: colors.glow,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 8,
    paddingVertical: 10,
  },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  chipText: { color: colors.gold, fontSize: 13, fontWeight: '600', flexShrink: 1 },
  numbers: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: colors.hair,
  },
  number: { color: colors.text, fontFamily: displayBold, fontSize: 20, lineHeight: 24, fontVariant: ['tabular-nums'] },
  numberLabel: { color: colors.textDim, fontSize: 13, marginTop: 2 },
  nights: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: NIGHTS_H, marginTop: 8 },
  night: {
    flex: 1,
    backgroundColor: '#5A4A9C',
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  usual: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between' },
  dash: { width: 6, height: 1.5, backgroundColor: 'rgba(255, 255, 255, 0.5)' },
  days: { flexDirection: 'row', gap: 6, marginTop: 5 },
  dayName: { flex: 1, textAlign: 'center', color: colors.textDim, fontSize: 13 },
  beat: { position: 'absolute', width: 7, height: 7, borderRadius: 3.5, backgroundColor: colors.danger },
});

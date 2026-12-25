import React, { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { ageOn, bmiFor, Bmi, inRange, isAdult, RANGE, round1, weightNow, withWeight } from '../../coach/body';
import { weightText } from '../../coach/plan';
import { GlowButton, SystemWindow } from '../../components/ui';
import { parseDay } from '../../logic';
import { daysBetween } from '../../season';
import { colors, display } from '../../theme';
import type { PageProps } from '../Coach';
import { coachStyles as cs, Field, toNumber } from './shared';

const SCALE = { from: 15, to: 35 };
const BAND_COLORS = ['#4f86cc', colors.success, colors.gold, '#ff7088'];
const TREND_POINTS = 24;

function BmiScale({ bmi }: { bmi: Bmi }) {
  const edges = [SCALE.from, ...bmi.limits, SCALE.to];
  const place = (v: number) => ((Math.max(SCALE.from, Math.min(SCALE.to, v)) - SCALE.from) / (SCALE.to - SCALE.from)) * 100;
  return (
    <View accessible accessibilityLabel={`BMI ${bmi.value}, ${bmi.band}`} style={{ marginTop: 12 }}>
      <View style={[styles.pointer, { left: `${place(bmi.value)}%` }]} />
      <View style={styles.scale}>
        {BAND_COLORS.map((c, i) => (
          <View key={c} style={{ flex: edges[i + 1] - edges[i], backgroundColor: c, borderRadius: 2 }} />
        ))}
      </View>
      <View style={{ height: 20 }}>
        {bmi.limits.map((l) => (
          <Text key={l} style={[styles.limit, { left: `${place(l)}%` }]}>
            {l}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** Weights over time. Points sit at their real distance in days, joined by a line of short pieces. */
function Trend({ weights }: { weights: [string, number][] }) {
  const [width, setWidth] = useState(0);
  const shown = weights.slice(-TREND_POINTS);
  const kgs = shown.map(([, kg]) => kg);
  const low = Math.min(...kgs) - 0.6;
  const high = Math.max(...kgs) + 0.6;
  const days = Math.max(1, daysBetween(shown[0][0], shown[shown.length - 1][0]));
  const H = 100;
  const points = shown.map(([d, kg]) => ({
    d,
    x: 6 + (daysBetween(shown[0][0], d) / days) * (width - 12),
    y: 6 + ((high - kg) / (high - low)) * (H - 12),
  }));
  return (
    <View
      style={{ height: H }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityLabel={`Weight from ${kgs[0]} to ${kgs[kgs.length - 1]} kg`}
    >
      {width
        ? points.map((p, i) => {
            const next = points[i + 1];
            const length = next ? Math.hypot(next.x - p.x, next.y - p.y) : 0;
            return (
              <React.Fragment key={p.d}>
                {next ? (
                  <View
                    style={{
                      position: 'absolute',
                      left: (p.x + next.x - length) / 2,
                      top: (p.y + next.y) / 2 - 1.5,
                      width: length,
                      height: 3,
                      backgroundColor: colors.glow,
                      transform: [{ rotate: `${Math.atan2(next.y - p.y, next.x - p.x)}rad` }],
                    }}
                  />
                ) : null}
                <View style={[styles.point, { left: p.x - 4, top: p.y - 4 }]} />
              </React.Fragment>
            );
          })
        : null}
    </View>
  );
}

const shortDate = (day: string) => parseDay(day).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const text = (n?: number) => (n === undefined ? '' : String(n));

export function Body({ app, facts }: PageProps) {
  const { coach, today } = app;
  const [kg, setKg] = useState(text(weightNow(coach)));
  const [cm, setCm] = useState(text(coach.height));
  const [age, setAge] = useState(text(ageOn(coach, today)));
  const [message, setMessage] = useState<string | null>(null);
  const bmi = bmiFor(coach, today);
  const adult = isAdult(coach, today);

  const save = () => {
    const [w, h, a] = [round1(toNumber(kg)), Math.round(toNumber(cm)), Math.floor(toNumber(age))];
    if (!inRange(w, RANGE.weight) || !inRange(h, RANGE.height) || !inRange(a, RANGE.age))
      return setMessage('Check the numbers: weight 30 to 250 kg, height 120 to 230 cm, age 10 to 100.');
    app.setCoach({
      weights: withWeight(coach, today, w),
      height: h,
      age: a === ageOn(coach, today) ? coach.age : { years: a, on: today },
    });
    setMessage('Saved. Only on this phone.');
  };
  const { weights } = coach;
  const last = weights[weights.length - 1];

  return (
    <>
      <SystemWindow title="Weight and height">
        <View style={cs.row}>
          <Field label="Weight, kg" value={kg} onChangeText={setKg} keyboardType="decimal-pad" maxLength={6} />
          <Field label="Height, cm" value={cm} onChangeText={setCm} keyboardType="decimal-pad" maxLength={5} />
          <Field label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" maxLength={3} />
        </View>
        <GlowButton label="Save today" solid onPress={save} style={{ marginTop: 12 }} />
        <Text style={[cs.dim, { marginTop: 10 }]} accessibilityLiveRegion="polite">
          {message ?? 'Only on this phone. Your party never sees it.'}
        </Text>
      </SystemWindow>

      {coach.age && !adult ? (
        <SystemWindow title="BMI">
          <Text style={cs.text}>BMI bands for adults do not fit people under 18, so the app does not show one.</Text>
        </SystemWindow>
      ) : bmi ? (
        <SystemWindow title="BMI">
          <View style={[cs.row, { gap: 12 }]}>
            <Text style={[cs.big, { fontSize: 34 }]}>{bmi.value.toFixed(1)}</Text>
            <Text style={cs.text}>{bmi.band}</Text>
          </View>
          <BmiScale bmi={bmi} />
          <Text style={[cs.dim, { marginTop: 8 }]}>
            Healthy for {coach.height} cm: {bmi.healthy[0]} to {bmi.healthy[1]} kg. BMI can't tell muscle from fat, so
            watch the trend as well.
          </Text>
          <View style={[cs.row, { marginTop: 12, gap: 12 }]}>
            <Text style={[cs.dim, { flex: 1 }]}>
              Use the lower limits for Asian, Middle Eastern, Black African or African-Caribbean backgrounds
            </Text>
            <Switch
              accessibilityLabel="Use the lower BMI limits"
              value={!!coach.lowBmi}
              onValueChange={(lowBmi) => app.setCoach({ lowBmi })}
              trackColor={{ true: colors.glow, false: 'rgba(127,147,181,0.35)' }}
              thumbColor={colors.text}
              {...({ activeThumbColor: colors.text } as object)} // the web version's name for the "on" colour
            />
          </View>
        </SystemWindow>
      ) : null}

      {last ? (
        <SystemWindow title="Weight trend">
          {weights.length > 1 ? (
            <>
              <Trend weights={weights} />
              <View style={[cs.row, { justifyContent: 'space-between', marginTop: 6 }]}>
                <Text style={cs.dim}>
                  {shortDate(weights.slice(-TREND_POINTS)[0][0])}: {weights.slice(-TREND_POINTS)[0][1]} kg
                </Text>
                <Text style={cs.text}>
                  {shortDate(last[0])}: {last[1]} kg
                </Text>
              </View>
            </>
          ) : (
            <Text style={cs.dim}>Save your weight again on another day, and the line starts here. Once a week is enough.</Text>
          )}
          {adult && weightText(facts) ? <Text style={[cs.dim, { marginTop: 8 }]}>{weightText(facts)}</Text> : null}
          <GlowButton
            label={`Remove ${last[1]} kg from ${shortDate(last[0])}`}
            small
            outline
            color={colors.textDim}
            onPress={() => app.setCoach({ weights: weights.slice(0, -1) })}
            style={{ marginTop: 12 }}
          />
        </SystemWindow>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  scale: { flexDirection: 'row', gap: 2, height: 12, marginTop: 10 },
  pointer: {
    position: 'absolute',
    top: 0,
    marginLeft: -6,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 9,
    borderColor: 'transparent',
    borderTopColor: '#fff',
  },
  limit: {
    position: 'absolute',
    top: 4,
    width: 40,
    marginLeft: -20,
    textAlign: 'center',
    color: colors.textDim,
    fontFamily: display,
    fontSize: 13,
  },
  point: { position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
});

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { weightNow } from '../coach/body';
import { GoalChart, niceDate } from '../components/GoalChart';
import { Icon } from '../components/icons';
import { Card, Chips, Cta, Fact, Field, Note, Option, Seg, Sheet, text, Tick } from '../components/kit';
import { Bar, SystemWindow } from '../components/ui';
import { WatchChip } from '../components/watch';
import { confirmDestructive } from '../confirm';
import { Goal, MAX_FOCUS } from '../fit/data';
import { logGoal, removeGoal, saveGoal, toggleGoalDay, toggleGoalStep } from '../fit/edit';
import { AREA_NAMES, AREAS } from '../fit/exercises';
import {
  complete,
  Draft,
  draftOf,
  goalFrom,
  goalShare,
  isBodyWeight,
  mainGoal,
  newDraft,
  numberText,
  paceOf,
  reached,
  readGoal,
  refuseWeight,
  stateText,
  tidy,
  toNumber,
  valueNow,
} from '../fit/goals';
import { LONG_DAYS, weekday } from '../fit/week';
import { useFlow } from '../flow/context';
import { useBack } from '../flow/useBack';
import { usePlan } from '../flow/usePlan';
import { addDays, parseDay } from '../logic';
import { PaceText } from '../screens/Plan';
import { colors, display } from '../theme';
import type { AppModel } from '../useApp';
import { canFill, isFilled } from '../watch/goals';
import { PHONE } from '../watch/health';
import { slow } from './Guide';

// ---- One goal --------------------------------------------------------------------------

export function GoalSheet({ app, id }: { app: AppModel; id: string }) {
  const { back, open, go } = useFlow();
  const { fit, today, setFit } = app;
  const { measures: m } = usePlan(app);
  const [value, setValue] = useState('');
  const g = fit.goals.find((x) => x.id === id);
  if (!g) return <Sheet title="Goal" onBack={back}>{null}</Sheet>;
  const leads = mainGoal(fit.goals, fit.main)?.id === id;
  const number = toNumber(value);

  const lead = () => {
    setFit({ main: id });
    go('plan', { note: `Your week now follows "${g.text}".` });
  };
  const remove = () =>
    confirmDestructive('Remove this goal?', 'What you wrote down for it goes too.', 'Remove', () => {
      back();
      setFit((f) => removeGoal(f, id));
    });

  return (
    <Sheet
      title={leads ? 'Main goal' : 'Goal'}
      onBack={back}
      footer={
        <>
          {leads ? null : <Cta label="Make this my main goal" onPress={lead} style={{ marginTop: 0 }} />}
          <View style={[s.row, { marginTop: 10 }]}>
            <Cta quiet label="Edit" onPress={() => open({ kind: 'wizard', id })} style={s.half} />
            <Cta quiet label="Remove" onPress={remove} style={s.half} />
          </View>
        </>
      }
    >
      <Text style={text.ask}>{g.text}</Text>
      {g.why ? <Text style={text.dim}>{g.why}</Text> : null}
      {isFilled(g, app.watch.data) ? (
        <View style={{ marginTop: 10 }}>
          <WatchChip>Your watch fills this in</WatchChip>
        </View>
      ) : null}
      {reached(g, m) ? (
        <SystemWindow accent={colors.gold}>
          <Text style={s.reached}>Goal reached</Text>
          <Text style={[text.dim, { textAlign: 'center', marginTop: 6 }]}>
            You said it, and you did it. What is next?
          </Text>
        </SystemWindow>
      ) : null}

      <Card>
        <View style={s.between}>
          <Text style={text.title}>{g.kind === 'number' ? numberText(g, valueNow(g, m)) : stateText(g, m)}</Text>
          <PaceText goal={g} measures={m} />
        </View>
        {g.kind === 'number' ? (
          <GoalChart goal={g} measures={m} />
        ) : g.kind === 'days' ? (
          <>
            <View style={{ marginTop: 12 }}>
              <Bar value={goalShare(g, m)} max={100} color={goalShare(g, m) >= 100 ? colors.success : colors.glow} />
            </View>
            <Cta
              label={g.did.includes(today) ? 'Done today. Tap to undo' : 'I did it today'}
              quiet={g.did.includes(today)}
              onPress={() => setFit((f) => toggleGoalDay(f, id, today))}
            />
          </>
        ) : (
          <View style={{ marginTop: 6 }}>
            {g.steps.map((step, i) => (
              <View key={`${i}${step.text}`}>
                <Tick
                  line={i > 0}
                  label={step.text}
                  on={step.done}
                  onPress={() => setFit((f) => toggleGoalStep(f, id, i))}
                />
                {step.done && step.seen ? (
                  <View style={s.seen}>
                    <WatchChip>{`Seen by your watch ${dayWords(step.seen, today)}`}</WatchChip>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        )}
      </Card>

      {g.kind !== 'number' ? null : g.auto === 'pushups' ? (
        <Card>
          <Text style={text.small}>This fills in by itself. I take your best day of the last two weeks.</Text>
        </Card>
      ) : g.auto && g.auto !== 'watch' ? (
        <Card>
          <Text style={text.small}>This follows the weight you save on the Body page.</Text>
          <Cta quiet label="Save my weight" onPress={() => open({ kind: 'coach', page: 'Body' })} />
        </Card>
      ) : (
        <Card>
          <Text style={text.dim}>Where are you now?</Text>
          <View style={[s.row, { marginTop: 8 }]}>
            <Field
              value={value}
              onChangeText={setValue}
              accessibilityLabel="Where are you now?"
              keyboardType="decimal-pad"
              maxLength={8}
              placeholder={`${tidy(valueNow(g, m))} ${g.unit}`}
              style={{ flex: 1, marginTop: 0 }}
            />
            <Cta
              quiet
              label="Save"
              disabled={!Number.isFinite(number)}
              onPress={() => {
                setFit((f) => logGoal(f, id, today, number));
                setValue('');
              }}
              style={{ marginTop: 0, width: 96, minHeight: 50 }}
            />
          </View>
        </Card>
      )}

      <Card>
        <Fact label="Date" value={g.date ? niceDate(g.date, true) : 'No date'} />
        <Fact label="Works on" value={g.focus.map((f) => AREA_NAMES[f]).join(', ')} />
      </Card>
    </Sheet>
  );
}

/** "today", "on Sunday" or "on 3 December" */
const dayWords = (day: string, today: string) =>
  day === today ? 'today' : `on ${day > addDays(today, -7) ? LONG_DAYS[weekday(day)] : niceDate(day, false)}`;

// ---- Writing one -----------------------------------------------------------------------

const KINDS: { kind: Goal['kind']; title: string; detail: string }[] = [
  { kind: 'number', title: 'I reach a number', detail: 'Reps, kilometres, minutes, kilos' },
  { kind: 'days', title: 'I do it often enough', detail: 'A number of days each week' },
  { kind: 'steps', title: 'I get there in steps', detail: 'Your own list to tick off' },
];
const STEP_HINTS = ['A first small step', 'Something harder', 'The goal itself'];
const MAX_STEPS = 6;
const LAST = 4;

function addMonths(day: string, n: number) {
  const d = parseDay(day);
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1, 12);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const [y, m] = [target.getFullYear(), target.getMonth() + 1];
  return `${y}-${String(m).padStart(2, '0')}-${String(Math.min(last, d.getDate())).padStart(2, '0')}`;
}

/** Four small steps: the goal, how to measure it, by when, and what to train for it. */
export function WizardSheet({ app, id }: { app: AppModel; id?: string }) {
  const { back, open, go } = useFlow();
  const { fit, today, coach } = app;
  const { measures } = usePlan(app);
  const old = fit.goals.find((g) => g.id === id);
  const [step, setStep] = useState(1);
  const [d, setDraft] = useState<Draft>(() =>
    old ? draftOf(old, mainGoal(fit.goals, fit.main)?.id === old.id) : newDraft(today, !fit.goals.length),
  );
  const set = (patch: Partial<Draft>) => setDraft((now) => ({ ...now, ...patch }));
  useBack(() => {
    if (step === 1) return false;
    setStep(step - 1);
    return true;
  });
  const refusal = step >= 2 && complete(d, 2, today) ? refuseWeight(d, coach, today) : null;
  const pace = step === 3 ? paceOf(d, today) : null;

  const next = () => {
    if (step === 1 && d.seen !== d.text) {
      const read = readGoal(d.text);
      // Start from what the app already knows.
      if (read.kind === 'number' && !read.from) {
        if (/day/.test(read.unit))
          read.from = String(
            valueNow({ id: '', text: '', focus: [], since: today, kind: 'number', unit: '', from: 0, to: 0, log: [], auto: 'pushups' }, measures) || '',
          );
        else if (read.unit === 'kg' && isBodyWeight({ ...read, text: d.text })) read.from = String(weightNow(coach) ?? '');
      }
      set({ ...read, seen: d.text, ...(read.kind === 'number' ? {} : { date: '' }) });
    }
    if (step < LAST) return setStep(step + 1);
    app.setFit((f) => saveGoal(f, goalFrom(d, f.goals.find((g) => g.id === id), today), d.main));
    const text = d.text.trim();
    go('plan', { note: d.main ? `Your week now follows "${text}".` : `"${text}" is on your plan.` });
  };
  const toggleFocus = (a: Draft['focus'][number]) => {
    const focus = d.focus.includes(a) ? d.focus.filter((x) => x !== a) : [...d.focus, a];
    if (focus.length <= MAX_FOCUS) set({ focus });
  };

  return (
    <Sheet
      key={step}
      title={id ? 'Edit goal' : 'New goal'}
      close={step === 1}
      onBack={() => (step > 1 ? setStep(step - 1) : back())}
      right={
        <Text style={text.dim}>
          {step} of {LAST}
        </Text>
      }
      above={
        <View style={s.steps}>
          {[1, 2, 3, 4].map((i) => (
            <View key={i} style={[s.step, i <= step && { backgroundColor: colors.glow }]} />
          ))}
        </View>
      }
      footer={
        <Cta
          label={step < LAST ? 'Continue' : 'Save goal'}
          disabled={!complete(d, step, today) || (!!refusal && step > 1)}
          onPress={next}
          style={{ marginTop: 0 }}
        />
      }
    >
      {step === 1 ? (
        <>
          <Text style={text.ask}>What do you want to be able to do?</Text>
          <Text style={text.dim}>Write it in your own words.</Text>
          <Field
            label="Your goal"
            value={d.text}
            onChangeText={(t) => set({ text: t.replace(/\n/g, ' ') })}
            multiline
            maxLength={80}
            placeholder="For example: run 5 km, or carry my shopping up the stairs without a break"
          />
          <Field
            label="Why it matters to you (if you like)"
            value={d.why}
            onChangeText={(why) => set({ why })}
            maxLength={90}
            placeholder="Your coach reminds you on hard days"
          />
        </>
      ) : step === 2 ? (
        <>
          <Text style={text.ask}>How will you know you did it?</Text>
          <Text style={text.dim}>"{d.text.trim()}"</Text>
          <View style={{ marginTop: 6 }}>
            {KINDS.map((k) => (
              <Option
                key={k.kind}
                title={k.title}
                detail={k.detail}
                on={d.kind === k.kind}
                onPress={() => set({ kind: k.kind })}
              />
            ))}
          </View>
          {d.kind === 'number' ? (
            <View style={[s.row, { alignItems: 'flex-end' }]}>
              <Field label="Now" value={d.from} onChangeText={(from) => set({ from })} keyboardType="decimal-pad" maxLength={8} style={{ flex: 1 }} />
              <Field label="Goal" value={d.to} onChangeText={(to) => set({ to })} keyboardType="decimal-pad" maxLength={8} style={{ flex: 1 }} />
              <Field label="Counted in" value={d.unit} onChangeText={(unit) => set({ unit })} maxLength={18} autoCapitalize="none" style={{ flex: 1.3 }} />
            </View>
          ) : d.kind === 'days' ? (
            <>
              <Text style={[text.dim, { marginTop: 18, marginBottom: 7 }]}>Days each week</Text>
              <Seg
                label="Days each week"
                options={[1, 2, 3, 4, 5, 6, 7].map((n) => [n, String(n)] as const)}
                value={d.perWeek}
                onChange={(perWeek) => set({ perWeek })}
              />
            </>
          ) : (
            <>
              <Text style={[text.dim, { marginTop: 18 }]}>Your steps, easiest first</Text>
              {d.steps.map((x, i) => (
                <Field
                  key={i}
                  value={x}
                  onChangeText={(t) => set({ steps: d.steps.map((y, j) => (i === j ? t : y)) })}
                  accessibilityLabel={`Step ${i + 1}`}
                  maxLength={70}
                  placeholder={STEP_HINTS[i] ?? 'Another step'}
                  style={{ marginTop: 8 }}
                />
              ))}
              {d.steps.length < MAX_STEPS ? (
                <Cta quiet label="Add a step" onPress={() => set({ steps: [...d.steps, ''] })} style={{ marginTop: 8 }} />
              ) : null}
            </>
          )}
          {canFill(d, app.watch.data, PHONE) && !(d.kind === 'number' && isBodyWeight(d)) ? (
            <View style={{ marginTop: 14 }}>
              <Tick
                line={false}
                label="Let my watch fill this in"
                on={d.watch}
                onPress={() => set({ watch: !d.watch })}
              />
            </View>
          ) : null}
          {refusal ? (
            <>
              <Note bad>{refusal.text}</Note>
              {refusal.body ? (
                <Cta quiet label="Save my numbers" onPress={() => open({ kind: 'coach', page: 'Body' })} />
              ) : null}
            </>
          ) : null}
        </>
      ) : step === 3 ? (
        <>
          <Text style={text.ask}>By when?</Text>
          <Text style={text.dim}>A date helps, but you do not need one.</Text>
          <Chips
            style={{ marginTop: 18 }}
            options={[
              [addDays(today, 42), '6 weeks'],
              [addDays(today, 84), '3 months'],
              [addDays(today, 182), '6 months'],
              ['', 'No date'],
            ]}
            value={d.date}
            onChange={(date) => set({ date })}
          />
          {d.date ? <DayChooser value={d.date} min={addDays(today, 1)} onChange={(date) => set({ date })} /> : null}
          {pace ? (
            <Card style={pace.ok ? undefined : slow}>
              <View style={s.between}>
                <Text style={[text.title, { flex: 1 }]}>
                  {pace.ok ? 'A pace your body can follow' : 'That is very fast'}
                </Text>
                <Icon name={pace.ok ? 'shield' : 'warn'} color={pace.ok ? colors.success : colors.gold} />
              </View>
              <Text style={[text.small, { marginTop: 8 }]}>
                {pace.text}{' '}
                {pace.ok
                  ? ''
                  : pace.weight
                    ? 'More than 1 kg a week is hard to keep up and not safe for everyone.'
                    : 'Pushing this hard is how people get hurt and stop.'}
              </Text>
              {pace.ok ? null : (
                <Cta quiet label={`Use ${niceDate(pace.date)} instead`} onPress={() => set({ date: pace.date })} />
              )}
              {pace.weight ? (
                <Text style={[text.dim, { marginTop: 10 }]}>Weight goals are for adults only.</Text>
              ) : null}
            </Card>
          ) : null}
        </>
      ) : (
        <>
          <Text style={text.ask}>What should your week work on?</Text>
          <Text style={text.dim}>I read this from your words. Change it if I got it wrong. Up to three.</Text>
          <Chips
            style={{ marginTop: 18 }}
            options={AREAS.map((a) => [a, AREA_NAMES[a]] as const)}
            value={d.focus}
            onChange={toggleFocus}
          />
          <View style={{ marginTop: 18 }}>
            <Tick label="Make this my main goal" on={d.main} onPress={() => set({ main: !d.main })} />
          </View>
          {/pain(?!t)|injur|hurt|rehab|surgery/i.test(d.text) ? (
            <Note bad>
              For pain or an injury, please see a doctor or physiotherapist first. This app cannot treat it.
            </Note>
          ) : null}
          <Card>
            <Text style={text.title}>{d.text.trim()}</Text>
            <View style={{ marginTop: 6 }}>
              <Fact
                label="Measure"
                value={
                  d.kind === 'number'
                    ? `${tidy(toNumber(d.from))} to ${tidy(toNumber(d.to))} ${d.unit}`
                    : d.kind === 'days'
                      ? `${d.perWeek} ${d.perWeek === 1 ? 'day' : 'days'} a week`
                      : `${d.steps.filter((x) => x.trim()).length} steps`
                }
              />
              <Fact label="Date" value={d.date ? niceDate(d.date, true) : 'No date'} />
            </View>
          </Card>
        </>
      )}
    </Sheet>
  );
}

/** A date without a calendar: small and large steps from the one that is chosen. */
function DayChooser({ value, min, onChange }: { value: string; min: string; onChange: (day: string) => void }) {
  const move = (day: string) => onChange(day < min ? min : day);
  const steps: [string, string, () => void][] = [
    ['− month', 'One month earlier', () => move(addMonths(value, -1))],
    ['− day', 'One day earlier', () => move(addDays(value, -1))],
    ['+ day', 'One day later', () => move(addDays(value, 1))],
    ['+ month', 'One month later', () => move(addMonths(value, 1))],
  ];
  return (
    <View style={{ marginTop: 18 }}>
      <Text style={text.dim}>Or choose the day</Text>
      <Text style={s.date} accessibilityLiveRegion="polite">
        {parseDay(value).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}
      </Text>
      <Chips
        grow
        style={{ flexWrap: 'nowrap' }}
        options={steps.map(([label]) => [label, label] as const)}
        value={null}
        onChange={(label) => steps.find(([l]) => l === label)![2]()}
      />
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  seen: { paddingLeft: 38, paddingBottom: 10 },
  half: { flex: 1, marginTop: 0 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  reached: { color: colors.gold, fontFamily: display, fontSize: 24, textAlign: 'center', marginTop: 6 },
  steps: { flexDirection: 'row', gap: 5, marginHorizontal: 16, marginBottom: 20 },
  step: { flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(255, 255, 255, 0.11)' },
  date: { color: colors.text, fontFamily: display, fontSize: 19, textAlign: 'center', marginVertical: 12 },
});

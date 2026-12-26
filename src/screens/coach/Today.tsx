import React, { useMemo, useState } from 'react';
import { Linking, StyleSheet, Text, TextInput, View } from 'react-native';
import { answer, greeting } from '../../coach/answers';
import { Feel, Trait } from '../../coach/data';
import { LineId, LINES } from '../../coach/lines';
import { insights, learned, planFor } from '../../coach/plan';
import { Pain } from '../../coach/injury';
import { Listed } from '../../components/kit';
import { GlowButton, Pill, SystemWindow } from '../../components/ui';
import { WatchChip } from '../../components/watch';
import type { Level } from '../../fit/data';
import { easyWeek, LEVEL_TITLES, LONG_DAYS, Session, weekday } from '../../fit/week';
import { useFlow } from '../../flow/context';
import { usePlan } from '../../flow/usePlan';
import { FxView } from '../../fx/FxView';
import { addDays, isCleared } from '../../logic';
import { colors } from '../../theme';
import type { AppModel } from '../../useApp';
import { activityOn, hoursText } from '../../watch/body';
import type { PageProps } from '../Coach';
import { coachStyles as cs, Item } from './shared';

export interface Message {
  who: 'player' | 'coach';
  text: string;
  call?: boolean; // offer to call an ambulance
}

const QUESTIONS = [
  'My plan today',
  'How did I sleep?',
  'Will I reach my goal in time?',
  'Am I getting fitter?',
  'What can I do at home?',
  'How is my weight goal?',
  'My wrist hurts',
  'I feel lazy',
  'Raise my speed',
];
const FEELS: { how: Feel; say: LineId }[] = [
  { how: 'Easy', say: 'easy' },
  { how: 'Right', say: 'right' },
  { how: 'Hard', say: 'hard' },
];
const KEEP_MESSAGES = 30;

export const CallButton = () => (
  <GlowButton
    label="Call 112"
    solid
    color={colors.danger}
    onPress={() => Linking.openURL('tel:112').catch(() => {})}
    style={{ marginTop: 10 }}
  />
);

/** How the pain is today, once a day from the day after it started. */
function PainCheck({ app, speak }: PageProps) {
  const injury = app.coach.injury;
  if (!injury || injury.since === app.today || injury.checks.some((c) => c.day === app.today)) return null;
  const check = (how: 'better' | 'same' | 'worse') => {
    const levels: Pain[] = ['mild', 'moderate', 'strong'];
    const step = how === 'better' ? -1 : how === 'worse' ? 1 : 0;
    // A warning sign stays until the player says a professional has looked at it.
    const pain = injury.warning && step < 0 ? injury.pain : levels[Math.max(0, Math.min(2, levels.indexOf(injury.pain) + step))];
    app.setCoach({ injury: { ...injury, pain, checks: [...injury.checks, { day: app.today, how }] } });
    speak(how);
  };
  return (
    <SystemWindow title={`How is your ${injury.area.toLowerCase()} today?`} accent={colors.gold}>
      <View style={cs.row}>
        {(['better', 'same', 'worse'] as const).map((how) => (
          <GlowButton
            key={how}
            label={how[0].toUpperCase() + how.slice(1)}
            small
            color={colors.gold}
            onPress={() => check(how)}
            style={{ flex: 1 }}
          />
        ))}
      </View>
    </SystemWindow>
  );
}

/** What the watch told the coach, next to what is usual for this player. */
function Seen({ app }: { app: AppModel }) {
  const { today, extras } = app;
  const { data } = app.watch;
  const { body } = usePlan(app);
  const yesterday = addDays(today, -1);
  const act = activityOn(data, today, extras) ?? activityOn(data, yesterday, extras);
  const row = (title: string, value: string, detail: string | undefined, low?: boolean) => (
    <Item key={title} title={title} detail={detail}>
      <Text style={[cs.big, low && { color: colors.gold }]}>{value}</Text>
    </Item>
  );
  const rows = [
    body.sleep !== undefined &&
      row(
        'Sleep last night',
        hoursText(body.sleep),
        body.usualSleep !== undefined ? `Your usual is ${hoursText(body.usualSleep)}` : undefined,
        body.low.includes('sleep'),
      ),
    body.rest !== undefined &&
      row(
        'Resting heart rate',
        String(body.rest),
        body.usualRest !== undefined ? `Your usual is ${body.usualRest}` : undefined,
        body.low.includes('heart'),
      ),
    act &&
      row(
        `${act.name} ${act.day === today ? 'today' : 'yesterday'}`,
        `${act.min} min`,
        act.hr ? `Average ${act.hr} beats a minute` : undefined,
      ),
  ].filter(Boolean);
  if (!data.brand || !rows.length) return null;
  return (
    <SystemWindow title="What I see" right={<WatchChip />}>
      {rows}
      {(body.rest ?? 0) > 100 ? (
        <Text style={[cs.dim, { marginTop: 10, color: colors.gold }]}>
          Your resting heart rate is above 100. If it stays there, tell a doctor.
        </Text>
      ) : null}
    </SystemWindow>
  );
}

/** What the coach did to today's session and why, and the player's last word on it. */
function Changes({ app, session }: { app: AppModel; session: Session | null }) {
  const { open } = useFlow();
  const { fit, today, coach, setFit } = app;
  const { level, week } = usePlan(app);
  const check = fit.check?.day === today ? fit.check : { day: today };
  const later = week.find((w) => w.cut && w.day > weekday(today));
  if (!session && !later) return null;
  const because = (cut: Session['cut']) => (cut ? `, because ${cut.name.toLowerCase()} was cardio too` : '');
  const list = [
    session && level === 'light'
      ? "Easy mobility in place of today's session"
      : session?.kind === 'run' && (level === 'less' || session.cut)
        ? `A shorter run today${because(session.cut)}`
        : session?.kind === 'lift' && level === 'less' && 'One set fewer on every exercise today',
    later && `A shorter run on ${LONG_DAYS[later.day]}${because(later.cut)}`,
    easyWeek(fit, today) && session?.kind === 'lift' && 'One set fewer this week, because last week felt too hard',
    coach.injury && `Nothing that loads your ${coach.injury.area.toLowerCase()}`,
  ].filter((x): x is string => !!x);
  const choose = (choice: Level) => setFit({ check: { ...check, choice } });
  return (
    <SystemWindow title={level ? LEVEL_TITLES[level] : 'How are you today?'}>
      <Text style={cs.dim}>What I changed</Text>
      <Listed items={list.length ? list : ['Nothing today. Full session.']} icon="ok" />
      {session ? (
        <View style={[cs.row, { marginTop: 12 }]}>
          <GlowButton
            label="I feel fine, full session"
            small
            solid={level === 'full'}
            onPress={() => choose('full')}
            style={styles.choice}
          />
          <GlowButton
            label="Make it an easy day"
            small
            solid={level === 'light'}
            onPress={() => choose('light')}
            style={styles.choice}
          />
        </View>
      ) : null}
      {level ? null : (
        <GlowButton
          label="Let me ask three questions"
          small
          outline
          onPress={() => open({ kind: 'check' })}
          style={{ marginTop: 8 }}
        />
      )}
      <Text style={[cs.dim, { marginTop: 10 }]}>
        {app.watch.data.brand
          ? 'You always decide. These are estimates from your own numbers, not medical advice. If your resting heart rate stays above 100, tell a doctor. Some medicines, such as beta blockers, keep it low, so then go by how you feel.'
          : 'You always decide. These are estimates, not medical advice.'}
      </Text>
    </SystemWindow>
  );
}

export function Today({
  app,
  facts,
  speak,
  talking,
  speakNow,
  quiet,
  chat,
  setChat,
  openInjury,
}: PageProps & {
  talking: boolean;
  speakNow: (id: LineId) => void;
  quiet: () => void;
  chat: Message[];
  setChat: React.Dispatch<React.SetStateAction<Message[]>>;
  openInjury: () => void;
}) {
  const { me, duo, covered, celebrate, train, startSession } = useFlow();
  const { coach, today } = app;
  const { done } = usePlan(app);
  const [question, setQuestion] = useState('');
  const [hurt, setHurt] = useState(false);
  const known = useMemo(() => insights(facts), [facts]);
  const plan = useMemo(() => planFor(facts, known), [facts, known]);
  const traits = useMemo(() => learned(known), [known]);
  const cleared = isCleared(me.today);
  const hello = greeting(facts, cleared);
  const [upper, core] = plan.swap ?? ['Pushups', app.profile!.abExercise];
  const extraDone = app.extras.some((e) => e.day === today && e.name === plan.extra?.name);
  const session = plan.session;
  const felt = coach.feel.find(([d]) => d === today)?.[1];
  const trained = me.today.pushups + me.today.abs > 0;

  const ask = (text: string) => {
    const q = text.trim();
    if (!q) return;
    const reply = answer(facts, q, duo.days);
    setQuestion('');
    setHurt(!!reply.hurt);
    setChat((m) =>
      [
        ...m,
        { who: 'player' as const, text: q },
        { who: 'coach' as const, text: reply.text, call: reply.say === 'emergency' || reply.say === 'dizzy' },
      ].slice(-KEEP_MESSAGES),
    );
    // Named a sore spot and nothing else hurts yet: start on the safe side with mild pain.
    if (reply.hurt && reply.hurt !== 'somewhere' && !coach.injury)
      app.setCoach({ injury: { area: reply.hurt, pain: 'mild', warning: false, since: today, checks: [] } });
    speak(reply.say);
  };

  const feel = (how: Feel, say: LineId) => {
    app.setCoach({ feel: [...coach.feel.filter(([d]) => d !== today), [today, how] as [string, Feel]].slice(-60) });
    speak(say);
  };

  const target = (done: number, goal: number) => (
    <Text style={[cs.big, done >= goal && { color: colors.success }]}>
      {done ? `${done} / ` : ''}
      {goal}
    </Text>
  );

  return (
    <>
      <SystemWindow>
        {covered ? (
          <View style={styles.mask} />
        ) : (
          <FxView scene={{ type: 'coach', talking }} style={styles.mask} label="The coach" />
        )}
        <Text style={styles.hello}>{hello.text}</Text>
        <View style={[cs.row, { marginTop: 12 }]}>
          <GlowButton
            label={talking ? 'Stop' : 'Say it'}
            small
            onPress={() => (talking ? quiet() : speakNow(hello.say))}
            style={{ flex: 1 }}
          />
          <GlowButton
            label={coach.voice ? 'Voice on' : 'Voice off'}
            small
            outline={!coach.voice}
            onPress={() => {
              if (coach.voice) quiet();
              app.setCoach({ voice: !coach.voice });
            }}
            style={{ flex: 1 }}
          />
        </View>
      </SystemWindow>

      <PainCheck app={app} facts={facts} speak={speak} />
      <Seen app={app} />
      <Changes app={app} session={done ? null : session} />

      {plan.kind === 'rest' ? (
        <SystemWindow title="Rest day" accent={colors.danger}>
          <Text style={cs.text}>No workout today. See a doctor or physiotherapist before you train again.</Text>
          <GlowButton label="Open the injury guide" small onPress={openInjury} style={{ marginTop: 12 }} />
        </SystemWindow>
      ) : (
        <SystemWindow
          title={plan.kind === 'recovery' ? 'Recovery quest' : "Today's plan"}
          accent={plan.kind === 'recovery' ? colors.gold : colors.glow}
        >
          <Item title={upper} detail={plan.pushups > 20 ? 'Your own target. 20 clears the quest' : undefined}>
            {target(me.today.pushups, plan.pushups)}
          </Item>
          <Item title={core} detail={plan.abs > 30 ? 'Your own target. 30 clears the quest' : undefined}>
            {target(me.today.abs, plan.abs)}
          </Item>
          {done ? (
            <Item title={done.name} detail={`Training, ${done.amount} min`}>
              <Text style={[cs.itemTitle, { color: colors.success }]}>Done</Text>
            </Item>
          ) : session ? (
            <Item title={session.name} detail={`Training, about ${session.minutes} min`}>
              <GlowButton label="Start" small onPress={() => startSession(session.day)} />
            </Item>
          ) : null}
          {plan.extra ? (
            <Item
              title={`${plan.extra.name}, ${plan.extra.amount} ${plan.extra.unit}`}
              detail={`Extra for ${plan.extra.stat}${plan.extra.desc ? `. ${plan.extra.desc}` : ''}`}
            >
              {extraDone ? (
                <Text style={[cs.itemTitle, { color: colors.success }]}>Done</Text>
              ) : (
                <GlowButton
                  label="Did it"
                  small
                  onPress={() => {
                    const e = plan.extra!;
                    const r = app.addExtra(today, e.name, e.unit, e.amount, e.desc);
                    if (r && r.levelAfter > r.levelBefore) celebrate(r);
                  }}
                />
              )}
            </Item>
          ) : null}
          {trained ? (
            <>
              <Text style={[cs.dim, { marginTop: 10, marginBottom: 8 }]}>How did training feel?</Text>
              <View style={cs.row}>
                {FEELS.map(({ how, say }) => (
                  <GlowButton
                    key={how}
                    label={how}
                    small
                    solid={felt === how}
                    onPress={() => feel(how, say)}
                    style={{ flex: 1 }}
                  />
                ))}
              </View>
              {felt ? <Text style={[cs.dim, { marginTop: 8 }]}>{LINES[FEELS.find((f) => f.how === felt)!.say]}</Text> : null}
            </>
          ) : (
            <GlowButton label="Start quest" solid onPress={train} style={{ marginTop: 12 }} />
          )}
        </SystemWindow>
      )}

      <SystemWindow title="Ask the coach">
        {chat.length ? (
          chat.map((m, i) => (
            <View key={i} style={[styles.say, m.who === 'player' && styles.mine]}>
              <Text style={cs.text}>{m.text}</Text>
              {m.call ? <CallButton /> : null}
            </View>
          ))
        ) : (
          <Text style={cs.dim}>What do you need? Type it, or use the microphone on your keyboard.</Text>
        )}
        {hurt ? (
          <GlowButton label="Open the injury guide" color={colors.gold} onPress={openInjury} style={{ marginTop: 10 }} />
        ) : null}
        <View style={[cs.wrap, { marginTop: 12 }]}>
          {QUESTIONS.map((q) => (
            <Pill key={q} label={q} onPress={() => ask(q)} />
          ))}
        </View>
        <View style={[cs.row, { marginTop: 10 }]}>
          <TextInput
            value={question}
            onChangeText={setQuestion}
            onSubmitEditing={() => ask(question)}
            placeholder="Ask about your training"
            placeholderTextColor={colors.textDim}
            accessibilityLabel="Ask the coach"
            returnKeyType="send"
            maxLength={200}
            style={[cs.input, { flex: 1, marginTop: 0 }]}
          />
          <GlowButton label="Ask" small disabled={!question.trim()} onPress={() => ask(question)} />
        </View>
      </SystemWindow>

      <SystemWindow title="What I've learned about you">
        {traits.map((t) => (
          <Item key={t.id} title={t.title} detail={t.detail}>
            <Pill
              label="Forget"
              onPress={() => app.setCoach({ forgot: [...new Set<Trait>([...coach.forgot, t.id])] })}
            />
          </Item>
        ))}
        {traits.length ? null : <Text style={cs.dim}>Nothing yet. I learn as you train.</Text>}
        {coach.forgot.length ? (
          <GlowButton
            label="Learn everything again"
            small
            outline
            onPress={() => app.setCoach({ forgot: [] })}
            style={{ marginTop: 10 }}
          />
        ) : null}
        <Text style={[cs.dim, { marginTop: 10 }]}>This stays on your phone.</Text>
      </SystemWindow>
    </>
  );
}

const styles = StyleSheet.create({
  choice: { flex: 1, minHeight: 58, paddingHorizontal: 8 },
  mask: { height: 122, marginHorizontal: -8, marginTop: -4 },
  hello: { color: colors.text, fontSize: 17, lineHeight: 24, marginTop: 10, textAlign: 'center' },
  say: {
    backgroundColor: '#132c56',
    paddingVertical: 10,
    paddingHorizontal: 13,
    borderRadius: 12,
    borderTopLeftRadius: 4,
    marginBottom: 8,
    marginRight: 24,
  },
  mine: { backgroundColor: '#2a2358', borderTopLeftRadius: 12, borderTopRightRadius: 4, marginRight: 0, marginLeft: 44 },
});

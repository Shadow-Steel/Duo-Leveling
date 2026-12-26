import React, { useEffect, useRef, useState } from 'react';
import { RefreshControl, ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../components/icons';
import { Card, Cta, IconBox, Listed, ListRow, Note, Numbered, Sheet, text, Tick } from '../components/kit';
import { SystemWindow } from '../components/ui';
import { PasteCard } from '../components/watch';
import { confirmDestructive } from '../confirm';
import { useFlow } from '../flow/context';
import { colors } from '../theme';
import type { AppModel } from '../useApp';
import { isSilent, updateText } from '../watch/body';
import { Brand, BRAND_IDS, BRANDS, Reading, READINGS, Works } from '../watch/data';
import { canOpenShortcuts, HEALTH_CONNECT, openHealth, openShortcuts, PHONE } from '../watch/health';
import { Find, NEW_SHORTCUT, recipe, SHORTCUT, SHORTCUT_URL } from '../watch/shortcut';
import type { Connected } from '../watch/useWatch';
import { openLink } from './Guide';

const iphone = PHONE === 'iphone';

const MARKS: Record<Works, { text: string; color: string; tint: string }> = {
  yes: { text: 'Works', color: colors.success, tint: 'rgba(77, 255, 184, 0.13)' },
  part: { text: iphone ? 'With a shortcut' : 'Partly', color: colors.glow, tint: 'rgba(79, 195, 255, 0.13)' },
  test: { text: 'Needs a test', color: colors.gold, tint: 'rgba(255, 209, 102, 0.13)' },
  no: { text: 'Not possible', color: '#FF9AAD', tint: 'rgba(255, 107, 134, 0.13)' },
};
const TITLES: Record<Works, string> = {
  yes: 'This works',
  part: iphone ? 'Works with a shortcut' : 'Works, with limits',
  test: 'We need to try it',
  no: 'This does not work',
};
const PRIVATE = [
  'I only read. I never change anything in your health app.',
  'The numbers stay on this phone. Your party never sees them.',
  'No watch? Everything also works with three taps a day.',
];

/** The connection, and the brands to choose from. */
export function WatchSheet({ app }: { app: AppModel }) {
  const { back, open } = useFlow();
  const { data, busy, lost, refresh, disconnect } = app.watch;
  const brand = data.brand && BRANDS[data.brand];
  useEffect(() => {
    if (!iphone) refresh();
  }, [refresh]);
  const forget = () =>
    confirmDestructive(
      'Disconnect your watch?',
      `I forget its numbers on this phone. Goals and weights that it filled in stay.${iphone ? '' : ' To take back the permission too, open Health Connect.'}`,
      'Disconnect',
      disconnect,
    );
  return (
    <Sheet
      title="Your watch"
      onBack={back}
      refresh={
        brand && !iphone ? (
          <RefreshControl refreshing={busy} onRefresh={() => refresh(true)} tintColor={colors.glow} />
        ) : undefined
      }
    >
      {brand ? (
        <>
          <SystemWindow
            title={lost ? brand.name : `${brand.name}, connected`}
            right={lost ? undefined : <Icon name="ok" color={colors.success} />}
            style={{ marginTop: 0 }}
          >
            <Text style={text.dim}>{busy ? 'Reading your numbers...' : updateText(data, app.today)}</Text>
          </SystemWindow>
          {lost ? (
            <>
              <Note bad>Android no longer lets me read your health data. Allow it again to go on.</Note>
              <Cta quiet label="Allow again" onPress={() => open({ kind: 'brand', brand: data.brand! })} />
            </>
          ) : isSilent(data) && !busy ? (
            <Note bad>
              {iphone
                ? 'Nothing for the last days was in the text. Check that your watch writes into Apple Health.'
                : `${brand.app} has not shared anything yet. Open it, check that Health Connect is on, and then pull down here.`}
            </Note>
          ) : null}
          {iphone ? <PasteCard app={app} /> : null}
        </>
      ) : iphone && !canOpenShortcuts() ? (
        <Note bad>A watch can only connect in the Android app or on an iPhone, not in this browser.</Note>
      ) : null}

      <Card style={{ paddingVertical: 4 }}>
        {BRAND_IDS.map((id, i) => {
          const b = BRANDS[id];
          const mark = MARKS[b[PHONE].works];
          return (
            <ListRow
              key={id}
              first={!i}
              title={b.name}
              mark={<Text style={[s.mark, { color: mark.color, backgroundColor: mark.tint }]}>{mark.text}</Text>}
              detail={b[PHONE].text}
              left={<IconBox name="watch" color={colors.gold} />}
              onPress={() => open({ kind: 'brand', brand: id })}
            />
          );
        })}
      </Card>
      <Card>
        <Text style={text.title}>What stays private</Text>
        <Listed items={PRIVATE} />
      </Card>
      {brand ? <Cta quiet label="Disconnect" color={colors.danger} onPress={forget} /> : null}
    </Sheet>
  );
}

const PROBLEM: Record<Exclude<Connected, 'ok'>, string> = {
  denied:
    'Android has not given me permission. If it did not ask you anything, open Health Connect, choose App permissions, then Duo Leveling, and allow what you want. Then tap Connect again.',
  install: "Your phone needs Google's free Health Connect app first. Install it, then tap Connect again.",
  none: 'This phone has no Health Connect. It needs Android 9 or newer.',
};

/** What one brand shares on this phone, how to turn it on, and what the app may read. */
export function BrandSheet({ app, brand }: { app: AppModel; brand: Brand }) {
  const { back, open } = useFlow();
  const { data, connect } = app.watch;
  const b = BRANDS[brand];
  const { works, text: what, reads } = b[PHONE];
  const mine = data.brand === brand;
  const [on, setOn] = useState<Reading[]>(() => (mine ? reads.filter((r) => data.on.includes(r)) : reads));
  const [problem, setProblem] = useState<Exclude<Connected, 'ok'> | null>(null);
  const [busy, setBusy] = useState(false);
  const page = useRef<ScrollViewInstance>(null);
  // What went wrong stands above the button, which moves down for it.
  useEffect(() => {
    if (!problem) return;
    const t = setTimeout(() => page.current?.scrollToEnd({ animated: true }), 100);
    return () => clearTimeout(t);
  }, [problem]);

  const save = async () => {
    setBusy(true);
    setProblem(null);
    const r = await connect(brand, on).catch((): Connected => 'denied');
    setBusy(false);
    if (r !== 'ok') return setProblem(r);
    back();
    // The shortcut has to bring what was just chosen.
    if (iphone && (!mine || on.some((x) => !data.on.includes(x)))) open({ kind: 'shortcut' });
  };
  const toggle = (r: Reading) => setOn(on.includes(r) ? on.filter((x) => x !== r) : [...on, r]);

  if (works === 'no')
    return (
      <Sheet title={b.name} onBack={back}>
        <Text style={text.ask}>{TITLES[works]}</Text>
        <Text style={text.body}>{what}</Text>
        <Card>
          <Text style={text.title}>What you can do instead</Text>
          <Text style={[text.small, { marginTop: 8 }]}>
            Tell me how you slept and feel each morning. Three taps give the coach most of what it needs.
          </Text>
          <Cta quiet label="Do it now" onPress={() => open({ kind: 'check' })} />
        </Card>
      </Sheet>
    );
  return (
    <Sheet
      title={b.name}
      onBack={back}
      scrollRef={page}
      footer={
        <>
          {problem ? (
            <View style={{ marginBottom: 14 }}>
              <Note bad style={{ marginTop: 0 }}>
                {PROBLEM[problem]}
              </Note>
              {problem === 'none' ? null : (
                <Cta
                  quiet
                  label={problem === 'install' ? 'Get Health Connect' : 'Open Health Connect'}
                  onPress={() => (problem === 'install' ? openLink(HEALTH_CONNECT) : openHealth())}
                />
              )}
            </View>
          ) : null}
          <Cta
            label={busy ? 'One moment...' : mine ? 'Save' : 'Connect'}
            disabled={!on.length || busy}
            onPress={save}
            style={{ marginTop: 0 }}
          />
        </>
      }
    >
      <Text style={text.ask}>{TITLES[works]}</Text>
      <Text style={text.body}>{what}</Text>
      <Card>
        <Text style={text.title}>How to connect</Text>
        <Numbered
          items={
            iphone
              ? [
                  SHORTCUT_URL
                    ? "Add the Duo Leveling shortcut once. Apple's free Shortcuts app opens it."
                    : "Make the Duo Leveling shortcut once, in Apple's free Shortcuts app. I show you each step.",
                  'Allow it to read the numbers you choose below.',
                  'Tap the shortcut in the morning, then tap Paste here. That is all.',
                ]
              : [...b.how, 'Come back here, tap Connect, and Android asks what I may read.']
          }
        />
      </Card>
      <Card>
        <Text style={text.title}>What may I read?</Text>
        <View style={{ marginTop: 6 }}>
          {READINGS.filter((r) => reads.includes(r.id)).map((r, i) => (
            <Tick
              key={r.id}
              line={i > 0}
              label={r.title}
              detail={r.why}
              on={on.includes(r.id)}
              onPress={() => toggle(r.id)}
            />
          ))}
        </View>
      </Card>
    </Sheet>
  );
}

// ---- The shortcut on an iPhone ---------------------------------------------------------

const findText = (f: Find) =>
  `Type is ${f.type}. Start Date is in the last 7 days.${f.group ? ` Group By ${f.group}.` : ''}`;

/** How to add or make the shortcut, step by step, for the readings that the player chose. */
export function ShortcutSheet({ app }: { app: AppModel }) {
  const { back } = useFlow();
  const { data } = app.watch;
  const finds = recipe(data.brand ?? 'apple', data.on);
  return (
    <Sheet title="Your shortcut" onBack={back}>
      <Text style={text.ask}>{SHORTCUT_URL ? 'Add the shortcut once' : 'Make the shortcut once'}</Text>
      <Text style={text.body}>
        Apple keeps your health numbers to itself, but its own free Shortcuts app may read them. The shortcut copies
        them, and you paste them here.
      </Text>
      {SHORTCUT_URL ? (
        <Cta label="Add the shortcut" onPress={() => openLink(SHORTCUT_URL)} />
      ) : (
        <>
          <Card>
            <Text style={text.title}>1. Start a new shortcut</Text>
            <Text style={s.step}>
              Tap its name at the top and call it <Text style={s.strong}>{SHORTCUT}</Text>.
            </Text>
            <Cta quiet label="Open Shortcuts" onPress={() => openShortcuts(NEW_SHORTCUT)} />
          </Card>
          <Card>
            <Text style={text.title}>
              2. Add "Find Health Samples"{finds.length > 1 ? `, ${finds.length} times` : ''}
            </Text>
            <Text style={s.step}>
              Search for that action. {finds.length > 1 ? 'Set them up like this:' : 'Set it up like this:'}
            </Text>
            {finds.map((f, i) => (
              <ListRow key={f.word} first={!i} title={f.word} detail={findText(f)} />
            ))}
          </Card>
          <Card>
            <Text style={text.title}>3. Add one "Text" action</Text>
            <Text style={s.step}>
              Type the white words. For each blue one, tap Select Variable and choose the result under the{' '}
              {finds.length > 1 ? 'right action' : 'action'}. Then tap the blue bubble and choose what it says here.
              Every one goes on its own line.
            </Text>
            <View style={s.paper}>
              {finds.map((f) => (
                <View key={f.word} style={{ gap: 4 }}>
                  <Text style={s.typed}>{f.word}</Text>
                  {f.properties.map((p) => (
                    <Text key={p} style={s.bubble}>
                      {p}
                    </Text>
                  ))}
                </View>
              ))}
            </View>
          </Card>
          <Card>
            <Text style={text.title}>4. Add "Copy to Clipboard"</Text>
            <Text style={s.step}>
              Then tap the play button once, and allow everything it asks. If it stops, open Settings, Apps, Shortcuts,
              Advanced, and turn on Allow Sharing Large Amounts of Data.
            </Text>
          </Card>
        </>
      )}
      <PasteCard app={app} onDone={back} />
    </Sheet>
  );
}

const s = StyleSheet.create({
  mark: {
    fontSize: 13,
    fontWeight: '600',
    borderRadius: 6,
    overflow: 'hidden',
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  step: { ...text.small, marginTop: 8 },
  strong: { fontWeight: '700' },
  paper: { gap: 10, marginTop: 12, padding: 14, borderRadius: 12, backgroundColor: colors.inset },
  typed: { color: colors.text, fontSize: 15.5, lineHeight: 22 },
  bubble: {
    alignSelf: 'flex-start',
    color: colors.glow,
    fontSize: 14,
    fontWeight: '600',
    borderRadius: 7,
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 3,
    backgroundColor: 'rgba(79, 195, 255, 0.14)',
  },
});

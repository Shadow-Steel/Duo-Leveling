import * as Haptics from 'expo-haptics';
import React, { ReactNode, Ref } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControlProps,
  ScrollView,
  ScrollViewInstance,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { colors, display, displayBold } from '../theme';
import { Icon, IconName } from './icons';

// The parts that the tabs and full-screen pages are built from.

const tap = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

// ---- Pages -----------------------------------------------------------------------------

/** One of the five tabs. */
export function Page({
  title,
  sub,
  right,
  top,
  children,
  refresh,
  scrollRef,
}: {
  title?: string;
  sub?: string;
  right?: ReactNode;
  top?: ReactNode; // in place of the title
  children: ReactNode;
  refresh?: React.ReactElement<RefreshControlProps>;
  scrollRef?: Ref<ScrollViewInstance>;
}) {
  return (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={s.page}
      keyboardShouldPersistTaps="handled"
      refreshControl={refresh}
      showsVerticalScrollIndicator={false}
    >
      {top ?? (
        <View style={s.top}>
          <View style={{ flex: 1 }}>
            <Text style={s.topTitle} accessibilityRole="header">
              {title}
            </Text>
            {sub ? <Text style={s.dim}>{sub}</Text> : null}
          </View>
          {right}
        </View>
      )}
      {children}
    </ScrollView>
  );
}

/** A full-screen page above the tabs. The footer sits at the bottom, or below the content when that is longer. */
export function Sheet({
  title,
  onBack,
  close,
  right,
  above,
  footer,
  children,
  refresh,
  scrollRef,
}: {
  title: string;
  onBack?: () => void; // without it there is no button on the left
  close?: boolean; // a cross in place of the arrow
  right?: ReactNode;
  above?: ReactNode; // stays in place while the rest scrolls
  footer?: ReactNode;
  children: ReactNode;
  refresh?: React.ReactElement<RefreshControlProps>;
  scrollRef?: Ref<ScrollViewInstance>;
}) {
  return (
    <KeyboardAvoidingView style={s.sheet} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <View style={s.head}>
        {onBack ? <IconButton name={close ? 'x' : 'back'} label={close ? 'Close' : 'Back'} onPress={onBack} /> : null}
        <Text style={s.headTitle} accessibilityRole="header" numberOfLines={2}>
          {title}
        </Text>
        {right}
      </View>
      {above}
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={s.sheetBody}
        keyboardShouldPersistTaps="handled"
        refreshControl={refresh}
        showsVerticalScrollIndicator={false}
      >
        {children}
        {footer ? <View style={s.footer}>{footer}</View> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ---- Cards -----------------------------------------------------------------------------

export function Card({
  children,
  style,
  onPress,
  label,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  label?: string;
}) {
  if (!onPress) return <View style={[s.card, style]}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [s.card, style, pressed && s.pressed]}
    >
      {children}
    </Pressable>
  );
}

/** A heading between cards, with something to tap on the right. */
export function Section({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={s.section}>
      <Text style={s.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      {action ? (
        <Pressable onPress={onAction} accessibilityRole="button" hitSlop={8} style={s.sectionButton}>
          <Text style={s.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** The icon at the start of a row. */
export const IconBox = ({ name, color = colors.glow }: { name: IconName; color?: string }) => (
  <View style={s.iconBox}>
    <Icon name={name} color={color} />
  </View>
);

/** A card that opens something. */
export function LinkCard({
  icon,
  tint = colors.glow,
  title,
  detail,
  onPress,
  children,
}: {
  icon: IconName;
  tint?: string;
  title: string;
  detail: string;
  onPress: () => void;
  children?: ReactNode;
}) {
  return (
    <Card onPress={onPress}>
      <View style={s.linkRow}>
        <IconBox name={icon} color={tint} />
        <View style={{ flex: 1 }}>
          <Text style={s.name}>{title}</Text>
          <Text style={s.dim}>{detail}</Text>
        </View>
        <Icon name="go" size={18} color={colors.textDim} />
      </View>
      {children}
    </Card>
  );
}

/** One line of a list in a card, with a thin line above all but the first. */
export function ListRow({
  title,
  detail,
  first,
  onPress,
  left,
  right,
  mark,
  children,
}: {
  title: string;
  detail?: string;
  first?: boolean;
  onPress?: () => void;
  left?: ReactNode;
  right?: ReactNode; // in place of the arrow
  mark?: ReactNode; // a small label after the title
  children?: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [s.listRow, !first && s.hair, pressed && { opacity: 0.7 }]}
    >
      <View style={s.linkRow}>
        {left}
        <View style={{ flex: 1 }}>
          <View style={s.titleRow}>
            <Text style={s.name}>{title}</Text>
            {mark}
          </View>
          {detail ? <Text style={s.dim}>{detail}</Text> : null}
        </View>
        {right ?? (onPress ? <Icon name="go" size={18} color={colors.textDim} /> : null)}
      </View>
      {children}
    </Pressable>
  );
}

// ---- Buttons ---------------------------------------------------------------------------

export function Cta({
  label,
  onPress,
  icon,
  quiet,
  disabled,
  big,
  color,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  quiet?: boolean; // the second choice
  disabled?: boolean;
  big?: boolean;
  color?: string; // of the button, or of the words on a quiet one
  style?: StyleProp<ViewStyle>;
}) {
  const ink = quiet ? (color ?? colors.text) : colors.ink;
  return (
    <Pressable
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        s.cta,
        big && { minHeight: 62 },
        { backgroundColor: quiet ? colors.raised : (color ?? colors.glow) },
        disabled && { opacity: 0.4 },
        pressed && s.pressed,
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={20} color={ink} /> : null}
      <Text style={[s.ctaText, big && { fontSize: 20 }, quiet && { fontSize: 16 }, { color: ink }]}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({
  name,
  label,
  onPress,
  color = '#C4D2EC',
  plain,
  size = 22,
}: {
  name: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  plain?: boolean;
  size?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [s.round, plain && { backgroundColor: 'transparent' }, pressed && s.pressed]}
    >
      <Icon name={name} size={size} color={color} />
    </Pressable>
  );
}

type Choice<T> = readonly [value: T, label: string];

/** One of a few, side by side. */
export function Seg<T extends string | number>({
  options,
  value,
  onChange,
  bad,
  label,
}: {
  options: readonly Choice<T>[];
  value: T | null | undefined;
  onChange: (v: T) => void;
  bad?: T; // the option shown in red
  label?: string; // what is being chosen, for screen readers
}) {
  return (
    <View style={s.seg} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map(([v, text]) => {
        const on = v === value;
        return (
          <Pressable
            key={String(v)}
            onPress={() => {
              tap();
              onChange(v);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[s.segItem, on && { backgroundColor: v === bad ? '#5C1F33' : colors.picked }]}
          >
            <Text style={[s.segText, on && { color: '#fff' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {text}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** One or several of many. */
export function Chips<T extends string | number>({
  options,
  value,
  onChange,
  scroll,
  grow,
  style,
}: {
  options: readonly Choice<T>[];
  value: T | null | readonly T[];
  onChange: (v: T) => void;
  scroll?: boolean; // one row that scrolls sideways
  grow?: boolean; // share the whole width
  style?: StyleProp<ViewStyle>;
}) {
  const many = Array.isArray(value);
  const items = options.map(([v, text]) => {
    const on = many ? value.includes(v) : v === value;
    return (
      <Pressable
        key={String(v)}
        onPress={() => {
          tap();
          onChange(v);
        }}
        accessibilityRole={many ? 'checkbox' : 'radio'}
        accessibilityState={{ checked: on }}
        style={[s.chip, grow && s.chipGrow, on && { backgroundColor: colors.glow, borderColor: colors.glow }]}
      >
        <Text style={[s.chipText, on && { color: colors.ink, fontWeight: '600' }]} numberOfLines={grow ? 1 : undefined}>
          {text}
        </Text>
      </Pressable>
    );
  });
  if (!scroll) return <View style={[s.chips, style]}>{items}</View>;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={[s.sideways, style]}
      contentContainerStyle={s.sidewaysBody}
    >
      {items}
    </ScrollView>
  );
}

/** Something to tick off. */
export function Tick({
  label,
  detail,
  on,
  onPress,
  line = true,
}: {
  label: string;
  detail?: string;
  on: boolean;
  onPress: () => void;
  line?: boolean;
}) {
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      style={[s.tick, line && s.hair]}
    >
      <View style={[s.tickBox, on && { backgroundColor: colors.success, borderColor: colors.success }]}>
        {on ? <Icon name="ok" size={18} color={colors.ink} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.tickText}>{label}</Text>
        {detail ? <Text style={s.dim}>{detail}</Text> : null}
      </View>
    </Pressable>
  );
}

/** One of a few, each with an explanation. */
export function Option({
  title,
  detail,
  on,
  onPress,
}: {
  title: string;
  detail: string;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      style={[s.option, on && { borderColor: colors.glow }]}
    >
      <View style={[s.radio, on && { borderColor: colors.glow, borderWidth: 7 }]} />
      <View style={{ flex: 1 }}>
        <Text style={s.name}>{title}</Text>
        <Text style={s.dim}>{detail}</Text>
      </View>
    </Pressable>
  );
}

// ---- Forms and text --------------------------------------------------------------------

export function Field({ label, style, ...input }: { label?: string; style?: StyleProp<ViewStyle> } & Omit<TextInputProps, 'style'>) {
  return (
    <View style={[{ marginTop: 18 }, style]}>
      {label ? <Text style={[s.dim, { marginBottom: 7 }]}>{label}</Text> : null}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#7F91B3"
        {...input}
        style={[s.input, input.multiline && { minHeight: 76, textAlignVertical: 'top' }]}
      />
    </View>
  );
}

export function Note({ children, bad, style }: { children: ReactNode; bad?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[s.note, bad && { backgroundColor: 'rgba(255, 107, 134, 0.12)' }, style]} accessibilityLiveRegion="polite">
      <Icon name={bad ? 'warn' : 'ok'} color={bad ? colors.danger : colors.success} />
      <Text style={[s.noteText, bad && { color: '#FFDBE1' }]}>{children}</Text>
    </View>
  );
}

/** A name on the left and what it is on the right. */
export function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.fact}>
      <Text style={[s.dim, { width: 92, paddingTop: 1 }]}>{label}</Text>
      <Text style={[s.text, { flex: 1, fontWeight: '600' }]}>{value}</Text>
    </View>
  );
}

export function Numbered({ items, style }: { items: readonly string[]; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ gap: 12, marginTop: 12 }, style]}>
      {items.map((x, i) => (
        <View key={x} style={{ flexDirection: 'row', gap: 12 }}>
          <View style={s.number}>
            <Text style={s.numberText}>{i + 1}</Text>
          </View>
          <Text style={[s.text, { flex: 1 }]}>{x}</Text>
        </View>
      ))}
    </View>
  );
}

export function Listed({
  items,
  icon = 'shield',
  color = colors.success,
}: {
  items: readonly string[];
  icon?: IconName | 'dot';
  color?: string;
}) {
  return (
    <View style={{ gap: 10, marginTop: 12 }}>
      {items.map((x) => (
        <View key={x} style={{ flexDirection: 'row', gap: 12 }}>
          {icon === 'dot' ? <View style={[s.dot, { backgroundColor: color }]} /> : <Icon name={icon} color={color} />}
          <Text style={[s.text, { flex: 1 }]}>{x}</Text>
        </View>
      ))}
    </View>
  );
}

export const text = StyleSheet.create({
  /** The question at the top of a page. */
  ask: { color: colors.text, fontFamily: display, fontSize: 27, lineHeight: 32, marginBottom: 8 },
  title: { color: colors.text, fontFamily: display, fontSize: 18, lineHeight: 23 },
  number: { color: colors.text, fontFamily: displayBold, fontSize: 20 },
  body: { color: colors.text, fontSize: 16, lineHeight: 23 },
  small: { color: colors.text, fontSize: 14, lineHeight: 20 },
  dim: { color: colors.textDim, fontSize: 14, lineHeight: 20 },
} satisfies Record<string, TextStyle>);

const s = StyleSheet.create({
  page: { padding: 16, paddingTop: 20, paddingBottom: 32 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  topTitle: { color: colors.text, fontFamily: display, fontSize: 26, lineHeight: 32 },
  sheet: { flex: 1, backgroundColor: colors.bg },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 68, paddingHorizontal: 16, paddingVertical: 12 },
  headTitle: { flex: 1, color: colors.text, fontFamily: display, fontSize: 19, lineHeight: 24 },
  sheetBody: { flexGrow: 1, paddingHorizontal: 16, paddingBottom: 20 },
  footer: { marginTop: 'auto', paddingTop: 20 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, marginTop: 12 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  section: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 22,
    minHeight: 32,
  },
  sectionTitle: { color: colors.text, fontFamily: display, fontSize: 18, flexShrink: 1 },
  sectionButton: { minHeight: 32, justifyContent: 'center' },
  sectionAction: { color: colors.glow, fontSize: 15, fontWeight: '600' },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 2 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { color: colors.text, fontFamily: display, fontSize: 16, lineHeight: 21 },
  dim: { color: colors.textDim, fontSize: 14, lineHeight: 20 },
  text: { color: colors.text, fontSize: 15.5, lineHeight: 22 },
  listRow: { paddingVertical: 13 },
  hair: { borderTopWidth: 1, borderColor: colors.hair },
  cta: {
    minHeight: 54,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctaText: { fontFamily: displayBold, fontSize: 17, textAlign: 'center', flexShrink: 1 },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seg: { flexDirection: 'row', gap: 4, backgroundColor: colors.inset, borderRadius: 12, padding: 4 },
  segItem: { flex: 1, minHeight: 44, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  segText: { color: colors.textDim, fontSize: 14, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 15,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.edge,
    backgroundColor: colors.inset,
  },
  chipGrow: { flex: 1, paddingHorizontal: 4, alignItems: 'center' },
  chipText: { color: colors.text, fontSize: 15, fontWeight: '500' },
  sideways: { marginHorizontal: -16, flexGrow: 0 },
  sidewaysBody: { gap: 8, paddingHorizontal: 16 },
  tick: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingVertical: 8 },
  tickBox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#4B6190',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickText: { color: colors.text, fontSize: 15.5, lineHeight: 21, fontWeight: '500' },
  option: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    marginTop: 10,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: colors.card,
  },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#4B6190' },
  input: {
    minWidth: 0,
    minHeight: 50,
    color: colors.text,
    fontSize: 16, // smaller makes iPhones zoom in
    borderWidth: 1,
    borderColor: colors.edge,
    borderRadius: 12,
    backgroundColor: colors.inset,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  note: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(77, 255, 184, 0.1)',
  },
  noteText: { flex: 1, color: '#C8FFE8', fontSize: 15, lineHeight: 21 },
  fact: { flexDirection: 'row', gap: 10, paddingVertical: 7 },
  number: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.picked,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: { color: colors.text, fontFamily: display, fontSize: 14 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 8, marginHorizontal: 7 },
});

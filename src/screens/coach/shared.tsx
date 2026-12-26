import React from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { colors, display, displayBold } from '../../theme';

/** A decimal typed with a point or a comma, or NaN. */
export const toNumber = (text: string) => (text.trim() ? Number(text.trim().replace(',', '.')) : NaN);

export function Field({ label, ...input }: { label: string } & TextInputProps) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={coachStyles.dim}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textDim}
        {...input}
        style={[coachStyles.input, input.style]}
      />
    </View>
  );
}

/** A name with a small explanation, and something on the right. */
export function Item({ title, detail, children }: { title: string; detail?: string; children?: React.ReactNode }) {
  return (
    <View style={coachStyles.item}>
      <View style={{ flex: 1 }}>
        <Text style={coachStyles.itemTitle}>{title}</Text>
        {detail ? <Text style={coachStyles.dim}>{detail}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export const coachStyles = StyleSheet.create({
  text: { color: colors.text, fontSize: 15, lineHeight: 22 },
  dim: { color: colors.textDim, fontSize: 14, lineHeight: 20 },
  big: { color: colors.text, fontFamily: displayBold, fontSize: 22 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: {
    minWidth: 0,
    color: colors.text,
    fontSize: 17,
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    backgroundColor: colors.inset,
    paddingHorizontal: 11,
    marginTop: 4,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderColor: '#1b3560',
  },
  itemTitle: { color: colors.text, fontFamily: display, fontSize: 16, lineHeight: 21 },
});

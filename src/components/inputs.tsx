import React from 'react';
import { Animated, StyleSheet, TextInput as RNTextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { useShadow } from '../ui';
import { Icon, IconBtn, NO_OUTLINE, T, TextInput, useColorEase, useTheme } from '../ui';
const AnimatedInput = Animated.createAnimatedComponent(RNTextInput);

/** Rounded search box with a magnifier and a clear button. */
export function SearchInput({ value, onChangeText, placeholder = 'Search', style, flat, autoFocus }: { value: string; onChangeText: (v: string) => void; placeholder?: string; style?: StyleProp<ViewStyle>; flat?: boolean; autoFocus?: boolean }) {
  const { c, dark } = useTheme();
  const shadow = useShadow();
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', backgroundColor: flat ? (dark ? c.card : c.input) : c.card, borderRadius: 16, paddingHorizontal: 14, minHeight: flat ? 44 : 48, borderWidth: dark ? StyleSheet.hairlineWidth : 0, borderColor: c.border }, flat ? null : shadow, style]}>
      <Icon name="magnify" size={20} color={c.faint} />
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={c.faint} autoFocus={autoFocus} accessibilityLabel={placeholder}
        style={[NO_OUTLINE, { flex: 1, color: c.text, fontSize: 15, marginLeft: 8, paddingVertical: 9 }]} />
      {value !== '' && <IconBtn icon="close-circle" size={30} bg="transparent" color={c.faint} onPress={() => onChangeText('')} label="Clear search" />}
    </View>
  );
}

/** Big centred amount with a ₹ sign, as on the Add screen. */
export function AmountInput({ value, onChangeText, color, autoFocus, symbol = '₹' }: { value: string; onChangeText: (v: string) => void; color?: string; autoFocus?: boolean; symbol?: string }) {
  const { c } = useTheme();
  const col = color ?? c.text;
  const eased = useColorEase(col);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
      <Animated.Text style={{ marginRight: 4, opacity: 0.8, fontSize: 30, fontWeight: '700', color: eased }}>{symbol}</Animated.Text>
      <AnimatedInput value={value} onChangeText={onChangeText} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={c.faint} autoFocus={autoFocus}
        accessibilityLabel="Amount" style={[NO_OUTLINE, { fontSize: 46, fontWeight: '800', color: eased as never, minWidth: 60, textAlign: 'center', paddingVertical: 0, fontVariant: ['tabular-nums'] }]} />
    </View>
  );
}

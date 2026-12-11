import React, { createContext, useContext, useMemo, useState } from 'react';
import {
  Alert, FlatList, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useColorScheme, View,
  type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { fmt, MONTHS, parseYmd, prettyDate, ymd } from './format';

/* ------------------------------------------------------------------ theme */
export interface Colors {
  bg: string; card: string; text: string; sub: string; border: string; input: string;
  primary: string; onPrimary: string; green: string; red: string; purple: string; amber: string;
}
const LIGHT: Colors = { bg: '#F4F7F8', card: '#FFFFFF', text: '#1B2B2E', sub: '#667781', border: '#E1E8EA', input: '#F0F4F5', primary: '#1F5C63', onPrimary: '#FFFFFF', green: '#2E7D32', red: '#B23B3B', purple: '#5B4B9A', amber: '#B7791F' };
const DARK: Colors = { bg: '#0F1517', card: '#182224', text: '#E6EEEF', sub: '#9AA8AB', border: '#2A3A3D', input: '#202C2F', primary: '#5FB3BD', onPrimary: '#0F1517', green: '#6FCF73', red: '#E57373', purple: '#A99BEA', amber: '#E0B050' };

const ThemeCtx = createContext<{ c: Colors; dark: boolean }>({ c: LIGHT, dark: false });
export function ThemeProvider({ mode, children }: { mode: string; children: React.ReactNode }) {
  const sys = useColorScheme();
  const dark = mode === 'dark' || (mode !== 'light' && sys === 'dark');
  const v = useMemo(() => ({ c: dark ? DARK : LIGHT, dark }), [dark]);
  return <ThemeCtx.Provider value={v}>{children}</ThemeCtx.Provider>;
}
export const useTheme = () => useContext(ThemeCtx);

/* ------------------------------------------------------------------ basics */
export function T({ children, style, size = 14, bold, color, numberOfLines }: { children?: React.ReactNode; style?: StyleProp<TextStyle>; size?: number; bold?: boolean; color?: string; numberOfLines?: number }) {
  const { c } = useTheme();
  return <Text numberOfLines={numberOfLines} style={[{ color: color ?? c.text, fontSize: size, fontWeight: bold ? '700' : '400' }, style]}>{children}</Text>;
}
export function Sub({ children, style }: { children?: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const { c } = useTheme();
  return <Text style={[{ color: c.sub, fontSize: 12 }, style]}>{children}</Text>;
}
export function Card({ children, style }: { children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return <View style={[{ backgroundColor: c.card, borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border }, style]}>{children}</View>;
}
export function Btn({ title, onPress, kind = 'primary', small, disabled, style }: { title: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger'; small?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const bg = kind === 'primary' ? c.primary : kind === 'danger' ? c.red : 'transparent';
  const fg = kind === 'ghost' ? c.primary : kind === 'primary' ? c.onPrimary : '#FFFFFF';
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [{ backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1, paddingVertical: small ? 8 : 12, paddingHorizontal: small ? 12 : 16, borderRadius: 10, alignItems: 'center', borderWidth: kind === 'ghost' ? 1 : 0, borderColor: c.primary }, style]}>
      <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 13 : 15 }}>{title}</Text>
    </Pressable>
  );
}
export function Chip({ label, active, onPress, color }: { label: string; active?: boolean; onPress: () => void; color?: string }) {
  const { c } = useTheme();
  const col = color ?? c.primary;
  return (
    <Pressable onPress={onPress} style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16, marginRight: 8, marginBottom: 6, backgroundColor: active ? col : c.input, borderWidth: 1, borderColor: active ? col : c.border }}>
      <Text style={{ color: active ? c.onPrimary : c.text, fontSize: 13, fontWeight: active ? '700' : '400' }}>{label}</Text>
    </Pressable>
  );
}
export function Seg<V extends string>({ options, value, onChange, colors }: { options: V[]; value: V; onChange: (v: V) => void; colors?: Partial<Record<V, string>> }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: c.input, borderRadius: 10, padding: 3 }}>
      {options.map((o) => (
        <Pressable key={o} onPress={() => onChange(o)} style={{ flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center', backgroundColor: value === o ? colors?.[o] ?? c.primary : 'transparent' }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: value === o ? '#FFFFFF' : c.sub }}>{o}</Text>
        </Pressable>
      ))}
    </View>
  );
}
/**
 * Text field. `signed` adds a ± button that flips the sign: number keyboards on many phones have no
 * minus key, and some amounts (a credit card you owe on) must be negative.
 */
export function Field({ label, value, onChangeText, keyboardType, placeholder, multiline, editable = true, signed }: { label: string; value: string; onChangeText: (s: string) => void; keyboardType?: 'default' | 'numeric' | 'decimal-pad'; placeholder?: string; multiline?: boolean; editable?: boolean; signed?: boolean }) {
  const { c } = useTheme();
  const flip = () => { const v = value.trim(); onChangeText(v.startsWith('-') ? v.slice(1) : '-' + v); };
  return (
    <View style={{ marginBottom: 12 }}>
      <Sub style={{ marginBottom: 4 }}>{label}</Sub>
      <View style={{ flexDirection: 'row' }}>
        <TextInput value={value} onChangeText={onChangeText} keyboardType={keyboardType} placeholder={placeholder} placeholderTextColor={c.sub} multiline={multiline} editable={editable}
          style={{ flex: 1, backgroundColor: c.input, color: c.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: multiline ? 10 : 9, fontSize: 15, minHeight: multiline ? 70 : undefined, textAlignVertical: multiline ? 'top' : 'center', borderWidth: 1, borderColor: c.border }} />
        {signed && editable && (
          <Pressable onPress={flip} hitSlop={6} accessibilityLabel="Make negative or positive" style={{ marginLeft: 8, width: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: c.input, borderWidth: 1, borderColor: c.border }}>
            <Text style={{ color: c.primary, fontSize: 18, fontWeight: '700' }}>±</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ select / date */
export function Select({ label, value, options, onChange, placeholder = 'Select', allowClear, disabled }: { label: string; value: string; options: string[]; onChange: (v: string) => void; placeholder?: string; allowClear?: boolean; disabled?: boolean }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const list = useMemo(() => options.filter((o) => o.toLowerCase().includes(q.toLowerCase())), [options, q]);
  return (
    <View style={{ marginBottom: 12 }}>
      <Sub style={{ marginBottom: 4 }}>{label}</Sub>
      <Pressable disabled={disabled} onPress={() => { setQ(''); setOpen(true); }} style={{ backgroundColor: c.input, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, borderWidth: 1, borderColor: c.border, opacity: disabled ? 0.5 : 1, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: value ? c.text : c.sub, fontSize: 15, flexShrink: 1 }} numberOfLines={1}>{value || placeholder}</Text>
        <Text style={{ color: c.sub }}>▾</Text>
      </Pressable>
      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: '#00000066', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: c.card, borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: '75%', paddingBottom: 12 }}>
            <View style={{ padding: 14, flexDirection: 'row', alignItems: 'center' }}>
              <T bold size={16} style={{ flex: 1 }}>{label}</T>
              <Pressable onPress={() => setOpen(false)}><Text style={{ color: c.primary, fontWeight: '700' }}>Close</Text></Pressable>
            </View>
            {options.length > 8 && (
              <TextInput value={q} onChangeText={setQ} placeholder="Search" placeholderTextColor={c.sub} style={{ marginHorizontal: 14, marginBottom: 8, backgroundColor: c.input, color: c.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }} />
            )}
            <FlatList
              data={allowClear ? ['', ...list] : list}
              keyExtractor={(o, i) => o + i}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <Pressable onPress={() => { onChange(item); setOpen(false); }} style={{ paddingVertical: 13, paddingHorizontal: 18, borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border, backgroundColor: item === value ? c.input : 'transparent' }}>
                  <Text style={{ color: item ? c.text : c.sub, fontSize: 15 }}>{item || '(none)'}</Text>
                </Pressable>
              )}
              ListEmptyComponent={<Sub style={{ padding: 18 }}>Nothing found</Sub>}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function DateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const { c } = useTheme();
  const [showIos, setShowIos] = useState(false);
  const current = value ? parseYmd(value) : new Date();
  const open = () => {
    if (Platform.OS === 'android') DateTimePickerAndroid.open({ value: current, mode: 'date', onChange: (e, d) => { if (e.type === 'set' && d) onChange(ymd(d)); } });
    else setShowIos(true);
  };
  return (
    <View style={{ marginBottom: 12 }}>
      <Sub style={{ marginBottom: 4 }}>{label}</Sub>
      <Pressable onPress={open} style={{ backgroundColor: c.input, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, borderWidth: 1, borderColor: c.border }}>
        <Text style={{ color: value ? c.text : c.sub, fontSize: 15 }}>{value ? prettyDate(value) : 'Pick a date'}</Text>
      </Pressable>
      {showIos && Platform.OS !== 'android' && (
        <DateTimePicker value={current} mode="date" display="inline" onChange={(_e, d) => { setShowIos(false); if (d) onChange(ymd(d)); }} />
      )}
    </View>
  );
}

/* ------------------------------------------------------------------ layout */
export function Screen({ title, onBack, right, children, scroll = true }: { title: string; onBack?: () => void; right?: React.ReactNode; children?: React.ReactNode; scroll?: boolean }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingTop: insets.top + 10, paddingBottom: 10, backgroundColor: c.primary }}>
        {onBack && <Pressable onPress={onBack} hitSlop={12} style={{ marginRight: 12 }}><Text style={{ color: c.onPrimary, fontSize: 22 }}>‹</Text></Pressable>}
        <Text style={{ color: c.onPrimary, fontSize: 19, fontWeight: '700', flex: 1 }}>{title}</Text>
        {right}
      </View>
      {scroll ? <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 90 + insets.bottom }} keyboardShouldPersistTaps="handled">{children}</ScrollView> : <View style={{ flex: 1 }}>{children}</View>}
    </View>
  );
}
export function Line({ label, value, color, bold }: { label: string; value: string; color?: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
      <T style={{ flexShrink: 1, paddingRight: 8 }} bold={bold}>{label}</T>
      <T bold color={color}>{value}</T>
    </View>
  );
}
export function confirm(title: string, message: string, onYes: () => void, yesLabel = 'Delete') {
  Alert.alert(title, message, [{ text: 'Cancel', style: 'cancel' }, { text: yesLabel, style: 'destructive', onPress: onYes }]);
}

/* ------------------------------------------------------------------ pickers */
export function MonthBar({ year, month, onYear, onMonth, years }: { year: number; month?: number; onYear: (y: number) => void; onMonth?: (m: number) => void; years: number[] }) {
  const { c } = useTheme();
  const i = years.indexOf(year);
  return (
    <View style={{ marginBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
        <Pressable disabled={i <= 0} onPress={() => onYear(years[i - 1])} hitSlop={10}><Text style={{ color: i <= 0 ? c.border : c.primary, fontSize: 26, paddingHorizontal: 10 }}>‹</Text></Pressable>
        <T bold size={17} style={{ minWidth: 60, textAlign: 'center' }}>{year}</T>
        <Pressable disabled={i >= years.length - 1} onPress={() => onYear(years[i + 1])} hitSlop={10}><Text style={{ color: i >= years.length - 1 ? c.border : c.primary, fontSize: 26, paddingHorizontal: 10 }}>›</Text></Pressable>
      </View>
      {onMonth && month != null && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {MONTHS.map((m, k) => <Chip key={m} label={m} active={k === month} onPress={() => onMonth(k)} />)}
        </ScrollView>
      )}
    </View>
  );
}

/* ------------------------------------------------------------------ charts (plain Views, no extra libraries) */
export interface Series { name: string; color: string; values: number[] }
export function BarChart({ labels, series, height = 150, highlight }: { labels: string[]; series: Series[]; height?: number; highlight?: number }) {
  const { c } = useTheme();
  const max = Math.max(1, ...series.flatMap((s) => s.values.map((v) => Math.max(0, v))));
  const BW = series.length > 2 ? 7 : 10;
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: height + 34, paddingTop: 6 }}>
          {labels.map((l, i) => (
            <View key={l + i} style={{ width: BW * series.length + 22, alignItems: 'center', backgroundColor: highlight === i ? c.input : 'transparent', borderRadius: 6 }}>
              <View style={{ height, flexDirection: 'row', alignItems: 'flex-end' }}>
                {series.map((s) => <View key={s.name} style={{ width: BW, marginHorizontal: 1, height: Math.max(1, (Math.max(0, s.values[i] ?? 0) / max) * height), backgroundColor: s.color, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />)}
              </View>
              <Text style={{ color: c.sub, fontSize: 10, marginTop: 4 }}>{l}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 }}>
        {series.map((s) => (
          <View key={s.name} style={{ flexDirection: 'row', alignItems: 'center', marginRight: 14 }}>
            <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: s.color, marginRight: 5 }} />
            <Sub>{s.name}</Sub>
          </View>
        ))}
      </View>
    </View>
  );
}
export function HBars({ items, color, total, onPress }: { items: { name: string; value: number }[]; color: string; total?: number; onPress?: (name: string) => void }) {
  const { c } = useTheme();
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length) return <Sub>No data for this period.</Sub>;
  return (
    <View>
      {items.map((i) => (
        <Pressable key={i.name} disabled={!onPress} onPress={() => onPress?.(i.name)} style={{ marginBottom: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 }}>
            <T size={13} style={{ flexShrink: 1 }}>{i.name}</T>
            <T size={13} bold>{fmt(i.value)}{total ? '  ' + Math.round((i.value / total) * 100) + '%' : ''}</T>
          </View>
          <View style={{ height: 8, backgroundColor: c.input, borderRadius: 4 }}>
            <View style={{ height: 8, width: (Math.max(0, i.value) / max) * 100 + '%', backgroundColor: color, borderRadius: 4 }} />
          </View>
        </Pressable>
      ))}
    </View>
  );
}
export function Progress({ value, color }: { value: number; color: string }) {
  const { c } = useTheme();
  return (
    <View style={{ height: 8, backgroundColor: c.input, borderRadius: 4, marginVertical: 6 }}>
      <View style={{ height: 8, width: Math.min(100, Math.max(0, value * 100)) + '%', backgroundColor: color, borderRadius: 4 }} />
    </View>
  );
}

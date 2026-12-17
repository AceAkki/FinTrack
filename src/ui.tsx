import React, { createContext, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Animated, FlatList, Platform, Pressable, ScrollView, StyleSheet, Text as RNText, type TextProps, TextInput as RNTextInput, useColorScheme, View,
  type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { PopIn, PressableScale, reduceMotion, useCountUp, useReveal, useSweep } from './components/anim';
import Reanimated, { Easing as REasing, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { DatePickerSheet } from './components/datepicker';
import { SearchInput } from './components/inputs';
import { Sheet } from './components/sheet';
import { catStyle, label as catLabel, type IconName } from './catstyle';
import { fmt, MONTHS, parseYmd, prettyDate, ymd } from './format';
import type { TxType } from './types';


/* Inter is bundled with the app so text looks the same on every phone, whatever font the phone uses
   (some phones use a monospace system font). Android picks a font file per weight, so map weight to family. */
const FAMILY: Record<string, string> = {
  '100': 'Inter_400Regular', '200': 'Inter_400Regular', '300': 'Inter_400Regular', '400': 'Inter_400Regular', normal: 'Inter_400Regular',
  '500': 'Inter_500Medium', '600': 'Inter_600SemiBold', '700': 'Inter_700Bold', bold: 'Inter_700Bold', '800': 'Inter_800ExtraBold', '900': 'Inter_800ExtraBold',
};
function withFont(style: StyleProp<TextStyle>): StyleProp<TextStyle> {
  const f = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  if (f.fontFamily) return style;
  return [style, { fontFamily: FAMILY[String(f.fontWeight ?? '400')] ?? FAMILY['400'], fontWeight: 'normal' }];
}
export function Text(props: TextProps) {
  return <RNText {...props} style={withFont(props.style)} />;
}
// React 19 passes ref as a normal prop, so it flows through {...props}.
export function TextInput(props: React.ComponentProps<typeof RNTextInput>) {
  return <RNTextInput {...props} style={withFont(props.style)} />;
}

/* ================================================================== theme
 * Light = "bright & friendly": airy blue-grey canvas, white cards with soft shadows, a vivid indigo→violet hero,
 *         solid colour category badges with white glyphs.
 * Dark  = "dark premium": near-black canvas, hairline-bordered slate cards, a deep hero with an accent glow,
 *         tinted badges with coloured glyphs.
 */
export interface Colors {
  bg: string; card: string; raised: string; text: string; sub: string; faint: string; border: string; input: string;
  primary: string; onPrimary: string; green: string; red: string; purple: string; amber: string;
  hero: [string, string]; heroText: string; heroSub: string; glow: string; scrim: string;
}
const LIGHT: Colors = {
  bg: '#F2F4FA', card: '#FFFFFF', raised: '#FFFFFF', text: '#121633', sub: '#646C8F', faint: '#A3A9C2', border: '#E3E7F2', input: '#EEF1F8',
  primary: '#4B5BF6', onPrimary: '#FFFFFF', green: '#0FA97A', red: '#EE3D5F', purple: '#7C4DEB', amber: '#E8900C',
  hero: ['#4B5BF6', '#8A4DF5'], heroText: '#FFFFFF', heroSub: 'rgba(255,255,255,0.78)', glow: '#B9A8FF', scrim: 'rgba(18,22,51,0.45)',
};
const DARK: Colors = {
  bg: '#090B12', card: '#131725', raised: '#1A1F30', text: '#F3F5FC', sub: '#8C93AD', faint: '#555D78', border: '#242B40', input: '#1A1F30',
  primary: '#8593FF', onPrimary: '#090B12', green: '#3DDC97', red: '#FF6B85', purple: '#B38CFF', amber: '#FFC145',
  hero: ['#1C2142', '#0D101C'], heroText: '#F3F5FC', heroSub: '#9AA2C0', glow: '#6E7BFF', scrim: 'rgba(0,0,0,0.6)',
};
export const TYPE_COLOR = (c: Colors, t: TxType | '?' | undefined) =>
  t === 'Income' ? c.green : t === 'Investment' ? c.purple : t === 'Transfer' ? c.amber : c.red;

const ThemeCtx = createContext<{ c: Colors; dark: boolean }>({ c: LIGHT, dark: false });
export function ThemeProvider({ mode, children }: { mode: string; children: React.ReactNode }) {
  const sys = useColorScheme();
  const dark = mode === 'dark' || (mode !== 'light' && sys === 'dark');
  const v = useMemo(() => ({ c: dark ? DARK : LIGHT, dark }), [dark]);
  return <ThemeCtx.Provider value={v}>{children}</ThemeCtx.Provider>;
}
export const useTheme = () => useContext(ThemeCtx);

/** Soft elevation in light mode; dark mode relies on borders instead (shadows vanish on black). */
export function useShadow(): ViewStyle {
  const { dark } = useTheme();
  return dark ? {} : { shadowColor: '#1B2559', shadowOpacity: 0.07, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 2 };
}

/* ================================================================== type */
const NUM: TextStyle = { fontVariant: ['tabular-nums'] };
/** Browsers draw a focus ring on inputs; phones don't. Keeps the web preview faithful. */
export const NO_OUTLINE = (Platform.OS === 'web' ? { outlineWidth: 0, outlineStyle: 'none' } : {}) as unknown as TextStyle;
export function T({ children, style, size = 14, bold, weight, color, numberOfLines, num }: { children?: React.ReactNode; style?: StyleProp<TextStyle>; size?: number; bold?: boolean; weight?: TextStyle['fontWeight']; color?: string; numberOfLines?: number; num?: boolean }) {
  const { c } = useTheme();
  return <Text numberOfLines={numberOfLines} style={[{ color: color ?? c.text, fontSize: size, fontWeight: weight ?? (bold ? '700' : '400') }, num && NUM, style]}>{children}</Text>;
}
export function Sub({ children, style, numberOfLines }: { children?: React.ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const { c } = useTheme();
  return <Text numberOfLines={numberOfLines} style={[{ color: c.sub, fontSize: 12.5, lineHeight: 17 }, style]}>{children}</Text>;
}
/** Small uppercase label above a group. */
export function Overline({ children, style, color }: { children?: React.ReactNode; style?: StyleProp<TextStyle>; color?: string }) {
  const { c } = useTheme();
  return <Text style={[{ color: color ?? c.sub, fontSize: 11.5, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' }, style]}>{children}</Text>;
}
export function SectionTitle({ title, action, onAction, style }: { title: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', marginTop: 8, marginBottom: 10 }, style]}>
      <T weight="800" size={17} style={{ flex: 1 }}>{title}</T>
      {action && <Pressable onPress={onAction} hitSlop={10}><T weight="700" size={13} color={c.primary}>{action}</T></Pressable>}
    </View>
  );
}
/** Amount with Indian grouping; `signed` adds +/− and colours by direction. `animate` rolls the number up from zero. */
type MoneyProps = { value: number; size?: number; color?: string; signed?: 'in' | 'out'; dec?: number; weight?: TextStyle['fontWeight']; style?: StyleProp<TextStyle>; animate?: boolean };
export function Money({ animate, ...p }: MoneyProps) {
  return animate ? <MoneyCounting {...p} /> : <MoneyText {...p} />;
}
function MoneyCounting({ value, dec, ...p }: Omit<MoneyProps, 'animate'>) {
  const shown = useCountUp(value);
  const whole = Math.abs(value - Math.round(value)) < 0.005;
  return <MoneyText {...p} value={whole && dec == null ? Math.round(shown) : shown} dec={dec ?? (whole ? 0 : 2)} />;
}
function MoneyText({ value, size = 15, color, signed, dec, weight = '700', style }: Omit<MoneyProps, 'animate'>) {
  const { c } = useTheme();
  const d = dec ?? (Math.abs(value - Math.round(value)) < 0.005 ? 0 : 2);
  const sign = signed === 'in' ? '+' : signed === 'out' ? '−' : value < 0 ? '−' : '';
  const col = color ?? (signed === 'in' ? c.green : signed === 'out' ? c.text : value < 0 ? c.red : c.text);
  return <Text style={[{ color: col, fontSize: size, fontWeight: weight }, NUM, style]} numberOfLines={1}>{sign}₹{fmt(Math.abs(value), d)}</Text>;
}

/* ================================================================== icons */
export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const { c } = useTheme();
  return <MaterialCommunityIcons name={name as React.ComponentProps<typeof MaterialCommunityIcons>['name']} size={size} color={color ?? c.text} />;
}
/** Round coloured badge. Light: solid colour, white glyph. Dark: tinted disc, coloured glyph. */
export function Badge({ icon, color, size = 42, style }: { icon: IconName; color: string; size?: number; style?: StyleProp<ViewStyle> }) {
  const { dark } = useTheme();
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: dark ? color + '29' : color }, style]}>
      <Icon name={icon} size={size * 0.5} color={dark ? color : '#FFFFFF'} />
    </View>
  );
}
export function CatBadge({ name, type, size = 42 }: { name: string; type?: TxType | '?'; size?: number }) {
  const s = catStyle(name, type);
  return <Badge icon={s.icon} color={s.color} size={size} />;
}
export const label = catLabel;

/* ================================================================== surfaces */
let gid = 0;
/** Linear gradient fill behind children (react-native-svg, so no extra native module). */
export function Gradient({ colors, style, children, angle = 'diag', glow }: { colors: [string, string]; style?: StyleProp<ViewStyle>; children?: React.ReactNode; angle?: 'diag' | 'down'; glow?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '') || 'g' + gid++;
  // Android's SVG renderer resolves "100%" against a stale size, so draw at the measured pixel size.
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const flat = StyleSheet.flatten(style) ?? {};
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: colors[0] }, style]}
      onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; if (!box || Math.abs(box.w - w) > 0.5 || Math.abs(box.h - h) > 0.5) setBox({ w, h }); }}>
      {box && box.w > 0 && box.h > 0 && (
        <Svg style={{ position: 'absolute', left: 0, top: 0 }} width={box.w} height={box.h} pointerEvents="none">
          <Defs>
            <LinearGradient id={'l' + id} x1="0" y1="0" x2={angle === 'diag' ? box.w : 0} y2={box.h} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={colors[0]} />
              <Stop offset="1" stopColor={colors[1]} />
            </LinearGradient>
            {glow && (
              <RadialGradient id={'r' + id} cx={box.w * 0.85} cy={box.h * 0.1} r={Math.max(box.w, box.h) * 0.65} gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor={glow} stopOpacity="0.45" />
                <Stop offset="1" stopColor={glow} stopOpacity="0" />
              </RadialGradient>
            )}
          </Defs>
          <Rect x={0} y={0} width={box.w} height={box.h} rx={typeof flat.borderRadius === 'number' ? flat.borderRadius : 0} fill={`url(#l${id})`} />
          {glow && <Rect x={0} y={0} width={box.w} height={box.h} rx={typeof flat.borderRadius === 'number' ? flat.borderRadius : 0} fill={`url(#r${id})`} />}
        </Svg>
      )}
      {children}
    </View>
  );
}
export function Card({ children, style, onPress, pad = 16 }: { children?: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; pad?: number }) {
  const { c, dark } = useTheme();
  const sh = useShadow();
  const base: ViewStyle = { backgroundColor: c.card, borderRadius: 22, padding: pad, marginBottom: 14, borderWidth: dark ? StyleSheet.hairlineWidth : 0, borderColor: c.border, ...sh };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return <PressableScale onPress={onPress} scaleTo={0.98} style={[base, style]}>{children}</PressableScale>;
}
/** Tappable list row: badge, title, subtitle, right side. */
export function Row({ left, title, sub, right, onPress, onLongPress, last, style }: { left?: React.ReactNode; title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode; onPress?: () => void; onLongPress?: () => void; last?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} disabled={!onPress && !onLongPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11, backgroundColor: pressed ? c.input : 'transparent', borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth, borderColor: c.border }, style]}>
      {left && <View style={{ marginRight: 12 }}>{left}</View>}
      <View style={{ flex: 1, paddingRight: 8 }}>
        {typeof title === 'string' ? <T weight="600" size={15} numberOfLines={1}>{title}</T> : title}
        {sub != null && (typeof sub === 'string' ? <Sub numberOfLines={1} style={{ marginTop: 2 }}>{sub}</Sub> : sub)}
      </View>
      {right}
    </Pressable>
  );
}

/* ================================================================== controls */
export function Btn({ title, onPress, kind = 'primary', small, disabled, style, icon }: { title: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger'; small?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; icon?: IconName }) {
  const { c } = useTheme();
  const bg = kind === 'primary' ? c.primary : kind === 'danger' ? c.red + '1A' : c.primary + '17';
  const fg = kind === 'primary' ? c.onPrimary : kind === 'danger' ? c.red : c.primary;
  return (
    <PressableScale onPress={onPress} disabled={disabled} accessibilityRole="button" style={[{ backgroundColor: bg, opacity: disabled ? 0.4 : 1, minHeight: small ? 36 : 52, paddingHorizontal: small ? 14 : 18, borderRadius: small ? 12 : 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }, style]}>
      {icon && <View style={{ marginRight: 6 }}><Icon name={icon} size={small ? 16 : 19} color={fg} /></View>}
      <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 13 : 15.5 }}>{title}</Text>
    </PressableScale>
  );
}
/** Round icon button (header actions, back). */
export function IconBtn({ icon, onPress, color, bg, size = 40, label: a11y }: { icon: IconName; onPress: () => void; color?: string; bg?: string; size?: number; label?: string }) {
  const { c } = useTheme();
  return (
    <PressableScale onPress={onPress} hitSlop={6} scaleTo={0.88} accessibilityRole="button" accessibilityLabel={a11y ?? icon} style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: bg ?? c.card }}>
      <Icon name={icon} size={size * 0.52} color={color ?? c.text} />
    </PressableScale>
  );
}
export function Chip({ label: text, active, onPress, color, icon }: { label: string; active?: boolean; onPress: () => void; color?: string; icon?: IconName }) {
  const { c } = useTheme();
  const col = color ?? c.primary;
  return (
    <PressableScale onPress={onPress} scaleTo={0.94} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 7, paddingHorizontal: 13, borderRadius: 20, marginRight: 8, marginBottom: 8, backgroundColor: active ? col : c.card, borderWidth: StyleSheet.hairlineWidth, borderColor: active ? col : c.border }}>
      {icon && <View style={{ marginRight: 5 }}><Icon name={icon} size={14} color={active ? '#FFFFFF' : c.sub} /></View>}
      <Text style={{ color: active ? '#FFFFFF' : c.text, fontSize: 13, fontWeight: active ? '700' : '500' }}>{text}</Text>
    </PressableScale>
  );
}
/**
 * The app's one-of-a-few switch: a pill slides behind the chosen option. Use it for any small fixed set of
 * choices (2 to 5); keep Chips for long or scrolling lists. `small` is the compact size for headers and cards.
 */
export function Seg<V extends string>({ options, value, onChange, colors, labels, small, style }: { options: readonly V[]; value: V; onChange: (v: V) => void; colors?: Partial<Record<V, string>>; labels?: Partial<Record<V, string>>; small?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c, dark } = useTheme();
  const [w, setW] = useState(0);
  const idx = Math.max(0, options.indexOf(value));
  const pos = useRef(new Animated.Value(idx)).current;
  useEffect(() => {
    if (reduceMotion()) { pos.setValue(idx); return; }
    Animated.spring(pos, { toValue: idx, useNativeDriver: true, speed: 18, bounciness: 6 }).start();
  }, [idx]); // eslint-disable-line react-hooks/exhaustive-deps
  const pad = small ? 3 : 4;
  const segW = w > pad * 2 ? (w - pad * 2) / options.length : 0;
  const pill = colors?.[value] ?? (dark ? c.raised : c.card);
  return (
    <View accessibilityRole="tablist" onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ flexDirection: 'row', backgroundColor: dark ? c.card : c.input, borderRadius: small ? 12 : 14, padding: pad, borderWidth: dark ? StyleSheet.hairlineWidth : 0, borderColor: c.border }, style]}>
      {segW > 0 && <Animated.View pointerEvents="none" style={{ position: 'absolute', top: pad, bottom: pad, left: pad, width: segW, borderRadius: small ? 9 : 11, backgroundColor: pill, transform: [{ translateX: pos.interpolate({ inputRange: [0, Math.max(1, options.length - 1)], outputRange: [0, segW * Math.max(1, options.length - 1)] }) }] }} />}
      {options.map((o) => {
        const on = value === o;
        const col = colors?.[o];
        return (
          <Pressable key={o} onPress={() => onChange(o)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ flex: 1, paddingVertical: small ? 6 : 9, paddingHorizontal: small ? 10 : 4, borderRadius: small ? 9 : 11, alignItems: 'center' }}>
            <Text numberOfLines={1} style={{ fontSize: small ? 12.5 : 13, fontWeight: '700', color: on ? (col ? '#FFFFFF' : c.text) : c.sub }}>{labels?.[o] ?? o}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const inputBox = (c: Colors, dark: boolean): ViewStyle => ({ backgroundColor: dark ? c.card : c.input, borderRadius: 14, minHeight: 50, paddingHorizontal: 14, borderWidth: dark ? StyleSheet.hairlineWidth : 0, borderColor: c.border });
function FieldLabel({ children }: { children: React.ReactNode }) {
  const { c } = useTheme();
  return <Text style={{ color: c.sub, fontSize: 12.5, fontWeight: '600', marginBottom: 6, marginLeft: 2 }}>{children}</Text>;
}
/**
 * Text field. `signed` adds a ± button that flips the sign: number keyboards on many phones have no
 * minus key, and some amounts (a credit card you owe on) must be negative.
 */
export function Field({ label: lab, value, onChangeText, keyboardType, placeholder, multiline, editable = true, signed, icon }: { label: string; value: string; onChangeText: (s: string) => void; keyboardType?: 'default' | 'numeric' | 'decimal-pad'; placeholder?: string; multiline?: boolean; editable?: boolean; signed?: boolean; icon?: IconName }) {
  const { c, dark } = useTheme();
  const flip = () => { const v = value.trim(); onChangeText(v.startsWith('-') ? v.slice(1) : '-' + v); };
  return (
    <View style={{ marginBottom: 14 }}>
      <FieldLabel>{lab}</FieldLabel>
      <View style={{ flexDirection: 'row' }}>
        <View style={[inputBox(c, dark), { flex: 1, flexDirection: 'row', alignItems: multiline ? 'flex-start' : 'center' }]}>
          {icon && <View style={{ marginRight: 10, marginTop: multiline ? 14 : 0 }}><Icon name={icon} size={18} color={c.faint} /></View>}
          <TextInput value={value} onChangeText={onChangeText} keyboardType={keyboardType} placeholder={placeholder} placeholderTextColor={c.faint} multiline={multiline} editable={editable}
            style={[NO_OUTLINE, { flex: 1, color: c.text, fontSize: 15.5, paddingVertical: multiline ? 12 : 10, minHeight: multiline ? 80 : undefined, textAlignVertical: multiline ? 'top' : 'center' }]} />
        </View>
        {signed && editable && (
          <Pressable onPress={flip} hitSlop={6} accessibilityLabel="Make negative or positive" style={[inputBox(c, dark), { marginLeft: 8, width: 52, paddingHorizontal: 0, alignItems: 'center', justifyContent: 'center' }]}>
            <Text style={{ color: c.primary, fontSize: 19, fontWeight: '800' }}>±</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export function Select({ label: lab, value, options, onChange, placeholder = 'Select', allowClear, disabled, iconFor, display }: { label: string; value: string; options: string[]; onChange: (v: string) => void; placeholder?: string; allowClear?: boolean; disabled?: boolean; iconFor?: (v: string) => React.ReactNode; display?: (v: string) => string }) {
  const { c, dark } = useTheme();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const show = display ?? ((v: string) => v);
  const list = useMemo(() => options.filter((o) => show(o).toLowerCase().includes(q.toLowerCase())), [options, q]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={{ marginBottom: 14 }}>
      <FieldLabel>{lab}</FieldLabel>
      <PressableScale scaleTo={0.985} disabled={disabled} onPress={() => { setQ(''); setOpen(true); }} style={[inputBox(c, dark), { opacity: disabled ? 0.5 : 1, flexDirection: 'row', alignItems: 'center' }]}>
        {value !== '' && iconFor && <View style={{ marginRight: 10 }}>{iconFor(value)}</View>}
        <Text style={{ color: value ? c.text : c.faint, fontSize: 15.5, flex: 1 }} numberOfLines={1}>{value ? show(value) : placeholder}</Text>
        <Icon name="chevron-down" size={20} color={c.faint} />
      </PressableScale>
      <Sheet visible={open} title={lab} onClose={() => setOpen(false)}>
        {options.length > 8 && <SearchInput flat value={q} onChangeText={setQ} placeholder="Search" style={{ marginHorizontal: 16, marginBottom: 8 }} />}
        <FlatList
          data={allowClear ? ['', ...list] : list}
          keyExtractor={(o, i) => o + i}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 12 }}
          renderItem={({ item }) => {
            const on = item === value;
            return (
              <Pressable onPress={() => { onChange(item); setOpen(false); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 10, borderRadius: 14, backgroundColor: on ? c.primary + '17' : pressed ? c.input : 'transparent' })}>
                {item !== '' && iconFor && <View style={{ marginRight: 12 }}>{iconFor(item)}</View>}
                <Text style={{ color: item ? c.text : c.sub, fontSize: 15.5, flex: 1, fontWeight: on ? '700' : '400' }}>{item ? show(item) : 'None'}</Text>
                {on && <Icon name="check" size={20} color={c.primary} />}
              </Pressable>
            );
          }}
          ListEmptyComponent={<Sub style={{ padding: 18 }}>Nothing found</Sub>}
        />
      </Sheet>
    </View>
  );
}

export function DateField({ label: lab, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const { c, dark } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ marginBottom: 14 }}>
      <FieldLabel>{lab}</FieldLabel>
      <PressableScale scaleTo={0.985} onPress={() => setOpen(true)} style={[inputBox(c, dark), { flexDirection: 'row', alignItems: 'center' }]}>
        <Icon name="calendar-blank" size={18} color={c.faint} />
        <Text style={{ color: value ? c.text : c.faint, fontSize: 15.5, marginLeft: 10 }}>{value ? prettyDate(value) : 'Pick a date'}</Text>
      </PressableScale>
      <DatePickerSheet visible={open} value={value} title={lab} onClose={() => setOpen(false)} onPick={onChange} />
    </View>
  );
}

/* ================================================================== layout */
/** Standard screen: large title on the canvas (no coloured bar), round back button, optional actions. */
export function Screen({ title, onBack, right, children, scroll = true, subtitle }: { title: string; onBack?: () => void; right?: React.ReactNode; children?: React.ReactNode; scroll?: boolean; subtitle?: string }) {
  const { c, dark } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: insets.top + 12, paddingBottom: 12 }}>
        {onBack && <View style={{ marginRight: 12 }}><IconBtn icon="arrow-left" onPress={onBack} label="Back" /></View>}
        <View style={{ flex: 1 }}>
          <T weight="800" size={onBack ? 22 : 28} numberOfLines={1} style={{ letterSpacing: -0.4 }}>{title}</T>
          {subtitle && <Sub>{subtitle}</Sub>}
        </View>
        {right}
      </View>
      {scroll ? <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 4, paddingBottom: 110 + insets.bottom }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView> : <View style={{ flex: 1 }}>{children}</View>}
    </View>
  );
}
export function Line({ label: lab, value, color, bold }: { label: string; value: string; color?: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 }}>
      <T style={{ flexShrink: 1, paddingRight: 8 }} weight={bold ? '700' : '400'} size={14.5}>{lab}</T>
      <T weight={bold ? '800' : '600'} color={color} num size={14.5}>{value}</T>
    </View>
  );
}
export function Empty({ icon, title, text, action, onAction }: { icon: IconName; title: string; text?: string; action?: string; onAction?: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 34, paddingHorizontal: 20 }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: c.primary + '17', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
        <Icon name={icon} size={34} color={c.primary} />
      </View>
      <T weight="800" size={16} style={{ textAlign: 'center' }}>{title}</T>
      {text && <Sub style={{ textAlign: 'center', marginTop: 6, maxWidth: 280 }}>{text}</Sub>}
      {action && onAction && <Btn small title={action} onPress={onAction} style={{ marginTop: 16 }} />}
    </View>
  );
}
/* ================================================================== period picker */
/**
 * "‹  December 2026  ›" pill. With a month it steps month by month (across years); tapping the label opens a
 * sheet to jump to any month/year. Without a month it steps through `years`.
 */
export function MonthBar({ year, month, onYear, onMonth, years, onHero }: { year: number; month?: number; onYear: (y: number) => void; onMonth?: (m: number) => void; years: number[]; onHero?: boolean }) {
  const { c } = useTheme();
  const [pick, setPick] = useState(false);
  const monthly = onMonth != null && month != null;
  const yi = years.indexOf(year);
  const minY = Math.min(...years, year), maxY = Math.max(...years, year);
  const canPrev = monthly ? !(year <= minY && month === 0) : yi > 0;
  const canNext = monthly ? !(year >= maxY && month === 11) : yi >= 0 && yi < years.length - 1;
  const step = (d: number) => {
    if (!monthly) { onYear(years[yi + d]); return; }
    let m = month + d, y = year;
    if (m < 0) { m = 11; y--; } else if (m > 11) { m = 0; y++; }
    if (y !== year) onYear(y);
    onMonth(m);
  };
  const fg = onHero ? c.heroText : c.text;
  const dim = onHero ? 'rgba(255,255,255,0.3)' : c.border;
  const bg = onHero ? 'rgba(255,255,255,0.16)' : c.card;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: onHero ? 'flex-start' : 'stretch', backgroundColor: bg, borderRadius: 16, padding: 4, 
    marginTop:15, marginBottom: onHero ? 0 : 14, borderWidth: onHero ? 0 : StyleSheet.hairlineWidth, borderColor: c.border }}>
      <Pressable disabled={!canPrev} onPress={() => step(-1)} hitSlop={8} accessibilityLabel="Previous" style={{ padding: 6 }}><Icon name="chevron-left" size={22} color={canPrev ? fg : dim} /></Pressable>
      <Pressable onPress={() => setPick(true)} style={{ flex: onHero ? undefined : 1, alignItems: 'center', paddingHorizontal: 10 }} accessibilityLabel="Choose period">
        <T weight="700" size={15} color={fg}>{monthly ? MONTHS_LONG[month] + ' ' + year : String(year)}</T>
      </Pressable>
      <Pressable disabled={!canNext} onPress={() => step(1)} hitSlop={8} accessibilityLabel="Next" style={{ padding: 6 }}><Icon name="chevron-right" size={22} color={canNext ? fg : dim} /></Pressable>
      <Sheet visible={pick} title={monthly ? 'Choose month' : 'Choose year'} onClose={() => setPick(false)}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 6 }}>
          {Array.from({ length: maxY - minY + 1 }, (_, i) => minY + i).map((y) => <Chip key={y} label={String(y)} active={y === year} onPress={() => { onYear(y); if (!monthly) setPick(false); }} />)}
        </ScrollView>
        {monthly && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, paddingBottom: 12 }}>
            {MONTHS.map((m, k) => (
              <Pressable key={m} onPress={() => { onMonth(k); setPick(false); }} style={{ width: '25%', padding: 4 }}>
                <View style={{ paddingVertical: 14, borderRadius: 14, alignItems: 'center', backgroundColor: k === month ? c.primary : c.input }}>
                  <T weight="700" color={k === month ? c.onPrimary : c.text}>{m}</T>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </Sheet>
    </View>
  );
}
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/* ================================================================== charts */
export interface Slice { name: string; value: number; color: string }
/** Donut with a centre label. Slices under 1.5% are still drawn so small categories stay visible. */
export function Donut({ slices, size = 168, thickness = 22, center }: { slices: Slice[]; size?: number; thickness?: number; center?: React.ReactNode }) {
  const { c } = useTheme();
  const r = (size - thickness) / 2;
  const circ = 2 * Math.PI * r;
  const total = slices.reduce((a, s) => a + Math.max(0, s.value), 0);
  const gap = slices.length > 1 ? 3 : 0;
  // the ring draws itself clockwise; it redraws when the numbers change (another month)
  // The sweep runs on the UI thread (Reanimated), so drawing the ring never waits on the JS thread.
  const sweep = useSharedValue(reduceMotion() ? 1 : 0);
  const sweepKey = slices.map((s) => s.name + ':' + Math.round(s.value)).join('|');
  const firstSweep = useRef(true);
  useLayoutEffect(() => {
    if (reduceMotion()) { sweep.value = 1; return; }
    // the first draw sweeps round; new numbers (another month) redraw quickly from most of the way round
    const later = !firstSweep.current;
    firstSweep.current = false;
    sweep.value = later ? 0.55 : 0;
    sweep.value = withTiming(1, { duration: later ? 240 : 750, easing: REasing.out(REasing.quad) });
  }, [sweepKey]); // eslint-disable-line react-hooks/exhaustive-deps
  let acc = 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.input} strokeWidth={thickness} fill="none" />
        {total > 0 && slices.map((s) => {
          const len = (Math.max(0, s.value) / total) * circ;
          const full = Math.max(1.5, len - gap);
          const start = acc;
          acc += len;
          return <Arc key={s.name} sweep={sweep} start={start} full={full} circ={circ} cx={size / 2} r={r} stroke={s.color} thickness={thickness} />;
        })}
      </Svg>
      <PopIn>{center}</PopIn>
    </View>
  );
}

const AnimatedCircle = Reanimated.createAnimatedComponent(Circle);
/** One slice of the donut: its visible length follows the shared sweep value (0 to 1 around the whole ring). */
function Arc({ sweep, start, full, circ, cx, r, stroke, thickness }: { sweep: SharedValue<number>; start: number; full: number; circ: number; cx: number; r: number; stroke: string; thickness: number }) {
  const props = useAnimatedProps(() => {
    const dash = Math.min(full, Math.max(0, sweep.value * circ - start));
    return { strokeDasharray: [dash, circ - dash] };
  });
  return <AnimatedCircle animatedProps={props} cx={cx} cy={cx} r={r} stroke={stroke} strokeWidth={thickness} fill="none" strokeLinecap="butt"
    strokeDasharray={[0, circ]} strokeDashoffset={-start} transform={`rotate(-90 ${cx} ${cx})`} />;
}

export interface Series { name: string; color: string; values: number[] }
export function BarChart({ labels, series, height = 150, highlight }: { labels: string[]; series: Series[]; height?: number; highlight?: number }) {
  const { c } = useTheme();
  const [w, setW] = useState(0);
  const max = Math.max(1, ...series.flatMap((s) => s.values.map((v) => Math.max(0, v))));
  const n = Math.max(1, series.length);
  // fit every column into the card; bars thin out as months are added
  const colW = w > 0 ? w / Math.max(1, labels.length) : 0;
  const BW = colW > 0 ? Math.max(3, Math.min(n > 2 ? 8 : n === 2 ? 10 : 16, (colW - 6) / n - 2)) : 6;
  return (
    <View>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', alignItems: 'flex-end', height: height + 30, paddingTop: 6 }}>
        {w > 0 && labels.map((l, i) => {
          const on = highlight === i;
          return (
            <View key={l + i} style={{ width: colW, alignItems: 'center', backgroundColor: on ? c.primary + '14' : 'transparent', borderRadius: 10, paddingTop: 6 }}>
              <View style={{ height, flexDirection: 'row', alignItems: 'flex-end' }}>
                {series.map((s) => <GrowBar key={s.name} h={Math.max(3, (Math.max(0, s.values[i] ?? 0) / max) * height)} w={BW} color={s.color} opacity={highlight == null || on ? 1 : 0.55} delay={Math.min(i, 12) * 25} />)}
              </View>
              <Text numberOfLines={1} style={{ color: on ? c.text : c.sub, fontSize: labels.length > 8 ? 9.5 : 10.5, marginTop: 5, marginBottom: 4, fontWeight: on ? '700' : '400' }}>{l}</Text>
            </View>
          );
        })}
      </View>
      {series.length > 1 && <Legend items={series.map((s) => ({ name: s.name, color: s.color }))} />}
    </View>
  );
}
export function Legend({ items }: { items: { name: string; color: string }[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>
      {items.map((s) => (
        <View key={s.name} style={{ flexDirection: 'row', alignItems: 'center', marginRight: 14, marginBottom: 4 }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: s.color, marginRight: 6 }} />
          <Sub>{s.name}</Sub>
        </View>
      ))}
    </View>
  );
}
/** Ranked bars with a category badge per row. */
export function HBars({ items, color, total, onPress, iconType }: { items: { name: string; value: number }[]; color?: string; total?: number; onPress?: (name: string) => void; iconType?: TxType }) {
  const { c } = useTheme();
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length) return <Sub>No data for this period.</Sub>;
  return (
    <View>
      {items.map((i) => {
        const st = catStyle(i.name, iconType);
        const col = color ?? st.color;
        return (
          <Pressable key={i.name} disabled={!onPress} onPress={() => onPress?.(i.name)} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
            {iconType && <View style={{ marginRight: 12 }}><Badge icon={st.icon} color={st.color} size={34} /></View>}
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}>
                <T size={13.5} weight="600" style={{ flexShrink: 1 }} numberOfLines={1}>{catLabel(i.name)}</T>
                <T size={13.5} weight="700" num>{fmt(i.value)}{total ? <Text style={{ color: c.sub, fontWeight: '500' }}>{'  ' + Math.round((i.value / total) * 100) + '%'}</Text> : null}</T>
              </View>
              <View style={{ height: 7, backgroundColor: c.input, borderRadius: 4 }}>
                <GrowFill pct={(Math.max(0, i.value) / max) * 100} color={col} height={7} />
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
export function Progress({ value, color, height = 9 }: { value: number; color: string; height?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ height, backgroundColor: c.input, borderRadius: height / 2, marginVertical: 8, overflow: 'hidden' }}>
      <GrowFill pct={value * 100} color={color} height={height} />
    </View>
  );
}

/** Bar fill that grows from empty to `pct` (0 to 100) of its parent. */
function GrowFill({ pct, color, height }: { pct: number; color: string; height: number }) {
  const v = useReveal(Math.round(pct * 10));
  return <Animated.View style={{ height, width: Math.min(100, Math.max(0, pct)) + '%', backgroundColor: color, borderRadius: height / 2, transformOrigin: 'left center', transform: [{ scaleX: v }] }} />;
}
/** Vertical bar that grows up to height `h`. */
function GrowBar({ h, w, color, opacity, delay }: { h: number; w: number; color: string; opacity: number; delay: number }) {
  const v = useReveal(Math.round(h), delay);
  return <Animated.View style={{ width: w, marginHorizontal: 1, height: h, backgroundColor: color, opacity, borderRadius: w / 2, transformOrigin: 'center bottom', transform: [{ scaleY: v }] }} />;
}

/* ================================================================== re-exports */
// Reusable pieces live in src/components; they are re-exported here so screens keep importing from '../ui'.
export { Sheet, FormSheet } from './components/sheet';
export { confirm, notice, choose, DialogFrame, DialogHost } from './components/dialog';
export { DatePickerSheet } from './components/datepicker';
export { Toggle } from './components/toggle';
export { SearchInput, AmountInput } from './components/inputs';
export { PressableScale, FadeIn, PopIn, stagger, animateLayout, SwapIn, useSweep, useShake, Pop, reduceMotion, Chevron, SavedPulse, useColorEase } from './components/anim';
export { toast, ToastHost } from './components/toast';

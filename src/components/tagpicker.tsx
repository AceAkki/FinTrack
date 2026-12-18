import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { cleanTag, matchTags } from '../tags';
import { Icon, NO_OUTLINE, Overline, T, TextInput, useTheme } from '../ui';

/** Optional tags on an entry: chosen ones as chips (tap to remove), and a box that suggests matching tags as you type. */
export function TagPicker({ value, onChange, all }: { value: string[]; onChange: (t: string[]) => void; all: { tag: string; count: number }[] }) {
  const { c } = useTheme();
  const [text, setText] = useState('');
  // leaving the box keeps what was typed, unless the user is tapping a suggestion (that blurs the box first)
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const add = (raw: string) => {
    if (blurTimer.current) { clearTimeout(blurTimer.current); blurTimer.current = null; }
    const t = cleanTag(raw);
    if (t && !value.includes(t)) onChange([...value, t]);
    setText('');
  };
  const typed = (v: string) => {
    // a space or comma ends a tag
    if (/[\s,]$/.test(v) && v.trim()) { add(v); return; }
    setText(v);
  };
  const ideas = text.trim() ? matchTags(all, text, 8).filter((t) => !value.includes(t)).slice(0, 5) : [];
  const pill = (t: string, on: boolean) => (
    <Pressable key={(on ? 'on-' : '') + t} onPress={() => (on ? onChange(value.filter((x) => x !== t)) : add(t))}
      accessibilityRole="button" accessibilityLabel={on ? 'Remove tag ' + t : 'Add tag ' + t}
      style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6, marginRight: 6, marginBottom: 6, backgroundColor: on ? c.primary : c.input }}>
      <T size={13} weight="700" color={on ? c.onPrimary : c.sub}>#{t}</T>
      {on && <View style={{ marginLeft: 4 }}><Icon name="close" size={13} color={c.onPrimary} /></View>}
    </Pressable>
  );
  return (
    <View style={{ marginBottom: 6 }}>
      <Overline style={{ marginBottom: 8, marginLeft: 2 }}>Tags (optional)</Overline>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
        {value.map((t) => pill(t, true))}
        <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 999, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border, paddingHorizontal: 10, marginBottom: 6, minWidth: 120 }}>
          <T size={13} weight="700" color={c.faint}>#</T>
          <TextInput value={text} onChangeText={typed} onSubmitEditing={() => add(text)} onBlur={() => { if (text.trim()) { const v = text; blurTimer.current = setTimeout(() => add(v), 250); } }}
            placeholder={value.length ? 'another' : 'e.g. goa-trip'} placeholderTextColor={c.faint} autoCapitalize="none" autoCorrect={false} returnKeyType="done" blurOnSubmit={false}
            style={[NO_OUTLINE, { color: c.text, fontSize: 13.5, paddingVertical: 6, paddingHorizontal: 4, minWidth: 90 }]} />
        </View>
      </View>
      {ideas.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 2 }}>{ideas.map((t) => pill(t, false))}</View>}
    </View>
  );
}

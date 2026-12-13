import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { DialogFrame } from './components/dialog';
import { Btn, T, useTheme, NO_OUTLINE, TextInput } from './ui';

/** Small text-entry dialog (Alert.prompt does not exist on Android). Same look and animation as every other dialog. */
export function PromptModal({ visible, title, initial = '', keyboard = 'default', onSubmit, onCancel }: { visible: boolean; title: string; initial?: string; keyboard?: 'default' | 'numeric' | 'decimal-pad'; onSubmit: (v: string) => void; onCancel: () => void }) {
  const { c } = useTheme();
  const [v, setV] = useState(initial);
  useEffect(() => { if (visible) setV(initial); }, [visible, initial]);
  return (
    <DialogFrame visible={visible} onClose={onCancel} align="top">
      <T weight="800" size={18} style={{ marginBottom: 14 }}>{title}</T>
      <TextInput autoFocus value={v} onChangeText={setV} keyboardType={keyboard} placeholderTextColor={c.sub} style={[NO_OUTLINE, { backgroundColor: c.input, color: c.text, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, fontSize: 17 }]} onSubmitEditing={() => onSubmit(v)} />
      <View style={{ flexDirection: 'row', marginTop: 18 }}>
        <Btn title="Cancel" kind="ghost" onPress={onCancel} style={{ flex: 1, marginRight: 8 }} />
        <Btn title="OK" onPress={() => onSubmit(v)} style={{ flex: 1 }} />
      </View>
    </DialogFrame>
  );
}

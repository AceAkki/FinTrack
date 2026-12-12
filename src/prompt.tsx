import React, { useEffect, useState } from 'react';
import { Modal, View } from 'react-native';
import { Btn, T, useTheme, NO_OUTLINE, TextInput } from './ui';

/** Small text-entry dialog (Alert.prompt does not exist on Android). */
export function PromptModal({ visible, title, initial = '', keyboard = 'default', onSubmit, onCancel }: { visible: boolean; title: string; initial?: string; keyboard?: 'default' | 'numeric' | 'decimal-pad'; onSubmit: (v: string) => void; onCancel: () => void }) {
  const { c } = useTheme();
  const [v, setV] = useState(initial);
  useEffect(() => { if (visible) setV(initial); }, [visible, initial]);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: 'rgba(8,10,20,0.55)', justifyContent: 'center', padding: 22 }}>
        <View style={{ backgroundColor: c.card, borderRadius: 24, padding: 20 }}>
          <T weight="800" size={17} style={{ marginBottom: 14 }}>{title}</T>
          <TextInput autoFocus value={v} onChangeText={setV} keyboardType={keyboard} placeholderTextColor={c.sub} style={[NO_OUTLINE, { backgroundColor: c.input, color: c.text, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, fontSize: 17 }]} onSubmitEditing={() => onSubmit(v)} />
          <View style={{ flexDirection: 'row', marginTop: 18 }}>
            <Btn title="Cancel" kind="ghost" onPress={onCancel} style={{ flex: 1, marginRight: 8 }} />
            <Btn title="OK" onPress={() => onSubmit(v)} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

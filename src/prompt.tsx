import React, { useEffect, useState } from 'react';
import { Modal, TextInput, View } from 'react-native';
import { Btn, T, useTheme } from './ui';

/** Small text-entry dialog (Alert.prompt does not exist on Android). */
export function PromptModal({ visible, title, initial = '', keyboard = 'default', onSubmit, onCancel }: { visible: boolean; title: string; initial?: string; keyboard?: 'default' | 'numeric' | 'decimal-pad'; onSubmit: (v: string) => void; onCancel: () => void }) {
  const { c } = useTheme();
  const [v, setV] = useState(initial);
  useEffect(() => { if (visible) setV(initial); }, [visible, initial]);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: '#00000066', justifyContent: 'center', padding: 24 }}>
        <View style={{ backgroundColor: c.card, borderRadius: 14, padding: 16 }}>
          <T bold size={16} style={{ marginBottom: 10 }}>{title}</T>
          <TextInput autoFocus value={v} onChangeText={setV} keyboardType={keyboard} placeholderTextColor={c.sub} style={{ backgroundColor: c.input, color: c.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, borderWidth: 1, borderColor: c.border }} onSubmitEditing={() => onSubmit(v)} />
          <View style={{ flexDirection: 'row', marginTop: 14 }}>
            <Btn title="Cancel" kind="ghost" onPress={onCancel} style={{ flex: 1, marginRight: 8 }} />
            <Btn title="OK" onPress={() => onSubmit(v)} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

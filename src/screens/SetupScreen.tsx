import React, { useState } from 'react';
import { View } from 'react-native';
import { num, todayYmd } from '../format';
import { useStore } from '../store';
import { success } from '../haptics';
import { Btn, Card, DateField, FadeIn, Icon, NO_OUTLINE, Screen, Sub, T, TextInput, useTheme } from '../ui';

/** Shown once on an empty install: opening balances and the date they are as of. Skip is always available. */
export default function SetupScreen({ onDone }: { onDone: () => void }) {
  const s = useStore();
  const { c } = useTheme();
  const [vals, setVals] = useState<Record<string, string>>({});
  const [date, setDate] = useState(todayYmd());
  const [busy, setBusy] = useState(false);

  const finish = async (save: boolean) => {
    setBusy(true);
    try {
      if (save) {
        const next = s.accounts.map((a) => ({ ...a, opening: vals[a.name] ? num(vals[a.name]) : a.opening }));
        await s.setAccounts(next);
        await s.setMeta('startDate', date);
        success();
      }
      await s.setMeta('setup', '1');
    } finally { setBusy(false); }
    onDone();
  };

  return (
    <Screen title="Welcome to FinTrack" subtitle="Two minutes to set your starting point">
      <FadeIn>
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
            <Icon name="wallet-outline" size={20} color={c.primary} />
            <T bold size={15} style={{ marginLeft: 8 }}>What is in each account today?</T>
          </View>
          <Sub style={{ marginBottom: 12 }}>Leave blank for zero. You can change these, rename accounts or add more later under More, then Accounts.</Sub>
          {s.accounts.map((a) => (
            <View key={a.name} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
              <View style={{ flex: 1 }}>
                <T size={14} weight="600">{a.name}</T>
                <Sub>{a.kind}</Sub>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.input, borderRadius: 12, paddingHorizontal: 12, width: 140 }}>
                <T color={c.faint}>₹</T>
                <TextInput value={vals[a.name] ?? ''} onChangeText={(v) => setVals((p) => ({ ...p, [a.name]: v }))} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={c.faint}
                  accessibilityLabel={a.name + ' opening balance'} style={[NO_OUTLINE, { flex: 1, color: c.text, fontSize: 15, paddingVertical: 9, marginLeft: 6, textAlign: 'right' }]} />
              </View>
            </View>
          ))}
          <View style={{ marginTop: 6 }}>
            <DateField label="These balances are as of" value={date} onChange={setDate} />
          </View>
        </Card>
        <Btn title="Start tracking" icon="check" onPress={() => finish(true)} disabled={busy} style={{ marginTop: 14 }} />
        <Btn title="Skip for now" kind="ghost" onPress={() => finish(false)} disabled={busy} style={{ marginTop: 10 }} />
      </FadeIn>
    </Screen>
  );
}

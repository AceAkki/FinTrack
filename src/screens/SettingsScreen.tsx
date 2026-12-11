import React, { useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { useNav } from '../nav';
import { PromptModal } from '../prompt';
import { useStore } from '../store';
import { Btn, Card, DateField, Screen, Seg, Sub, T, useTheme } from '../ui';

export default function SettingsScreen() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const [adding, setAdding] = useState(false);
  const themeLabel = s.meta.theme === 'dark' ? 'Dark' : s.meta.theme === 'light' ? 'Light' : 'Auto';

  const toggleLock = async (on: boolean) => {
    if (!on) { await s.setMeta('lock', '0'); return; }
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    if (level === LocalAuthentication.SecurityLevel.NONE) { Alert.alert('Not available', 'Set up a fingerprint, face or screen lock in your phone settings first.'); return; }
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Confirm to turn on app lock' });
    if (r.success) await s.setMeta('lock', '1');
  };
  const savePayments = (list: string[]) => s.setMeta('payments', JSON.stringify(list));

  return (
    <Screen title="Settings" onBack={nav.pop}>
      <Card>
        <T bold style={{ marginBottom: 8 }}>Look</T>
        <Seg options={['Auto', 'Light', 'Dark']} value={themeLabel as 'Auto' | 'Light' | 'Dark'} onChange={(v) => s.setMeta('theme', v.toLowerCase())} />
      </Card>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
          <View style={{ flex: 1 }}><T bold>App lock</T><Sub>Ask for fingerprint / face / screen lock when opening the app</Sub></View>
          <Switch value={s.meta.lock === '1'} onValueChange={toggleLock} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}><T bold>Budget alerts</T><Sub>Notify me when a category reaches 80% or goes over its monthly budget</Sub></View>
          <Switch value={s.meta.alerts !== '0'} onValueChange={(v) => s.setMeta('alerts', v ? '1' : '0')} />
        </View>
      </Card>
      <Card>
        <T bold style={{ marginBottom: 8 }}>Tracking start date</T>
        <DateField label="Opening balances on the Accounts screen are as of this date" value={s.startDate} onChange={(v) => s.setMeta('startDate', v)} />
        <Sub>Monthly Summary carries your balance forward from this date. Leave it on your first entry date unless you know your balance on another day.</Sub>
      </Card>
      <Card>
        <T bold style={{ marginBottom: 8 }}>Payment methods</T>
        {s.payments.map((p) => (
          <View key={p} style={{ flexDirection: 'row', paddingVertical: 5 }}>
            <T style={{ flex: 1 }}>{p}</T>
            <Pressable hitSlop={8} onPress={() => savePayments(s.payments.filter((x) => x !== p))}><Sub style={{ color: c.red }}>Remove</Sub></Pressable>
          </View>
        ))}
        <Btn small kind="ghost" title="+ Add method" onPress={() => setAdding(true)} style={{ marginTop: 8, alignSelf: 'flex-start' }} />
      </Card>
      <PromptModal visible={adding} title="New payment method" onCancel={() => setAdding(false)} onSubmit={(v) => { setAdding(false); const n = v.trim(); if (n && !s.payments.includes(n)) savePayments([...s.payments, n]); }} />
    </Screen>
  );
}

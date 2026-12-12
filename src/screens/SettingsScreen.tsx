import React, { useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { useNav } from '../nav';
import { PromptModal } from '../prompt';
import { useStore } from '../store';
import { Badge, Btn, Card, Chip, confirm, DateField, Gradient, Row, Screen, Sub, T, useTheme } from '../ui';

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
      <T weight="800" size={13} color={c.sub} style={{ marginLeft: 6, marginBottom: 8, letterSpacing: 0.6 }}>LOOK</T>
      <View style={{ flexDirection: 'row', marginBottom: 14, marginHorizontal: -5 }}>
        {(['auto', 'light', 'dark'] as const).map((m) => {
          const on = (s.meta.theme ?? 'auto') === m;
          return (
            <Pressable key={m} onPress={() => s.setMeta('theme', m)} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ flex: 1, padding: 5 }}>
              <View style={{ borderRadius: 18, padding: 6, borderWidth: 2, borderColor: on ? c.primary : 'transparent', backgroundColor: c.card }}>
                <View style={{ height: 74, borderRadius: 13, overflow: 'hidden', flexDirection: 'row' }}>
                  {(m === 'auto' ? ['light', 'dark'] : [m]).map((x) => (
                    <View key={x} style={{ flex: 1, backgroundColor: x === 'dark' ? '#090B12' : '#F2F4FA', padding: 6 }}>
                      <Gradient colors={x === 'dark' ? ['#1C2142', '#0D101C'] : ['#4B5BF6', '#8A4DF5']} style={{ height: 22, borderRadius: 6, marginBottom: 5 }} />
                      <View style={{ height: 10, borderRadius: 4, backgroundColor: x === 'dark' ? '#131725' : '#FFFFFF', marginBottom: 4 }} />
                      <View style={{ height: 10, width: '70%', borderRadius: 4, backgroundColor: x === 'dark' ? '#131725' : '#FFFFFF' }} />
                    </View>
                  ))}
                </View>
                <T weight={on ? '800' : '600'} size={13} color={on ? c.primary : c.text} style={{ textAlign: 'center', marginTop: 6, marginBottom: 2 }}>{m === 'auto' ? 'Auto' : m === 'light' ? 'Bright' : 'Dark'}</T>
              </View>
            </Pressable>
          );
        })}
      </View>

      <Card pad={6} style={{ paddingHorizontal: 14 }}>
        <Row left={<Badge icon="fingerprint" color="#4B5BF6" size={38} />} title="App lock" sub="Fingerprint, face or phone lock to open"
          right={<Switch value={s.meta.lock === '1'} onValueChange={toggleLock} trackColor={{ true: c.primary, false: c.border }} thumbColor="#FFFFFF" />} />
        <Row last left={<Badge icon="bell-ring" color="#F59F00" size={38} />} title="Budget alerts" sub="At 80% and when a category goes over"
          right={<Switch value={s.meta.alerts !== '0'} onValueChange={(v) => s.setMeta('alerts', v ? '1' : '0')} trackColor={{ true: c.primary, false: c.border }} thumbColor="#FFFFFF" />} />
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
          <Badge icon="calendar-start" color="#12B886" size={38} />
          <T weight="700" size={15} style={{ marginLeft: 12 }}>Tracking start date</T>
        </View>
        <DateField label="Opening balances on the Accounts screen are as of this date" value={s.startDate} onChange={(v) => s.setMeta('startDate', v)} />
        <Sub>The monthly summary carries your balance forward from this date. Leave it on your first entry date unless you know your balance on another day.</Sub>
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
          <Badge icon="credit-card-outline" color="#E64980" size={38} />
          <T weight="700" size={15} style={{ marginLeft: 12, flex: 1 }}>Payment methods</T>
          <Btn small kind="ghost" icon="plus" title="Add" onPress={() => setAdding(true)} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {s.payments.map((p) => <Chip key={p} label={p} icon="close" onPress={() => confirm('Remove payment method?', p, () => savePayments(s.payments.filter((x) => x !== p)), 'Remove')} />)}
        </View>
        <Sub>Tap one to remove it.</Sub>
      </Card>
      <PromptModal visible={adding} title="New payment method" onCancel={() => setAdding(false)} onSubmit={(v) => { setAdding(false); const n = v.trim(); if (n && !s.payments.includes(n)) savePayments([...s.payments, n]); }} />
    </Screen>
  );
}

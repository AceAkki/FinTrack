import React, { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, View } from 'react-native';
import { investmentRows } from '../calc';
import { fmt, num, pct, prettyDate, todayYmd } from '../format';
import { useNav } from '../nav';
import { useStore } from '../store';
import type { Investment } from '../types';
import { Btn, Card, confirm, DateField, Field, Line, Screen, Select, Sub, T, useTheme } from '../ui';

export default function InvestmentsScreen() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const rows = useMemo(() => investmentRows(s.tx, s.investments, s.mains), [s.tx, s.investments, s.mains]);
  const tot = rows.reduce((a, r) => ({ inv: a.inv + r.invested, rec: a.rec + r.received, val: a.val + r.valueUsed, gain: a.gain + (r.gain ?? 0) }), { inv: 0, rec: 0, val: 0, gain: 0 });
  const [form, setForm] = useState<Investment | 'new' | null>(null);
  const [f, setF] = useState({ name: '', category: '', heldAt: '', startDate: '', other: '', value: '', valueDate: '', notes: '' });
  const open = (i: Investment | 'new') => {
    setF(i === 'new' ? { name: '', category: '', heldAt: '', startDate: todayYmd(), other: '', value: '', valueDate: '', notes: '' }
      : { name: i.name, category: i.category, heldAt: i.heldAt, startDate: i.startDate, other: i.otherInvested ? String(i.otherInvested) : '', value: i.currentValue != null ? String(i.currentValue) : '', valueDate: i.valueDate, notes: i.notes });
    setForm(i);
  };
  const save = async () => {
    if (!f.name.trim()) { Alert.alert('Name needed', 'Give the investment a name.'); return; }
    const base = { name: f.name.trim(), category: f.category, heldAt: f.heldAt.trim(), startDate: f.startDate, otherInvested: num(f.other), currentValue: f.value.trim() === '' ? null : num(f.value), valueDate: f.value.trim() === '' ? f.valueDate : f.valueDate || todayYmd(), notes: f.notes.trim() };
    const editing = form !== 'new' && form != null ? form : null;
    setForm(null);
    if (editing) await s.saveInvestment({ ...base, id: editing.id }); else await s.saveInvestment(base);
  };
  const invCats = s.mains.filter((m) => m.type === 'Investment').map((m) => m.name);

  return (
    <Screen title="Investments" onBack={nav.pop} right={<Btn small kind="ghost" title="+ New" onPress={() => open('new')} style={{ backgroundColor: c.card }} />}>
      <Card>
        <Line label="Invested" value={fmt(tot.inv)} />
        <Line label="Interest / income received" value={fmt(tot.rec)} />
        <Line label="Current value" value={fmt(tot.val)} />
        <Line label="Gain / loss" value={fmt(tot.gain)} bold color={tot.gain < 0 ? c.red : c.green} />
      </Card>
      {rows.length === 0 && <Sub style={{ marginBottom: 10 }}>No investments yet. Tap + New.</Sub>}
      {rows.map((r) => (
        <Pressable key={r.inv.id} onPress={() => open(r.inv)}>
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T bold style={{ flexShrink: 1 }}>{r.inv.name}</T>
              <T bold color={(r.gain ?? 0) < 0 ? c.red : c.green}>{r.gain == null ? '-' : fmt(r.gain)}</T>
            </View>
            <Sub>{[r.inv.category, r.inv.heldAt].filter(Boolean).join(' · ')}</Sub>
            <Line label="Invested" value={fmt(r.invested)} />
            <Line label="Received (interest / dividends)" value={fmt(r.received)} />
            <Line label={'Current value' + (r.inv.valueDate ? ' (' + prettyDate(r.inv.valueDate) + ')' : '')} value={r.inv.currentValue == null ? 'not entered' : fmt(r.inv.currentValue)} />
            {r.ret != null && <Line label="Return" value={pct(r.ret) + (r.annualised != null ? '  ·  ' + pct(r.annualised) + ' a year' : '')} />}
          </Card>
        </Pressable>
      ))}
      <Sub>Money you put in: add an entry of type Investment with the SAME name in Description. Interest, dividends or maturity you receive: an Income entry with the same Description. Annualised return shows after 90 days and is only rough for SIPs.</Sub>

      <Modal visible={form != null} animationType="slide" onRequestClose={() => setForm(null)}>
        <Screen title={form === 'new' ? 'New investment' : 'Edit investment'} onBack={() => setForm(null)}>
          <Field label="Name (must match the Description of its entries)" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} />
          <Select label="Category" value={f.category} options={invCats} onChange={(v) => setF({ ...f, category: v })} allowClear />
          <Field label="Held at (bank / broker)" value={f.heldAt} onChangeText={(v) => setF({ ...f, heldAt: v })} />
          <DateField label="Start date" value={f.startDate} onChange={(v) => setF({ ...f, startDate: v })} />
          <Field label="Other amount invested (before you started tracking)" value={f.other} onChangeText={(v) => setF({ ...f, other: v })} keyboardType="decimal-pad" />
          <Field label="Current value" value={f.value} onChangeText={(v) => setF({ ...f, value: v })} keyboardType="decimal-pad" />
          <DateField label="Value as on" value={f.valueDate || todayYmd()} onChange={(v) => setF({ ...f, valueDate: v })} />
          <Field label="Notes" value={f.notes} onChangeText={(v) => setF({ ...f, notes: v })} multiline />
          <Btn title="Save" onPress={save} />
          {form !== 'new' && form != null && <Btn title="Delete" kind="danger" style={{ marginTop: 10 }} onPress={() => confirm('Delete investment?', form.name + ' (your entries stay)', async () => { const id = form.id; setForm(null); await s.removeInvestment(id); })} />}
        </Screen>
      </Modal>
    </Screen>
  );
}

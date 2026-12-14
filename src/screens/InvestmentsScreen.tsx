import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { catStyle, label } from '../catstyle';
import { investmentRows } from '../calc';
import { fmt, num, pct, prettyDate, todayYmd } from '../format';
import { useNav } from '../nav';
import { useStore } from '../store';
import type { Investment } from '../types';
import { Badge, Btn, Card, confirm, DateField, Empty, Field, Gradient, IconBtn, Line, Money, Screen, Select, Sub, T, useTheme, notice, FormSheet, FadeIn, stagger } from '../ui';

export default function InvestmentsScreen() {
  const s = useStore();
  const nav = useNav();
  const { c, dark } = useTheme();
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
    if (!f.name.trim()) { notice('Name needed', 'Give the investment a name.'); return; }
    const base = { name: f.name.trim(), category: f.category, heldAt: f.heldAt.trim(), startDate: f.startDate, otherInvested: num(f.other), currentValue: f.value.trim() === '' ? null : num(f.value), valueDate: f.value.trim() === '' ? f.valueDate : f.valueDate || todayYmd(), notes: f.notes.trim() };
    const editing = form !== 'new' && form != null ? form : null;
    setForm(null);
    if (editing) await s.saveInvestment({ ...base, id: editing.id }); else await s.saveInvestment(base);
  };
  const invCats = s.mains.filter((m) => m.type === 'Investment').map((m) => m.name);

  return (
    <Screen title="Investments" onBack={nav.pop} right={<IconBtn icon="plus" onPress={() => open('new')} color={c.onPrimary} bg={c.primary} label="New investment" />}>
      <Gradient colors={dark ? c.hero : ['#6741D9', '#9C36B5']} glow={dark ? c.glow : '#FFFFFF'} style={{ borderRadius: 26, padding: 20, marginBottom: 16 }}>
        <T size={13} weight="600" color={c.heroSub}>Current value</T>
        <Money animate value={tot.val} size={32} weight="800" color={c.heroText} />
        <View style={{ flexDirection: 'row', marginTop: 14, marginHorizontal: -4 }}>
          {[['Invested', tot.inv], ['Received', tot.rec], ['Gain / loss', tot.gain]].map(([l, v]) => (
            <View key={l as string} style={{ flex: 1, padding: 4 }}>
              <View style={{ backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 14, padding: 10 }}>
                <T size={11.5} weight="600" color={c.heroSub}>{l as string}</T>
                <Money value={v as number} size={14} weight="800" color={c.heroText} />
              </View>
            </View>
          ))}
        </View>
      </Gradient>
      {rows.length === 0 && <Card><Empty icon="chart-line" title="No investments yet" text="Add your FDs, mutual funds, stocks or PPF to see what they're earning." /></Card>}
      {rows.map((r, idx) => {
        const st = catStyle(r.inv.category || 'Investment', 'Investment');
        const g = r.gain ?? 0;
        return (
          <FadeIn key={r.inv.id} delay={stagger(idx)} y={10} duration={320}><Card onPress={() => open(r.inv)} pad={16}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Badge icon={st.icon} color={st.color} size={42} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <T weight="700" size={15} numberOfLines={1}>{r.inv.name}</T>
                <Sub numberOfLines={1}>{[r.inv.category && label(r.inv.category), r.inv.heldAt].filter(Boolean).join(' · ') || 'Investment'}</Sub>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <T weight="800" size={15} num>{r.inv.currentValue == null ? '–' : '₹' + fmt(r.inv.currentValue)}</T>
                {r.gain != null && <T size={12.5} weight="700" num color={g < 0 ? c.red : c.green}>{g < 0 ? '−' : '+'}₹{fmt(Math.abs(g))}{r.ret != null ? ' · ' + pct(r.ret) : ''}</T>}
              </View>
            </View>
            <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginVertical: 10 }} />
            <Line label="Invested" value={'₹' + fmt(r.invested)} />
            <Line label="Received (interest / dividends)" value={'₹' + fmt(r.received)} />
            <Line label={'Current value' + (r.inv.valueDate ? ' (' + prettyDate(r.inv.valueDate) + ')' : '')} value={r.inv.currentValue == null ? 'not entered' : '₹' + fmt(r.inv.currentValue)} />
            {r.annualised != null && <Line label="Per year (rough)" value={pct(r.annualised)} />}
          </Card></FadeIn>
        );
      })}
      <Sub>Money you put in: add an Investment entry with the same name in Description. Interest, dividends or maturity you receive: an Income entry with the same Description. The yearly return shows after 90 days and is only rough for SIPs.</Sub>

      <FormSheet visible={form != null} title={form === 'new' ? 'New investment' : 'Edit investment'} onClose={() => setForm(null)}>
        <View>
          <Field label="Name (must match the Description of its entries)" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} />
          <Select label="Category" value={f.category} options={invCats} onChange={(v) => setF({ ...f, category: v })} allowClear />
          <Field label="Held at (bank / broker)" value={f.heldAt} onChangeText={(v) => setF({ ...f, heldAt: v })} />
          <DateField label="Start date" value={f.startDate} onChange={(v) => setF({ ...f, startDate: v })} />
          <Field label="Other amount invested (before you started tracking)" value={f.other} onChangeText={(v) => setF({ ...f, other: v })} keyboardType="decimal-pad" />
          <Field label="Current value" value={f.value} onChangeText={(v) => setF({ ...f, value: v })} keyboardType="decimal-pad" />
          <DateField label="Value as on" value={f.valueDate || todayYmd()} onChange={(v) => setF({ ...f, valueDate: v })} />
          <Field label="Notes" value={f.notes} onChangeText={(v) => setF({ ...f, notes: v })} multiline />
          <Btn title="Save" icon="check" onPress={save} />
          {form !== 'new' && form != null && <Btn title="Delete" icon="delete-outline" kind="danger" style={{ marginTop: 10 }} onPress={() => confirm('Delete investment?', form.name + ' (your entries stay)', async () => { const id = form.id; setForm(null); await s.removeInvestment(id); })} />}
        </View>
      </FormSheet>
    </Screen>
  );
}

import React, { useMemo, useRef, useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';
import { checkTx } from '../calc';
import { num, todayYmd } from '../format';
import { useNav } from '../nav';
import { PromptModal } from '../prompt';
import { useStore } from '../store';
import { TX_TYPES, type NewTx, type TxType } from '../types';
import { Btn, Card, confirm, DateField, Field, Screen, Select, Seg, Sub, T, useTheme } from '../ui';

const TYPE_COLORS: Partial<Record<TxType, string>> = { Expense: '#B23B3B', Income: '#2E7D32', Investment: '#5B4B9A', Transfer: '#B7791F' };

export default function AddScreen({ id, preset }: { id?: number; preset?: Partial<NewTx> }) {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const editing = id != null ? s.tx.find((t) => t.id === id) : undefined;
  const init: Partial<NewTx> = editing ?? preset ?? {};
  const initType = (init.main && s.tm.get(init.main)) || 'Expense';

  const [type, setType] = useState<TxType>(initType);
  const [date, setDate] = useState(init.date ?? todayYmd());
  const [main, setMain] = useState(init.main ?? '');
  const [sub, setSub] = useState(init.sub ?? '');
  const [desc, setDesc] = useState(init.description ?? '');
  const [amount, setAmount] = useState(init.amount != null ? String(init.amount) : '');
  const [payment, setPayment] = useState(init.payment ?? '');
  const [notes, setNotes] = useState(init.notes ?? '');
  const [split, setSplit] = useState(!!init.share);
  const [share, setShare] = useState(init.share ? String(init.share) : '');
  const [splitWith, setSplitWith] = useState(init.splitWith ?? '');
  const [repaid, setRepaid] = useState(init.repaid ? String(init.repaid) : '');
  const [account, setAccount] = useState(init.account ?? '');
  const [toAccount, setToAccount] = useState(init.toAccount ?? '');
  const [askRecurring, setAskRecurring] = useState(false);
  const [focusDesc, setFocusDesc] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false); // blocks a second tap before the first save has finished

  const mainsOfType = useMemo(() => s.mains.filter((m) => m.type === type).map((m) => m.name), [s.mains, type]);
  const subs = s.mains.find((m) => m.name === main)?.subs ?? [];
  const accountNames = s.accounts.map((a) => a.name);

  // suggestions: most recent entry per description that matches what is typed
  const suggestions = useMemo(() => {
    const q = desc.trim().toLowerCase();
    if (q.length < 2 || !focusDesc) return [];
    const seen = new Set<string>();
    const out = [];
    for (let i = s.tx.length - 1; i >= 0 && out.length < 5; i--) {
      const t = s.tx[i];
      const k = t.description.toLowerCase();
      if (k.includes(q) && k !== q && !seen.has(k)) { seen.add(k); out.push(t); }
    }
    return out;
  }, [desc, focusDesc, s.tx]);

  const pickType = (t: TxType) => {
    setType(t);
    const names = s.mains.filter((m) => m.type === t).map((m) => m.name);
    if (!names.includes(main)) { setMain(t === 'Transfer' && names.length === 1 ? names[0] : ''); setSub(''); }
  };
  const applySuggestion = (t: (typeof s.tx)[number]) => {
    setDesc(t.description); setFocusDesc(false);
    const ty = s.tm.get(t.main);
    if (ty) setType(ty);
    setMain(t.main); setSub(t.sub); setPayment(t.payment); setAccount(t.account); setToAccount(t.toAccount);
    if (!amount) setAmount(String(t.amount));
  };

  const build = (): NewTx | null => {
    const a = num(amount);
    if (!main) { Alert.alert('Pick a category', 'Choose the main category first.'); return null; }
    if (!(a > 0)) { Alert.alert('Amount needed', 'Enter an amount above zero.'); return null; }
    const sh = type === 'Transfer' || !split ? 0 : num(share);
    if (sh > a) { Alert.alert('Check the split', "Others' share cannot be more than the amount."); return null; }
    return {
      date, main, sub, description: desc.trim(), amount: a, payment, notes: notes.trim(), share: sh,
      splitWith: sh || type === 'Transfer' ? splitWith.trim() : '', repaid: type === 'Transfer' || split ? num(repaid) : 0, account, toAccount: type === 'Transfer' ? toAccount : '',
    };
  };
  const warn = (t: NewTx) => {
    const p = checkTx({ ...t, id: 0 }, s.mains, s.accounts);
    return p === 'Transfer needs From/To' ? 'This transfer needs a From and a To account (they must be different).' : '';
  };
  const save = async (another: boolean) => {
    if (savingRef.current) return;
    const t = build();
    if (!t) return;
    const w = warn(t);
    if (w) { Alert.alert('Check the accounts', w); return; }
    savingRef.current = true;
    setSaving(true);
    try {
      if (editing) await s.editTx({ ...t, id: editing.id }); else await s.addTx(t);
    } catch (e) {
      Alert.alert('Not saved', e instanceof Error ? e.message : String(e));
      return;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
    if (another && !editing) {
      setAmount(''); setDesc(''); setNotes(''); setShare(''); setRepaid(''); setSplit(false);
    } else nav.pop();
  };
  const saveTemplate = async (name: string) => {
    setAskRecurring(false);
    const t = build();
    if (!t || !name.trim() || savingRef.current) return;
    savingRef.current = true;
    try {
      await s.saveRecurring({ name: name.trim(), main: t.main, sub: t.sub, description: t.description, amount: t.amount, payment: t.payment, account: t.account, toAccount: t.toAccount, day: Number(t.date.slice(8, 10)) });
    } catch (e) {
      Alert.alert('Not saved', e instanceof Error ? e.message : String(e));
      return;
    } finally {
      savingRef.current = false;
    }
    Alert.alert('Saved', 'Find it under More → Recurring entries.');
  };
  const tColor = TYPE_COLORS[type] ?? c.primary;

  return (
    <Screen title={editing ? 'Edit entry' : 'Add entry'} onBack={nav.pop}>
      <Seg options={TX_TYPES} value={type} onChange={pickType} colors={TYPE_COLORS} />
      <View style={{ height: 14 }} />
      <Field label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" />
      <DateField label="Date" value={date} onChange={setDate} />
      <Select label="Main category" value={main} options={mainsOfType} onChange={(v) => { setMain(v); setSub(''); }} />
      <Select label="Sub category" value={sub} options={subs} onChange={setSub} disabled={!main} allowClear />
      <Field label="Description" value={desc} onChangeText={(v) => { setDesc(v); setFocusDesc(true); }} placeholder={type === 'Investment' ? 'Use the same name as on the Investments screen' : 'What was it?'} />
      {suggestions.length > 0 && (
        <Card style={{ marginTop: -6 }}>
          <Sub style={{ marginBottom: 4 }}>Tap to reuse an earlier entry</Sub>
          {suggestions.map((t) => (
            <Pressable key={t.id} onPress={() => applySuggestion(t)} style={{ paddingVertical: 7 }}>
              <T color={tColor}>{t.description}</T>
              <Sub>{t.main} › {t.sub || '-'} · {t.amount}</Sub>
            </Pressable>
          ))}
        </Card>
      )}
      <Select label={type === 'Transfer' ? 'From account (blank = outside, e.g. lent)' : 'Account (blank = default: ' + (s.defaultAccount || 'none') + ')'} value={account} options={accountNames} onChange={setAccount} allowClear />
      {type === 'Transfer' && <Select label="To account (blank = outside)" value={toAccount} options={accountNames} onChange={setToAccount} allowClear />}
      <Select label="Payment method" value={payment} options={s.payments} onChange={setPayment} allowClear />
      <Field label="Notes" value={notes} onChangeText={setNotes} multiline />

      {type !== 'Transfer' && (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <T bold>Split with others</T>
              <Sub>You paid the full amount; part of it is theirs</Sub>
            </View>
            <Switch value={split} onValueChange={setSplit} />
          </View>
          {split && (
            <View style={{ marginTop: 12 }}>
              <Field label="Others' share (what they owe you)" value={share} onChangeText={setShare} keyboardType="decimal-pad" />
              <Field label="Split with (names)" value={splitWith} onChangeText={setSplitWith} />
              <Field label="Repaid so far" value={repaid} onChangeText={setRepaid} keyboardType="decimal-pad" />
              {num(share) > 0 && num(amount) > 0 && <Sub>Your own cost: {(num(amount) - num(share)).toFixed(2)}</Sub>}
            </View>
          )}
        </Card>
      )}
      {type === 'Transfer' && sub === 'Lent to Someone' && (
        <Card>
          <Field label="Lent to (name)" value={splitWith} onChangeText={setSplitWith} />
          <Field label="Paid back so far" value={repaid} onChangeText={setRepaid} keyboardType="decimal-pad" />
          <Sub>Counts as money owed to you until it is paid back.</Sub>
        </Card>
      )}

      <Btn title={editing ? 'Save changes' : 'Save'} onPress={() => save(false)} disabled={saving} />
      {!editing && <Btn title="Save and add another" kind="ghost" onPress={() => save(true)} disabled={saving} style={{ marginTop: 10 }} />}
      <Btn title="Save as recurring entry" kind="ghost" onPress={() => setAskRecurring(true)} style={{ marginTop: 10 }} />
      {editing && (
        <View style={{ marginTop: 10 }}>
          <Btn title="Duplicate" kind="ghost" onPress={() => { const { id: _i, ...rest } = editing; nav.pop(); nav.push({ name: 'add', preset: { ...rest, date: todayYmd() } }); }} />
          <Btn title="Delete" kind="danger" style={{ marginTop: 10 }} onPress={() => confirm('Delete entry?', (editing.description || editing.main) + ' - ' + editing.amount, async () => { await s.removeTx(editing.id); nav.pop(); })} />
        </View>
      )}
      <PromptModal visible={askRecurring} title="Name this recurring entry" initial={desc} onSubmit={saveTemplate} onCancel={() => setAskRecurring(false)} />
    </Screen>
  );
}

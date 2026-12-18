import React, { useMemo, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { BORROWED, checkTx, PAID_BACK } from '../calc';
import { useDeleteEntry } from '../undo';
import { parseWishes } from '../goals';
import { QuickChips } from '../components/quickchips';
import { TagPicker } from '../components/tagpicker';
import { allTags, stripTags, tagsOf, withTags } from '../tags';
import { catStyle, kindStyle, label } from '../catstyle';
import { fmtAmt, num, todayYmd, ymd } from '../format';
import { useNav } from '../nav';
import { PromptModal } from '../prompt';
import { useStore } from '../store';
import { TX_TYPES, type NewTx, type TxType } from '../types';
import { Badge, Btn, Card, CatBadge, Chip, confirm, DateField, Field, Icon, IconBtn, Overline, Select, Seg, Sub, T, TYPE_COLOR, useTheme, NO_OUTLINE, TextInput, notice, Toggle, AmountInput, toast, useShake, Pop, PressableScale, FadeIn, animateLayout, SavedPulse } from '../ui';


export default function AddScreen({ id, preset, wishId, startType }: { id?: number; preset?: Partial<NewTx>; wishId?: string; startType?: TxType }) {
  const s = useStore();
  const deleteEntry = useDeleteEntry();
  const nav = useNav();
  const { c, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const [allCats, setAllCats] = useState(false);
  const amtShake = useShake();
  const catShake = useShake();
  const editing = id != null ? s.tx.find((t) => t.id === id) : undefined;
  const init: Partial<NewTx> = editing ?? preset ?? {};
  const initType = (init.main && s.tm.get(init.main)) || startType || 'Expense';

  const [type, setType] = useState<TxType>(initType);
  const [date, setDate] = useState(init.date ?? todayYmd());
  const [main, setMain] = useState(init.main ?? '');
  const [sub, setSub] = useState(init.sub ?? '');
  const [desc, setDesc] = useState(init.description ?? '');
  const [amount, setAmount] = useState(init.amount != null ? String(init.amount) : '');
  const [payment, setPayment] = useState(init.payment ?? '');
  const [notes, setNotes] = useState(stripTags(init.notes ?? ''));
  const [tags, setTags] = useState<string[]>(() => tagsOf(init.notes ?? ''));
  const tagList = useMemo(() => allTags(s.tx), [s.tx]);
  const [split, setSplit] = useState(!!init.share);
  const [share, setShare] = useState(init.share ? String(init.share) : '');
  const [splitWith, setSplitWith] = useState(init.splitWith ?? '');
  const [repaid, setRepaid] = useState(init.repaid ? String(init.repaid) : '');
  const [account, setAccount] = useState(init.account ?? '');
  const [toAccount, setToAccount] = useState(init.toAccount ?? '');
  const [askRecurring, setAskRecurring] = useState(false);
  const [focusDesc, setFocusDesc] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pulse, setPulse] = useState(0); // counts saves: each one shows the check mark
  const [closing, setClosing] = useState(false);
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
    if (!main) { catShake.shake(); toast('Pick a category first', 'alert-circle'); return null; }
    if (!(a > 0)) { amtShake.shake(); toast('Enter an amount above zero', 'alert-circle'); return null; }
    const sh = type === 'Transfer' || !split ? 0 : num(share);
    if (sh > a) { notice('Check the split', "Others' share cannot be more than the amount."); return null; }
    return {
      date, main, sub, description: desc.trim(), amount: a, payment, notes: withTags(notes.trim(), tags), share: sh,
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
    if (w) { notice('Check the accounts', w); return; }
    savingRef.current = true;
    setSaving(true);
    try {
      if (editing) await s.editTx({ ...t, id: editing.id }); else await s.addTx(t);
      // an entry made from the wish list: the wish is bought, so it leaves the list
      if (wishId) await s.setMeta('wishes', JSON.stringify(parseWishes(s.meta).filter((w) => w.id !== wishId)));
    } catch (e) {
      notice('Not saved', e instanceof Error ? e.message : String(e));
      return;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
    toast(editing ? 'Changes saved' : 'Saved · ₹' + fmtAmt(t.amount) + ' ' + label(t.main));
    if (another && !editing) {
      setAmount(''); setDesc(''); setNotes(''); setShare(''); setRepaid(''); setSplit(false);
      setPulse((n) => n + 1);
    } else { setClosing(true); setPulse((n) => n + 1); }
  };
  const saveTemplate = async (name: string) => {
    setAskRecurring(false);
    const t = build();
    if (!t || !name.trim() || savingRef.current) return;
    savingRef.current = true;
    try {
      await s.saveRecurring({ name: name.trim(), main: t.main, sub: t.sub, description: t.description, amount: t.amount, payment: t.payment, account: t.account, toAccount: t.toAccount, day: Number(t.date.slice(8, 10)) });
    } catch (e) {
      notice('Not saved', e instanceof Error ? e.message : String(e));
      return;
    } finally {
      savingRef.current = false;
    }
    notice('Saved', 'Find it under More → Recurring entries.');
  };
  const tColor = TYPE_COLOR(c, type);
  const typeColors = Object.fromEntries(TX_TYPES.map((t) => [t, TYPE_COLOR(c, t)])) as Record<TxType, string>;
  const yesterday = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return ymd(d); })();
  const shownCats = allCats || mainsOfType.length <= 8 ? mainsOfType : (() => {
    // keep the picked category visible even when the grid is collapsed
    const first = mainsOfType.slice(0, 7);
    return main && !first.includes(main) ? [...first.slice(0, 6), main] : first;
  })();
  const accountIcon = (v: string) => { const a = s.accounts.find((x) => x.name === v); const k = kindStyle(a?.kind ?? ''); return <Badge icon={k.icon} color={k.grad[0]} size={28} />; };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      {/* ---------- top bar */}
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: insets.top + 10, paddingBottom: 6 }}>
        <IconBtn icon="close" onPress={nav.pop} label="Close" />
        <T weight="800" size={17} style={{ flex: 1, textAlign: 'center' }}>{editing ? 'Edit entry' : 'New ' + type.toLowerCase()}</T>
        {editing ? <IconBtn icon="delete-outline" color={c.red} onPress={() => confirm('Delete entry?', (editing.description || label(editing.main)) + ' · ₹' + editing.amount, async () => { nav.pop(); await deleteEntry(editing); })} label="Delete" /> : <View style={{ width: 40 }} />}
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 30 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={{ marginTop: 8 }}><Seg options={TX_TYPES} value={type} onChange={pickType} colors={typeColors} /></View>

        {!editing && !preset && (
          <QuickChips where="add" style={{ marginTop: 6 }} onPick={(r) => {
            const ty = s.tm.get(r.main);
            if (ty) setType(ty);
            setMain(r.main); setSub(r.sub); setDesc(r.description); setAmount(String(r.amount));
            setPayment(r.payment); setAccount(r.account); setToAccount(r.toAccount);
          }} />
        )}

        {/* ---------- amount */}
        <View style={{ alignItems: 'center', paddingVertical: 22 }}>
          <Animated.View style={amtShake.style}><AmountInput value={amount} onChangeText={setAmount} color={tColor} autoFocus={!editing && !preset} /></Animated.View>
          {split && num(share) > 0 && num(amount) > 0 && <Sub style={{ marginTop: 4 }}>Your share ₹{fmtAmt(num(amount) - num(share))}</Sub>}
        </View>

        {/* ---------- category grid */}
        <Animated.View style={catShake.style}>
        <Card pad={14}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
            <Overline style={{ flex: 1 }}>Category</Overline>
            {mainsOfType.length > 8 && <Pressable onPress={() => { animateLayout(); setAllCats(!allCats); }} hitSlop={8}><T size={13} weight="700" color={c.primary}>{allCats ? 'Show less' : 'All ' + mainsOfType.length}</T></Pressable>}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
            {shownCats.map((m) => {
              const on = m === main;
              const st = catStyle(m, type);
              return (
                <PressableScale key={m} scaleTo={0.92} onPress={() => { setMain(m); setSub(''); }} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ width: '25%', padding: 4 }}>
                  <View style={{ alignItems: 'center', paddingVertical: 10, borderRadius: 16, backgroundColor: on ? st.color + '1F' : 'transparent', borderWidth: 1.5, borderColor: on ? st.color : 'transparent' }}>
                    <Pop on={on}><Badge icon={st.icon} color={st.color} size={40} /></Pop>
                    <T size={11.5} weight={on ? '800' : '600'} numberOfLines={1} style={{ marginTop: 6, maxWidth: '92%' }} color={on ? c.text : c.sub}>{label(m)}</T>
                  </View>
                </PressableScale>
              );
            })}
            {!allCats && mainsOfType.length > 8 && (
              <Pressable onPress={() => { animateLayout(); setAllCats(true); }} style={{ width: '25%', padding: 4 }}>
                <View style={{ alignItems: 'center', paddingVertical: 10 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.input, alignItems: 'center', justifyContent: 'center' }}><Icon name="dots-horizontal" size={22} color={c.sub} /></View>
                  <T size={11.5} weight="600" color={c.sub} style={{ marginTop: 6 }}>More</T>
                </View>
              </Pressable>
            )}
          </View>
          {main !== '' && subs.length > 0 && (
            <FadeIn key={main} y={8} duration={260} style={{ marginTop: 10, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }}>
              <Overline style={{ marginBottom: 8 }}>{label(main)} · sub category</Overline>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                {subs.map((x) => <Chip key={x} label={x} active={x === sub} color={catStyle(main, type).color} onPress={() => setSub(x === sub ? '' : x)} />)}
              </ScrollView>
            </FadeIn>
          )}
        </Card>
        </Animated.View>

        {/* ---------- details */}
        <Card pad={14}>
          <Field label="Description" icon="text" value={desc} onChangeText={(v) => { setDesc(v); setFocusDesc(true); }} placeholder={type === 'Investment' ? 'Same name as on the Investments screen' : 'What was it?'} />
          {suggestions.length > 0 && (
            <View style={{ marginTop: -6, marginBottom: 12, backgroundColor: c.input, borderRadius: 14, padding: 6 }}>
              <Sub style={{ marginLeft: 8, marginVertical: 4 }}>Reuse an earlier entry</Sub>
              {suggestions.map((t) => (
                <Pressable key={t.id} onPress={() => applySuggestion(t)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', padding: 8, borderRadius: 10, backgroundColor: pressed ? c.card : 'transparent' })}>
                  <CatBadge name={t.main} type={s.tm.get(t.main)} size={30} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <T weight="600" numberOfLines={1}>{t.description}</T>
                    <Sub numberOfLines={1}>{label(t.main)}{t.sub ? ' · ' + t.sub : ''}</Sub>
                  </View>
                  <T weight="700" num>₹{fmtAmt(t.amount)}</T>
                </Pressable>
              ))}
            </View>
          )}
          <Overline style={{ marginBottom: 8, marginLeft: 2 }}>Date</Overline>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
            <Chip label="Today" icon="calendar-today" active={date === todayYmd()} onPress={() => setDate(todayYmd())} />
            <Chip label="Yesterday" active={date === yesterday} onPress={() => setDate(yesterday)} />
          </View>
          <DateField label="Or pick a day" value={date} onChange={setDate} />
          <Select label={type === 'Transfer' ? 'From account (none = outside, e.g. lent)' : 'Account (none = ' + (s.defaultAccount || 'default') + ')'} value={account} options={accountNames} onChange={setAccount} allowClear placeholder={type === 'Transfer' ? 'Outside' : s.defaultAccount || 'Default'} iconFor={accountIcon} />
          {type === 'Transfer' && <Select label="To account (none = outside)" value={toAccount} options={accountNames} onChange={setToAccount} allowClear placeholder="Outside" iconFor={accountIcon} />}
          <Overline style={{ marginBottom: 8, marginLeft: 2 }}>Paid with</Overline>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }} keyboardShouldPersistTaps="handled">
            {s.payments.map((p) => <Chip key={p} label={p} active={p === payment} onPress={() => setPayment(p === payment ? '' : p)} />)}
          </ScrollView>
          <Field label="Notes" icon="note-text-outline" value={notes} onChangeText={setNotes} multiline placeholder="Optional" />
          <TagPicker value={tags} onChange={setTags} all={tagList} />
        </Card>

        {type !== 'Transfer' && (
          <Card pad={14}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Badge icon="account-multiple" color={c.primary} size={38} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <T weight="700">Split with others</T>
                <Sub>You paid in full; part of it is theirs</Sub>
              </View>
              <Toggle value={split} onValueChange={setSplit} />
            </View>
            {split && (
              <View style={{ marginTop: 14 }}>
                <Field label="Their share (what they owe you)" value={share} onChangeText={setShare} keyboardType="decimal-pad" icon="cash-minus" />
                <Field label="Split with" value={splitWith} onChangeText={setSplitWith} icon="account-outline" placeholder="Names" />
                <Field label="Paid back so far" value={repaid} onChangeText={setRepaid} keyboardType="decimal-pad" icon="cash-check" />
              </View>
            )}
          </Card>
        )}
        {type === 'Transfer' && sub === 'Lent to Someone' && (
          <Card pad={14}>
            <Field label="Lent to" value={splitWith} onChangeText={setSplitWith} icon="account-outline" placeholder="Name" />
            <Field label="Paid back so far" value={repaid} onChangeText={setRepaid} keyboardType="decimal-pad" icon="cash-check" />
            <Sub>Counts as money owed to you until it is paid back.</Sub>
          </Card>
        )}
        {type === 'Expense' && main === 'Insurance' && /life/i.test(sub) && s.mains.some((m) => m.name === 'Insurance_Plans') && (
          <Card pad={14}>
            <Sub>Does this policy pay money back (endowment, money-back, ULIP)? Record its premium as <T weight="700" size={13}>Investment → Insurance Plans</T> instead, with the policy name as Description. Record each payout as <T weight="700" size={13}>Income → Interest Dividends → Insurance Payout</T> with the same name. The policy then shows under Investments with what you paid and got back. Keep pure term cover here.</Sub>
          </Card>
        )}
        {type === 'Transfer' && (sub === BORROWED || sub === PAID_BACK) && (
          <Card pad={14}>
            <Field label={sub === BORROWED ? 'Borrowed from' : 'Paid back to'} value={splitWith} onChangeText={setSplitWith} icon="account-outline" placeholder="Name" />
            {sub === BORROWED && <Field label="Paid back so far" value={repaid} onChangeText={setRepaid} keyboardType="decimal-pad" icon="cash-check" />}
            <Sub>{sub === BORROWED
              ? 'Leave From empty and put the account the money went into under To. It counts as money you owe until it is paid back, and net worth subtracts it.'
              : 'Put the account you paid from under From and leave To empty. Use the same name as when you borrowed, and it reduces what you owe.'}</Sub>
          </Card>
        )}

        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          <Chip icon="repeat" label="Save as recurring" onPress={() => setAskRecurring(true)} />
          {editing && <Chip icon="content-copy" label="Duplicate for today" onPress={() => { const { id: _i, ...rest } = editing; nav.pop(); nav.push({ name: 'add', preset: { ...rest, date: todayYmd() } }); }} />}
        </View>
      </ScrollView>

      {/* ---------- save bar */}
      <View style={{ flexDirection: 'row', paddingHorizontal: 18, paddingTop: 10, paddingBottom: insets.bottom + 12, backgroundColor: c.bg, borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }}>
        {!editing && <Btn kind="ghost" title="Save + new" onPress={() => save(true)} disabled={saving || closing} style={{ flex: 1, marginRight: 10 }} />}
        <Btn title={editing ? 'Save changes' : 'Save'} icon="check" onPress={() => save(false)} disabled={saving || closing} style={{ flex: 1.5, backgroundColor: tColor }} />
      </View>
      <PromptModal visible={askRecurring} title="Name this recurring entry" initial={desc} onSubmit={saveTemplate} onCancel={() => setAskRecurring(false)} />
      {pulse > 0 && <SavedPulse key={pulse} color={tColor} onDone={closing ? nav.pop : undefined} />}
    </KeyboardAvoidingView>
  );
}

import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { accountBalances, investmentRows, netWorth, totalIOwe, totalOwed } from '../calc';
import { ACCOUNT_KINDS } from '../defaults';
import { fmt, num } from '../format';
import { useNav } from '../nav';
import { useStore } from '../store';
import type { Account } from '../types';
import { Btn, Card, Chip, Field, Gradient, Icon, IconBtn, Line, Money, Overline, Screen, Sub, T, useTheme, notice, FormSheet } from '../ui';
import { kindStyle } from '../catstyle';
import Sortable from 'react-native-sortables';

export default function AccountsScreen() {
  const s = useStore();
  const nav = useNav();
  const { c, dark } = useTheme();
  const rows = useMemo(() => accountBalances(s.tx, s.accounts, s.mains), [s.tx, s.accounts, s.mains]);
  const inv = useMemo(() => investmentRows(s.tx, s.investments, s.mains), [s.tx, s.investments, s.mains]);
  const nw = useMemo(() => netWorth(rows, inv, totalOwed(s.tx, s.tm), totalIOwe(s.tx, s.tm)), [rows, inv, s.tx, s.tm]);
  const [editing, setEditing] = useState<{ idx: number } | null>(null);
  const [name, setName] = useState('');
  const [kind, setKind] = useState('Bank');
  const [opening, setOpening] = useState('');
  const [statement, setStatement] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  

  const startEdit = (idx: number) => {
    const a: Account | undefined = s.accounts[idx];
    setName(a?.name ?? ''); setKind(a?.kind ?? 'Bank'); setOpening(a ? String(a.opening) : ''); setStatement(a?.statement != null ? String(a.statement) : '');
    setEditing({ idx });
  };
  const save = async () => {
    if (!editing) return;
    const nm = name.trim();
    if (!nm) { notice('Name needed', 'Give the account a name.'); return; }
    const list = [...s.accounts];
    if (list.some((a, i) => a.name.toLowerCase() === nm.toLowerCase() && i !== editing.idx)) { notice('Already exists', 'Another account has this name.'); return; }
    const next: Account = { name: nm, kind, opening: num(opening), statement: statement.trim() === '' ? null : num(statement) };
    const old = list[editing.idx];
    if (old) list[editing.idx] = next; else list.push(next);
    setEditing(null);
    await s.setAccounts(list, old && old.name !== nm ? { renamed: { from: old.name, to: nm } } : undefined);
  };
  /** Entries and recurring items that count in this account (blank account = the default, first one). */
  const used = (n: string, isDefault: boolean) => {
    const inDefault = (acc: string, main: string) => isDefault && acc === '' && s.tm.get(main) !== 'Transfer';
    return s.tx.some((t) => t.account === n || t.toAccount === n || inDefault(t.account, t.main))
      || s.recurring.some((r) => r.account === n || r.toAccount === n || inDefault(r.account, r.main));
  };
  const remove = async () => {
    if (!editing) return;
    const a = s.accounts[editing.idx];
    if (used(a.name, editing.idx === 0)) {
      notice('Account in use', editing.idx === 0
        ? 'Entries or recurring items use this account (including those with no account, which count in the default account). Rename it instead, or change those entries first.'
        : 'Entries or recurring items use this account. Rename it instead, or change those entries first.');
      return;
    }
    setEditing(null);
    await s.setAccounts(s.accounts.filter((_, i) => i !== editing.idx));
  };
  const makeDefault = async (i: number) => { const l = [...s.accounts]; const [a] = l.splice(i, 1); await s.setAccounts([a, ...l]); };

  const money = (v: number) => (v < 0 ? '−' : '') + '₹' + fmt(Math.abs(v), 2);
  
  // rows.sort((a, b) => {
  //   if (a.kind === ACCOUNT_KINDS[0]) {
  //       return -1;
  //   }
  //   if (b.kind === ACCOUNT_KINDS[0]) {
  //       return 1;
  //   }
  //   if (a.kind === ACCOUNT_KINDS[1]) {
  //       return -1;
  //   }
  //   if ( b.kind === ACCOUNT_KINDS[1]) {
  //       return 1;
  //   }
  //   return 0;
  // })
  
  return (
    <Screen title="Accounts" onBack={nav.pop} right={<IconBtn icon="plus" onPress={() => startEdit(s.accounts.length)} color={c.onPrimary} bg={c.primary} label="Add account" />}>
      <Gradient colors={c.hero} glow={dark ? c.glow : '#FFFFFF'} style={{ borderRadius: 26, padding: 20, marginBottom: 16 }}>
        <T size={13} weight="600" color={c.heroSub}>Net worth</T>
        <Money animate value={nw.total} size={32} weight="800" color={c.heroText} style={{ letterSpacing: -0.6 }} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 14, marginHorizontal: -4 }}>
          {([['Cash & bank', nw.cashBank], ['Cards', nw.cards], ['Investments', nw.investments], ['Owed to me', nw.owed]] as [string, number][]).concat(nw.iOwe > 0.005 ? [['I owe', -nw.iOwe]] : []).map(([l, v]) => (
            <Pressable key={l as string} disabled={l !== 'Owed to me' && l !== 'I owe'} onPress={() => nav.push(l === 'I owe' ? { name: 'owed', mode: 'iowe' } : { name: 'owed' })} style={{ width: '50%', padding: 4 }}>
              <View style={{ backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 14, padding: 10 }}>
                <T size={11.5} weight="600" color={c.heroSub}>{l === 'Owed to me' || l === 'I owe' ? l + '  ›' : (l as string)}</T>
                <Money value={v as number} size={15} weight="800" color={c.heroText} />
              </View>
            </Pressable>
          ))}
        </View>
      </Gradient>

      <Sortable.Grid
        columns={1}
        data={rows}
        keyExtractor={(r) => r.name}
        rowGap={12}
        customHandle
        dragActivationDelay={0}
        onDragEnd={async ({ data }) => {
          const reordered = data.map((r) => s.accounts.find((a) => a.name === r.name)!);
          await s.setAccounts(reordered);
        }}
        renderItem={({ item: r, index: i }) => {
        const k = kindStyle(r.kind);
        const isOpen = open === r.name;
        return (
          <Card key={r.name} pad={0} style={{ overflow: 'hidden' }}>
            <Gradient colors={k.grad} glow="#FFFFFF" style={{ padding: 16, flexDirection: 'row', alignItems: 'center' }}>
              <Sortable.Handle style={{ paddingRight: 10, paddingVertical: 4 }}>
                <Icon name="drag-vertical" size={20} color="rgba(255,255,255,0.75)" />
              </Sortable.Handle>
              <Pressable style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }} 
                onLongPress={() => startEdit(i)} onPress={() => setOpen(isOpen ? null : r.name)}>
                <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' }}><Icon name={k.icon} size={22} color="#FFFFFF" /></View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <T weight="800" size={15.5} color="#FFFFFF" numberOfLines={1}>{r.name}</T>
                  <T size={12} weight="600" color="rgba(255,255,255,0.82)">{r.kind}{i === 0 ? ' · Default' : ''}</T>
                </View>
                <Money value={r.balance} size={18} weight="800" color="#FFFFFF" dec={2} />
              </Pressable>
            </Gradient>
            {(r.difference != null || isOpen) && (
              <View style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
                {r.difference != null && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: isOpen ? 6 : 0 }}>
                    <Icon name={Math.abs(r.difference) < 0.005 ? 'check-circle' : 'alert-circle'} size={16} color={Math.abs(r.difference) < 0.005 ? c.green : c.red} />
                    <Sub style={{ marginLeft: 6, fontWeight: '600', color: Math.abs(r.difference) < 0.005 ? c.green : c.red }}>{Math.abs(r.difference) < 0.005 ? 'Matches your statement' : 'Statement differs by ' + money(r.difference)}</Sub>
                  </View>
                )}
                {isOpen && (
                  <View>
                    <Line label="Opening balance" value={money(r.opening)} />
                    <Line label="Income in" value={money(r.income)} color={c.green} />
                    <Line label="Expenses paid (net of repaid)" value={money(r.expense)} />
                    <Line label="Investments made" value={money(r.invest)} />
                    <Line label="Transfers out" value={money(r.transOut)} />
                    <Line label="Transfers in" value={money(r.transIn)} />
                    <View style={{ flexDirection: 'row', marginTop: 10, marginBottom: 4 }}>
                      <Btn small kind="ghost" icon="pencil" title="Edit" onPress={() => startEdit(i)} style={{ marginRight: 8 }} />
                      {i !== 0 && <Btn small kind="ghost" icon="star-outline" title="Make default" onPress={() => makeDefault(i)} />}
                    </View>
                  </View>
                )}
              </View>
            )}
          </Card>
        );
        }}
      />

      {/* {rows.map((r, i) => {
        const k = kindStyle(r.kind);
        const isOpen = open === r.name;
        return (
          <Card key={r.name} pad={0} style={{ overflow: 'hidden' }}>
            <Pressable onLongPress={() => startEdit(i)} onPress={() => setOpen(isOpen ? null : r.name)}>
              <Gradient colors={k.grad} glow="#FFFFFF" style={{ padding: 16, flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' }}><Icon name={k.icon} size={22} color="#FFFFFF" /></View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <T weight="800" size={15.5} color="#FFFFFF" numberOfLines={1}>{r.name}</T>
                  <T size={12} weight="600" color="rgba(255,255,255,0.82)">{r.kind}{i === 0 ? ' · Default' : ''}</T>
                </View>
                <Money value={r.balance} size={18} weight="800" color="#FFFFFF" dec={2} />
              </Gradient>
            </Pressable>
            {(r.difference != null || isOpen) && (
              <View style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
                {r.difference != null && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: isOpen ? 6 : 0 }}>
                    <Icon name={Math.abs(r.difference) < 0.005 ? 'check-circle' : 'alert-circle'} size={16} color={Math.abs(r.difference) < 0.005 ? c.green : c.red} />
                    <Sub style={{ marginLeft: 6, fontWeight: '600', color: Math.abs(r.difference) < 0.005 ? c.green : c.red }}>{Math.abs(r.difference) < 0.005 ? 'Matches your statement' : 'Statement differs by ' + money(r.difference)}</Sub>
                  </View>
                )}
                {isOpen && (
                  <View>
                    <Line label="Opening balance" value={money(r.opening)} />
                    <Line label="Income in" value={money(r.income)} color={c.green} />
                    <Line label="Expenses paid (net of repaid)" value={money(r.expense)} />
                    <Line label="Investments made" value={money(r.invest)} />
                    <Line label="Transfers out" value={money(r.transOut)} />
                    <Line label="Transfers in" value={money(r.transIn)} />
                    <View style={{ flexDirection: 'row', marginTop: 10, marginBottom: 4 }}>
                      <Btn small kind="ghost" icon="pencil" title="Edit" onPress={() => startEdit(i)} style={{ marginRight: 8 }} />
                      {i !== 0 && <Btn small kind="ghost" icon="star-outline" title="Make default" onPress={() => makeDefault(i)} />}
                    </View>
                  </View>
                )}
              </View>
            )}
          </Card>
        );
      })} */}
      <Sub>Entries with no account count in the default account. Opening balances are as of your tracking start date ({s.startDate}); change it in Settings. Tap an account for details; add your bank statement balance in Edit to check it.</Sub>

      <FormSheet visible={editing != null} title={editing && s.accounts[editing.idx] ? 'Edit account' : 'New account'} onClose={() => setEditing(null)}>
        <View>
          <Field label="Account name" value={name} onChangeText={setName} placeholder="e.g. HDFC Savings" icon="form-textbox" />
          <Overline style={{ marginBottom: 8, marginLeft: 2 }}>Kind</Overline>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
            {ACCOUNT_KINDS.map((x) => <Chip key={x} label={x} icon={kindStyle(x).icon} active={kind === x} color={kindStyle(x).grad[0]} onPress={() => setKind(x)} />)}
          </View>
          <Field label={'Opening balance (as of ' + s.startDate + ')'} value={opening} onChangeText={setOpening} keyboardType="decimal-pad" signed placeholder="0 · credit card you owe on: tap ±" icon="cash" />
          <Field label="Statement balance (optional, to check)" value={statement} onChangeText={setStatement} keyboardType="decimal-pad" signed icon="file-document-check-outline" />
          <Btn title="Save" icon="check" onPress={save} />
          {editing && s.accounts[editing.idx] && <Btn title="Delete account" icon="delete-outline" kind="danger" style={{ marginTop: 10 }} onPress={remove} />}
        </View>
      </FormSheet>
    </Screen>
  );
}

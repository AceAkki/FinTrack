import React, { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, View } from 'react-native';
import { accountBalances, investmentRows, netWorth, totalOwed } from '../calc';
import { ACCOUNT_KINDS } from '../defaults';
import { fmt, num } from '../format';
import { useNav } from '../nav';
import { useStore } from '../store';
import type { Account } from '../types';
import { Btn, Card, Field, Line, Screen, Select, Sub, T, useTheme } from '../ui';

export default function AccountsScreen() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const rows = useMemo(() => accountBalances(s.tx, s.accounts, s.mains), [s.tx, s.accounts, s.mains]);
  const inv = useMemo(() => investmentRows(s.tx, s.investments, s.mains), [s.tx, s.investments, s.mains]);
  const nw = useMemo(() => netWorth(rows, inv, totalOwed(s.tx, s.tm)), [rows, inv, s.tx, s.tm]);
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
    if (!nm) { Alert.alert('Name needed', 'Give the account a name.'); return; }
    const list = [...s.accounts];
    if (list.some((a, i) => a.name.toLowerCase() === nm.toLowerCase() && i !== editing.idx)) { Alert.alert('Already exists', 'Another account has this name.'); return; }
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
      Alert.alert('Account in use', editing.idx === 0
        ? 'Entries or recurring items use this account (including those with no account, which count in the default account). Rename it instead, or change those entries first.'
        : 'Entries or recurring items use this account. Rename it instead, or change those entries first.');
      return;
    }
    setEditing(null);
    await s.setAccounts(s.accounts.filter((_, i) => i !== editing.idx));
  };
  const makeDefault = async (i: number) => { const l = [...s.accounts]; const [a] = l.splice(i, 1); await s.setAccounts([a, ...l]); };

  return (
    <Screen title="Accounts" onBack={nav.pop} right={<Btn small kind="ghost" title="+ Account" onPress={() => startEdit(s.accounts.length)} style={{ backgroundColor: c.card }} />}>
      <Card>
        <T bold size={15} style={{ marginBottom: 6 }}>Net worth</T>
        <Line label="Cash, bank, wallets" value={fmt(nw.cashBank)} />
        <Line label="Credit cards (negative = you owe)" value={fmt(nw.cards)} color={nw.cards < 0 ? c.red : undefined} />
        <Line label="Investments" value={fmt(nw.investments)} />
        <Line label="Others owe me" value={fmt(nw.owed)} color={c.amber} />
        <Line label="Total" value={fmt(nw.total)} bold />
      </Card>
      {rows.map((r, i) => (
        <Pressable key={r.name} onPress={() => setOpen(open === r.name ? null : r.name)} onLongPress={() => startEdit(i)}>
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <View>
                <T bold>{r.name}{i === 0 ? '  (default)' : ''}</T>
                <Sub>{r.kind}</Sub>
              </View>
              <T bold size={16} color={r.balance < 0 ? c.red : c.text}>{fmt(r.balance, 2)}</T>
            </View>
            {r.difference != null && <Sub style={{ marginTop: 4, color: Math.abs(r.difference) < 0.005 ? c.green : c.red }}>{Math.abs(r.difference) < 0.005 ? 'Matches your statement' : 'Statement differs by ' + fmt(r.difference, 2)}</Sub>}
            {open === r.name && (
              <View style={{ marginTop: 8 }}>
                <Line label="Opening balance" value={fmt(r.opening, 2)} />
                <Line label="Income in" value={fmt(r.income, 2)} />
                <Line label="Expenses paid (net of repaid)" value={fmt(r.expense, 2)} />
                <Line label="Investments made" value={fmt(r.invest, 2)} />
                <Line label="Transfers out" value={fmt(r.transOut, 2)} />
                <Line label="Transfers in" value={fmt(r.transIn, 2)} />
                <View style={{ flexDirection: 'row', marginTop: 8 }}>
                  <Btn small kind="ghost" title="Edit" onPress={() => startEdit(i)} style={{ marginRight: 8 }} />
                  {i !== 0 && <Btn small kind="ghost" title="Make default" onPress={() => makeDefault(i)} />}
                </View>
              </View>
            )}
          </Card>
        </Pressable>
      ))}
      <Sub>Entries with no account count in the default (first) account. Enter each account's opening balance as of your tracking start date ({s.startDate}) - change that date in Settings. Tap an account for details; add your bank statement balance in Edit to check it.</Sub>

      <Modal visible={editing != null} animationType="slide" onRequestClose={() => setEditing(null)}>
        <Screen title={editing && s.accounts[editing.idx] ? 'Edit account' : 'New account'} onBack={() => setEditing(null)}>
          <Field label="Account name" value={name} onChangeText={setName} placeholder="e.g. HDFC Savings" />
          <Select label="Kind" value={kind} options={ACCOUNT_KINDS} onChange={setKind} />
          <Field label={'Opening balance (as of ' + s.startDate + ')'} value={opening} onChangeText={setOpening} keyboardType="decimal-pad" signed placeholder="0 (credit card you owe on: tap ± for negative)" />
          <Field label="Statement balance (optional - to check)" value={statement} onChangeText={setStatement} keyboardType="decimal-pad" signed />
          <Btn title="Save" onPress={save} />
          {editing && s.accounts[editing.idx] && <Btn title="Delete account" kind="danger" style={{ marginTop: 10 }} onPress={remove} />}
        </Screen>
      </Modal>
    </Screen>
  );
}

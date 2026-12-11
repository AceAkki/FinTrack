import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import { checkTx, myAmount, yearsIn } from '../calc';
import { fmtAmt, MONTHS, prettyDate } from '../format';
import { useNav } from '../nav';
import { useStore } from '../store';
import type { Tx, TxType } from '../types';
import { Btn, Chip, confirm, MonthBar, Screen, Select, Sub, T, useTheme } from '../ui';

type Period = 'month' | 'year' | 'all';
export default function TransactionsScreen() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const now = new Date();
  const [period, setPeriod] = useState<Period>('month');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [type, setType] = useState<TxType | 'All'>('All');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [acct, setAcct] = useState('');
  const [onlyIssues, setOnlyIssues] = useState(false);
  const years = useMemo(() => yearsIn(s.tx), [s.tx]);

  const list = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const prefix = period === 'all' ? '' : period === 'year' ? String(year) : year + '-' + String(month + 1).padStart(2, '0');
    const out: Tx[] = [];
    for (let i = s.tx.length - 1; i >= 0; i--) {
      const t = s.tx[i];
      if (prefix && !t.date.startsWith(prefix)) continue;
      if (type !== 'All' && s.tm.get(t.main) !== type) continue;
      if (cat && t.main !== cat) continue;
      const from = t.account || (s.tm.get(t.main) === 'Transfer' ? '' : s.defaultAccount);
      if (acct && from !== acct && t.toAccount !== acct) continue;
      if (ql && !(t.description + ' ' + t.main + ' ' + t.sub + ' ' + t.notes + ' ' + t.splitWith).toLowerCase().includes(ql)) continue;
      if (onlyIssues && !checkTx(t, s.mains, s.accounts)) continue;
      out.push(t);
    }
    out.sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1));
    return out;
  }, [s.tx, s.tm, s.mains, s.accounts, s.defaultAccount, period, year, month, type, cat, acct, q, onlyIssues]);

  const total = useMemo(() => {
    let e = 0, i = 0;
    for (const t of list) { const ty = s.tm.get(t.main); if (ty === 'Expense') e += myAmount(t); else if (ty === 'Income') i += t.amount; }
    return { e, i };
  }, [list, s.tm]);
  const colorOf = (ty: TxType | undefined) => (ty === 'Income' ? c.green : ty === 'Investment' ? c.purple : ty === 'Transfer' ? c.amber : c.red);

  return (
    <Screen scroll={false} title="Transactions" right={<Btn small kind="ghost" title="+ Add" onPress={() => nav.push({ name: 'add' })} style={{ backgroundColor: c.card }} />}>
      <View style={{ padding: 12, paddingBottom: 0 }}>
        <View style={{ flexDirection: 'row', marginBottom: 6 }}>
          {(['month', 'year', 'all'] as Period[]).map((p) => <Chip key={p} label={p === 'month' ? 'Month' : p === 'year' ? 'Year' : 'All time'} active={period === p} onPress={() => setPeriod(p)} />)}
          <Chip label={onlyIssues ? 'Issues only ✓' : 'Issues'} active={onlyIssues} color={c.red} onPress={() => setOnlyIssues(!onlyIssues)} />
        </View>
        {period !== 'all' && <MonthBar year={year} month={period === 'month' ? month : undefined} onYear={setYear} onMonth={period === 'month' ? setMonth : undefined} years={years} />}
        <TextInput value={q} onChangeText={setQ} placeholder="Search description, category, notes, person" placeholderTextColor={c.sub} style={{ backgroundColor: c.card, color: c.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: c.border, marginBottom: 8 }} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {(['All', 'Expense', 'Income', 'Investment', 'Transfer'] as const).map((t) => <Chip key={t} label={t} active={type === t} onPress={() => setType(t)} />)}
        </View>
        <View style={{ flexDirection: 'row' }}>
          <View style={{ flex: 1, marginRight: 8 }}><Select label="Category" value={cat} options={s.mains.map((m) => m.name)} onChange={setCat} allowClear placeholder="All" /></View>
          <View style={{ flex: 1 }}><Select label="Account" value={acct} options={s.accounts.map((a) => a.name)} onChange={setAcct} allowClear placeholder="All" /></View>
        </View>
        <Sub style={{ marginBottom: 6 }}>{list.length} entries · spent {fmtAmt(total.e)} · income {fmtAmt(total.i)}{period === 'month' ? ' · ' + MONTHS[month] : ''}</Sub>
      </View>
      <FlatList
        data={list}
        keyExtractor={(t) => String(t.id)}
        contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 90 }}
        initialNumToRender={20}
        ListEmptyComponent={<Sub style={{ textAlign: 'center', marginTop: 30 }}>No entries here. Tap + Add.</Sub>}
        renderItem={({ item: t }) => {
          const ty = s.tm.get(t.main);
          const issue = checkTx(t, s.mains, s.accounts);
          return (
            <Pressable
              onPress={() => nav.push({ name: 'add', id: t.id })}
              onLongPress={() => confirm('Delete entry?', (t.description || t.main) + ' - ' + fmtAmt(t.amount), () => s.removeTx(t.id))}
              style={{ backgroundColor: c.card, borderRadius: 12, padding: 12, marginBottom: 8, flexDirection: 'row', borderWidth: 0.5, borderColor: c.border }}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <T bold numberOfLines={1}>{t.description || t.sub || t.main}</T>
                <Sub>{prettyDate(t.date)} · {t.main}{t.sub ? ' › ' + t.sub : ''}</Sub>
                {(t.account || t.toAccount || t.share > 0 || issue !== '') && (
                  <Sub>
                    {t.account ? t.account : ''}{t.toAccount ? ' → ' + t.toAccount : ''}{t.share > 0 ? '  · split ' + fmtAmt(t.share) + (t.splitWith ? ' with ' + t.splitWith : '') : ''}
                    {issue ? '  ⚠ ' + issue : ''}
                  </Sub>
                )}
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <T bold color={colorOf(ty)}>{ty === 'Income' ? '+' : ''}{fmtAmt(t.amount)}</T>
                {t.share > 0 && <Sub>mine {fmtAmt(myAmount(t))}</Sub>}
              </View>
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}

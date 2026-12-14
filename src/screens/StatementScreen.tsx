import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { pickBase64 } from '../files';
import { fmtAmt, prettyDate } from '../format';
import { useNav } from '../nav';
import { useStore } from '../store';
import { matchStatement, parseStatement, type BankLine } from '../statement';
import type { NewTx } from '../types';
import { success } from '../haptics';
import { Badge, Btn, Card, Chip, confirm, FadeIn, Money, notice, Row, Screen, Sub, T, useTheme } from '../ui';

/** Short readable name from a bank "Particulars" text, e.g. UPIOUT/123/abc@ybl/Veg Kolha/4121 -> Veg Kolha. */
function nameOf(l: BankLine): string {
  const p = l.desc.split('/');
  if (p.length >= 4 && /^UPI/i.test(p[0])) return p[3].trim() || l.desc;
  return l.desc;
}
const SHOW = 120;

export default function StatementScreen() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const [lines, setLines] = useState<BankLine[] | null>(null);
  const [account, setAccount] = useState('');
  const [setAcct, setSetAcct] = useState(false);
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(SHOW);
  const ignored = useMemo(() => {
    try { const j = JSON.parse(s.meta.stmtIgnored || '[]'); return new Set<string>(Array.isArray(j) ? j : []); } catch { return new Set<string>(); }
  }, [s.meta.stmtIgnored]);

  const res = useMemo(() => (lines ? matchStatement(lines, s.tx, s.tm, account) : null), [lines, s.tx, s.tm, account]);
  const todo = res ? res.unmatched.filter((l) => !ignored.has(l.key)) : [];
  const fills = res ? res.fills.filter((f) => f.payment) : [];

  const pick = async () => {
    setBusy(true);
    try {
      const b64 = await pickBase64();
      if (!b64) return;
      const ls = parseStatement(b64);
      if (!ls.length) { notice('Nothing found', 'No rows with a date and a Withdrawal or Deposit amount were found in the first sheet.'); return; }
      setLines(ls); setMore(SHOW);
    } catch (e) { notice('Could not read the file', e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };

  const apply = () => {
    if (!res) return;
    confirm('Fill payment methods?', fills.length + ' entries get a payment method' + (setAcct && account ? ' and the account ' + account : '') + '. Entries that already have one are not touched.', async () => {
      setBusy(true);
      try {
        await s.patchTx(fills.map((f) => ({ id: f.txId, payment: f.payment, account: setAcct && account ? account : undefined })));
        success();
        notice('Done', fills.length + ' entries updated.');
      } catch (e) { notice('Something went wrong', e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
    }, 'Apply');
  };

  const ignore = (l: BankLine) => s.setMeta('stmtIgnored', JSON.stringify([...ignored, l.key]));
  const unignoreAll = () => s.setMeta('stmtIgnored', '[]');

  const add = (l: BankLine) => {
    const inc = l.credit > 0;
    const subOf = (sub: string) => s.mains.find((m) => m.subs.includes(sub));
    let main = '', sub = '', type: 'Income' | 'Expense' | 'Transfer' = inc ? 'Income' : 'Expense';
    if (l.kind === 'SBINT' || (inc && /int(erest)?\b|int\.pd|sbint/i.test(l.desc))) { const m = subOf('Bank Interest'); if (m) { main = m.name; sub = 'Bank Interest'; } }
    else if (l.kind === 'ATM') { const m = subOf('Cash Withdrawal / Deposit'); if (m) { main = m.name; sub = 'Cash Withdrawal / Deposit'; type = 'Transfer'; } }
    const preset: Partial<NewTx> = {
      date: l.date, main, sub, description: type === 'Transfer' ? 'ATM cash withdrawal' : l.kind === 'SBINT' ? 'Bank interest' : nameOf(l),
      amount: inc ? l.credit : l.debit, payment: inc || l.kind === 'ATM' ? '' : (l.kind === 'UPI' ? 'UPI / Wallet' : l.kind === 'TFR' || l.kind === 'NEFT' ? 'Net Banking' : ''),
      notes: '', share: 0, splitWith: '', repaid: 0, account, toAccount: '',
    };
    nav.push({ name: 'add', preset });
  };

  return (
    <Screen title="Bank statement" onBack={nav.pop}>
      {busy && <ActivityIndicator color={c.primary} style={{ marginBottom: 10 }} />}
      <Card>
        <T bold size={15}>Match a statement to your entries</T>
        <Sub style={{ marginTop: 4, marginBottom: 12 }}>Pick the bank's .xlsx. A statement line is matched to an entry only when the date and amount are the same. Nothing is changed until you tap Apply.</Sub>
        {s.accounts.length > 0 && (
          <View style={{ marginBottom: 12 }}>
            <Sub style={{ marginBottom: 6 }}>Which account is this statement for?</Sub>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Chip label="Not sure" active={account === ''} onPress={() => setAccount('')} />
              {s.accounts.map((a) => <Chip key={a.name} label={a.name} active={account === a.name} onPress={() => setAccount(a.name)} />)}
            </View>
          </View>
        )}
        <Btn title={lines ? 'Choose another file' : 'Choose statement file'} icon="file-search-outline" onPress={pick} disabled={busy} />
      </Card>

      {res && lines && (
        <FadeIn>
          <Card style={{ marginTop: 12 }}>
            <T bold size={15}>{lines.length} bank lines read</T>
            <Sub style={{ marginTop: 2 }}>{prettyDate(lines[0].date)} to {prettyDate(lines[lines.length - 1].date)}</Sub>
            <View style={{ marginTop: 12, gap: 6 }}>
              <T size={14}>{fills.length} entries can get a payment method</T>
              <T size={14}>{res.already} entries already had one and match</T>
              <T size={14}>{res.paybacks.length} deposits equal a share someone paid back</T>
              <T size={14}>{res.unmatched.length} bank lines match no entry ({todo.length} still to look at)</T>
            </View>
            {account !== '' && (
              <Row title="Also set the account" sub={'Put ' + account + ' on the entries filled'} right={<ToggleBtn on={setAcct} set={setSetAcct} />} last style={{ marginTop: 8 }} />
            )}
            <Btn title={'Apply to ' + fills.length + ' entries'} icon="check" onPress={apply} disabled={busy || !fills.length} style={{ marginTop: 12 }} />
          </Card>

          <T bold size={15} style={{ marginTop: 18, marginBottom: 8, marginLeft: 4 }}>Bank lines with no entry</T>
          {todo.length === 0 ? <Sub style={{ marginLeft: 4 }}>Nothing left to map.</Sub> : (
            <Card pad={0}>
              {todo.slice(0, more).map((l, i) => (
                <Row key={l.key} last={i === Math.min(todo.length, more) - 1}
                  left={<Badge icon={l.credit > 0 ? 'arrow-down-left' : 'arrow-up-right'} color={l.credit > 0 ? c.green : c.red} size={36} />}
                  title={nameOf(l)} sub={prettyDate(l.date) + ' · ' + (l.kind || 'Bank')}
                  right={<View style={{ alignItems: 'flex-end' }}><Money value={l.credit > 0 ? l.credit : l.debit} signed={l.credit > 0 ? 'in' : 'out'} dec={2} /><Pressable hitSlop={10} onPress={() => ignore(l)} style={{ marginTop: 4 }}><T size={12} color={c.primary}>Ignore</T></Pressable></View>}
                  onPress={() => add(l)} />
              ))}
            </Card>
          )}
          {todo.length > more && <Btn title={'Show more (' + (todo.length - more) + ' left)'} kind="ghost" onPress={() => setMore(more + SHOW)} style={{ marginTop: 10 }} />}
          {ignored.size > 0 && <Btn title={'Bring back ' + ignored.size + ' ignored lines'} kind="ghost" onPress={unignoreAll} style={{ marginTop: 10 }} />}
        </FadeIn>
      )}
    </Screen>
  );
}

import { Toggle } from '../components/toggle';
function ToggleBtn({ on, set }: { on: boolean; set: (v: boolean) => void }) {
  return <Toggle value={on} onValueChange={set} />;
}

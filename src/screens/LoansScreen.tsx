import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { ProgressRing } from '../components/ring';
import { animateLayout, Badge, Btn, Card, Chip, confirm, DateField, Field, FormSheet, Gradient, Line, Money, notice, Overline, Screen, Sub, T, Toggle, toast, useTheme } from '../ui';
import { fmt, num, prettyDate, todayYmd } from '../format';
import { emiCategory, emiFor, LOAN_KINDS, loanStatus, parseLoans, totalLoans, type Loan, type LoanKind } from '../loans';
import { newId } from '../goals';
import { useNav } from '../nav';
import { PromptModal } from '../prompt';
import { useStore } from '../store';
import type { IconName } from '../catstyle';

const KIND_STYLE: Record<LoanKind, { icon: IconName; color: string }> = {
  Home: { icon: 'home-city-outline', color: '#1C7ED6' },
  Personal: { icon: 'account-cash-outline', color: '#7048E8' },
  Vehicle: { icon: 'car-outline', color: '#0CA678' },
  Education: { icon: 'school-outline', color: '#F59F00' },
  Gold: { icon: 'gold', color: '#E8A800' },
  Other: { icon: 'bank-outline', color: '#868E96' },
};
const rs = (v: number) => '₹' + fmt(Math.round(v));
const monthYear = (d: string) => { const [y, m] = d.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }); };
const tenureText = (m: number) => { const y = Math.floor(m / 12), r = m % 12; return [y ? y + (y === 1 ? ' year' : ' years') : '', r ? r + (r === 1 ? ' month' : ' months') : ''].filter(Boolean).join(' ') || '0 months'; };

export default function LoansScreen() {
  const s = useStore();
  const nav = useNav();
  const { c, dark } = useTheme();
  const today = todayYmd();
  const loans = useMemo(() => parseLoans(s.meta), [s.meta]);
  const rows = useMemo(() => loans.map((l) => ({ l, st: loanStatus(l, today) })), [loans, today]);
  const save = (next: Loan[]) => s.setMeta('loans', JSON.stringify(next));

  const [edit, setEdit] = useState<Loan | 'new' | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [fixing, setFixing] = useState<Loan | null>(null);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<LoanKind>('Home');
  const [principal, setPrincipal] = useState('');
  const [rate, setRate] = useState('');
  const [months, setMonths] = useState('');
  const [first, setFirst] = useState(today);
  const [emi, setEmi] = useState('');
  const [addRec, setAddRec] = useState(true);

  const startEdit = (l: Loan | 'new') => {
    const x = l === 'new' ? null : l;
    setName(x?.name ?? ''); setKind(x?.kind ?? 'Home'); setPrincipal(x ? String(x.principal) : ''); setRate(x ? String(x.rate) : '');
    setMonths(x ? String(x.months) : ''); setFirst(x?.firstEmi ?? today); setEmi(x?.emi ? String(x.emi) : ''); setAddRec(true);
    setEdit(l);
  };
  const formEmi = num(principal) > 0 && num(months) > 0 ? emiFor(num(principal), num(rate), Math.round(num(months))) : 0;

  const submit = async () => {
    if (!edit) return;
    const nm = name.trim(), P = num(principal), R = num(rate), M = Math.round(num(months)), E = num(emi);
    if (!nm) { notice('Name needed', 'For example HDFC Home Loan.'); return; }
    if (P <= 0 || M <= 0) { notice('Amount and tenure needed', 'Enter the amount borrowed and the number of EMIs (months).'); return; }
    if (R < 0 || R > 60) { notice('Check the interest rate', 'Enter the yearly rate in %, for example 8.5.'); return; }
    const base = edit === 'new' ? null : edit;
    const loan: Loan = { id: base?.id ?? newId(), name: nm, kind, principal: P, rate: R, months: M, firstEmi: first, emi: E > 0 ? E : undefined, adjust: base?.adjust };
    await save(base ? loans.map((x) => (x.id === base.id ? loan : x)) : [...loans, loan]);
    setEdit(null);
    if (!base && addRec) {
      const cat = emiCategory(kind);
      const main = s.mains.find((m) => m.name === cat.main);
      if (!main) { notice('EMI not added to Recurring', 'The ' + cat.main + ' category is missing. Add the EMI under More → Recurring yourself.'); return; }
      await s.saveRecurring({ name: nm + ' EMI', main: cat.main, sub: main.subs.includes(cat.sub) ? cat.sub : main.subs[0] ?? '', description: nm, amount: Math.round(loanStatus(loan, today).emi), payment: 'Net Banking', account: '', toAccount: '', day: Number(first.slice(8, 10)) });
      toast('Loan saved · EMI added to Recurring');
    } else toast('Loan saved');
  };
  const remove = () => {
    if (edit == null || edit === 'new') return;
    const l = edit;
    confirm('Delete ' + l.name + '?', 'The loan is removed from this list and from net worth. Entries and recurring EMIs stay.', () => { setEdit(null); void save(loans.filter((x) => x.id !== l.id)); }, 'Delete');
  };
  const setOutstanding = async (v: string) => {
    const l = fixing; setFixing(null);
    if (!l || v.trim() === '') return;
    await save(loans.map((x) => (x.id === l.id ? { ...x, adjust: { date: today, outstanding: Math.max(0, num(v)) } } : x)));
    toast('Outstanding updated');
  };

  const owed = totalLoans(loans, today);
  const monthly = rows.filter((r) => r.st.left > 0).reduce((a, r) => a + r.st.emi, 0);
  const freeBy = rows.filter((r) => r.st.left > 0).map((r) => r.st.endDate).sort().pop();

  return (
    <Screen title="Loans & EMIs" onBack={nav.pop} right={<Btn small icon="plus" title="New" onPress={() => startEdit('new')} />}>
      {loans.length === 0 ? (
        <Card>
          <View style={{ alignItems: 'center', paddingVertical: 10 }}>
            <Badge icon="bank-outline" color={c.primary} size={56} />
            <T bold size={16} style={{ marginTop: 12 }}>Track what you owe the bank</T>
            <Sub style={{ textAlign: 'center', marginTop: 4, marginBottom: 14 }}>Add a home, car or personal loan to see what is still owed, how many EMIs are left, and how much of each EMI is interest. The balance counts in net worth.</Sub>
            <Btn icon="plus" title="Add a loan" onPress={() => startEdit('new')} />
          </View>
        </Card>
      ) : (
        <Gradient colors={c.hero} glow={dark ? c.glow : '#FFFFFF'} style={{ borderRadius: 26, padding: 20, marginBottom: 16 }}>
          <T size={13} weight="600" color={c.heroSub}>Still to repay</T>
          <Money animate value={owed} size={30} weight="800" color={c.heroText} style={{ letterSpacing: -0.6 }} />
          <View style={{ flexDirection: 'row', marginTop: 14, marginHorizontal: -4 }}>
            {[['EMIs a month', rs(monthly)], ['Debt-free by', freeBy ? monthYear(freeBy) : '—']].map(([l, v]) => (
              <View key={l} style={{ flex: 1, padding: 4 }}>
                <View style={{ backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 14, padding: 10 }}>
                  <T size={11.5} weight="600" color={c.heroSub}>{l}</T>
                  <T size={15} weight="800" color={c.heroText}>{v}</T>
                </View>
              </View>
            ))}
          </View>
        </Gradient>
      )}

      {rows.map(({ l, st }) => {
        const k = KIND_STYLE[l.kind] ?? KIND_STYLE.Other;
        const isOpen = open === l.id, done = st.left === 0;
        const intShare = st.next ? st.next.interest / (st.next.interest + st.next.principal) : 0;
        return (
          <Card key={l.id} style={{ marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <ProgressRing value={st.pct} size={78} thickness={9} color={done ? c.green : k.color}>
                <T bold size={15}>{Math.floor(st.pct * 100)}%</T>
              </ProgressRing>
              <View style={{ flex: 1, marginLeft: 14 }}>
                <T bold size={16} numberOfLines={1}>{l.name}</T>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 2 }}>
                  <Money value={st.outstanding} size={15} />
                  <Sub> left of {rs(l.principal)}</Sub>
                </View>
                <Sub style={{ marginTop: 3, color: done ? c.green : undefined }}>{done ? 'Fully repaid' : rs(st.emi) + ' EMI · ' + st.left + (st.left === 1 ? ' EMI' : ' EMIs') + ' left · ends ' + monthYear(st.endDate)}</Sub>
              </View>
            </View>
            {st.next && st.nextDate && (
              <View style={{ marginTop: 14 }}>
                <View style={{ flexDirection: 'row', marginBottom: 6 }}>
                  <Sub style={{ flex: 1 }}>Next EMI {prettyDate(st.nextDate)}</Sub>
                  <Sub><T size={12.5} weight="700" color={c.red}>{rs(st.next.interest)} interest</T> · <T size={12.5} weight="700" color={c.green}>{rs(st.next.principal)} principal</T></Sub>
                </View>
                <View style={{ height: 8, borderRadius: 4, flexDirection: 'row', overflow: 'hidden', backgroundColor: c.input }}>
                  <View style={{ flex: intShare, backgroundColor: c.red + 'CC' }} />
                  <View style={{ flex: 1 - intShare, backgroundColor: c.green + 'CC' }} />
                </View>
              </View>
            )}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 14 }}>
              <Btn small kind="ghost" icon={isOpen ? 'chevron-up' : 'chart-donut'} title={isOpen ? 'Hide' : 'Details'} onPress={() => { animateLayout(); setOpen(isOpen ? null : l.id); }} style={{ marginRight: 8, marginBottom: 6 }} />
              <Btn small kind="ghost" icon="pencil-outline" title="Edit" onPress={() => startEdit(l)} style={{ marginRight: 8, marginBottom: 6 }} />
              {!done && <Btn small kind="ghost" icon="file-document-edit-outline" title="Update balance" onPress={() => setFixing(l)} style={{ marginBottom: 6 }} />}
            </View>
            {isOpen && (
              <View style={{ marginTop: 6 }}>
                <Line label="Borrowed" value={rs(l.principal)} />
                <Line label="Interest rate" value={l.rate + '% a year'} />
                <Line label="Tenure" value={tenureText(l.months) + ' · first EMI ' + prettyDate(l.firstEmi)} />
                <Line label="EMIs paid" value={String(st.paidCount)} />
                <Line label="Principal repaid" value={rs(st.principalPaid)} color={c.green} />
                <Line label="Interest paid so far" value={rs(st.interestPaid)} color={c.red} />
                <Line label="Interest still to pay" value={rs(st.interestLeft)} />
                <Line label="Total interest on this loan" value={rs(st.totalInterest)} bold />
                {l.adjust && <Sub style={{ marginTop: 6 }}>Balance set to {rs(l.adjust.outstanding)} on {prettyDate(l.adjust.date)} from your lender.</Sub>}
                <Sub style={{ marginTop: 6 }}>Assumes each EMI is paid on its date. After a part-payment, use Update balance with the figure from your lender.</Sub>
              </View>
            )}
          </Card>
        );
      })}

      <FormSheet visible={edit != null} title={edit === 'new' ? 'New loan' : 'Edit loan'} onClose={() => setEdit(null)}>
        <View>
          <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. HDFC Home Loan" icon="form-textbox" />
          <Overline style={{ marginBottom: 8, marginLeft: 2 }}>Kind</Overline>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
            {LOAN_KINDS.map((x) => <Chip key={x} label={x} icon={KIND_STYLE[x].icon} color={KIND_STYLE[x].color} active={kind === x} onPress={() => setKind(x)} />)}
          </View>
          <Field label="Amount borrowed" value={principal} onChangeText={setPrincipal} keyboardType="decimal-pad" placeholder="e.g. 2500000" icon="cash" />
          <View style={{ flexDirection: 'row', marginHorizontal: -5 }}>
            <View style={{ flex: 1, marginHorizontal: 5 }}><Field label="Interest % a year" value={rate} onChangeText={setRate} keyboardType="decimal-pad" placeholder="e.g. 8.5" icon="percent-outline" /></View>
            <View style={{ flex: 1, marginHorizontal: 5 }}><Field label="EMIs (months)" value={months} onChangeText={setMonths} keyboardType="numeric" placeholder="e.g. 240" icon="calendar-range" /></View>
          </View>
          <DateField label="First EMI date" value={first} onChange={setFirst} />
          <Field label="EMI amount (optional)" value={emi} onChangeText={setEmi} keyboardType="decimal-pad" placeholder={formEmi > 0 ? 'Worked out: ' + rs(formEmi) : 'Worked out for you'} icon="calculator-variant-outline" />
          <Sub style={{ marginTop: -4, marginBottom: 12 }}>{formEmi > 0 ? 'EMI by the formula: ' + rs(formEmi) + ' for ' + tenureText(Math.round(num(months))) + '. Enter your lender’s EMI only if it differs.' : 'Leave EMI empty to have it worked out.'}</Sub>
          {edit === 'new' && (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
              <View style={{ flex: 1 }}>
                <T weight="700" size={14}>Add EMI to Recurring</T>
                <Sub>Adds the EMI in one tap each month, and you can set a reminder for it</Sub>
              </View>
              <Toggle value={addRec} onValueChange={setAddRec} />
            </View>
          )}
          <Btn title="Save" icon="check" onPress={submit} />
          {edit !== 'new' && edit != null && <Btn title="Delete loan" icon="delete-outline" kind="danger" style={{ marginTop: 10 }} onPress={remove} />}
        </View>
      </FormSheet>
      <PromptModal visible={fixing != null} title={fixing ? 'Outstanding on ' + fixing.name + ' today' : ''} initial={fixing ? String(Math.round(loanStatus(fixing, today).outstanding)) : ''} keyboard="decimal-pad" onSubmit={(v) => { void setOutstanding(v); }} onCancel={() => setFixing(null)} />
    </Screen>
  );
}

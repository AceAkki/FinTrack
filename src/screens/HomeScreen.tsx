import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { accountBalances, budgetLines, investmentRows, monthlySummary, netWorth, subSplit, topCategories, totalIOwe, totalOwed, yearsIn } from '../calc';
import { catStyle, kindStyle, label } from '../catstyle';
import { fmt, MONTHS, pct, todayYmd } from '../format';
import { parseLoans, totalLoans } from '../loans';
import { useNav } from '../nav';
import { useStore } from '../store';
import { TxRow } from '../txrow';
import { QuickChips, useAddFromRecurring } from '../components/quickchips';
import { BackupBanner } from '../components/backupbanner';
import { RemindBanner } from '../components/remindcheck';
import { SafeSpendCard } from '../components/safespendcard';
import { GoalsStrip } from '../components/goalscard';
import {
  Badge, BarChart, Btn, Card, Donut, Empty, Gradient, HBars, Icon, IconBtn, Line, Money, MonthBar, MONTHS_LONG, Progress, SectionTitle, Sheet, Sub, T, useTheme, FadeIn, SwapIn, stagger } from '../ui';

export default function HomeScreen() {
  const s = useStore();
  const addFromRecurring = useAddFromRecurring();
  const nav = useNav();
  const { c, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [cat, setCat] = useState('');
  const years = useMemo(() => yearsIn(s.tx), [s.tx]);

  const sum = useMemo(() => monthlySummary(s.tx, s.mains, year, s.startBalance, s.startDate), [s.tx, s.mains, year, s.startBalance, s.startDate]);
  const accts = useMemo(() => accountBalances(s.tx, s.accounts, s.mains), [s.tx, s.accounts, s.mains]);
  const inv = useMemo(() => investmentRows(s.tx, s.investments, s.mains), [s.tx, s.investments, s.mains]);
  const owed = useMemo(() => totalOwed(s.tx, s.tm), [s.tx, s.tm]);
  const oweOut = useMemo(() => totalIOwe(s.tx, s.tm), [s.tx, s.tm]);
  const loansOut = useMemo(() => totalLoans(parseLoans(s.meta), todayYmd()), [s.meta]);
  const nw = useMemo(() => netWorth(accts, inv, owed, oweOut, loansOut), [accts, inv, owed, oweOut, loansOut]);
  const top = useMemo(() => topCategories(s.tx, s.mains, year, month, 50), [s.tx, s.mains, year, month]);
  const bl = useMemo(() => budgetLines(s.tx, s.mains, s.budgets, year, month), [s.tx, s.mains, s.budgets, year, month]);
  const recent = useMemo(() => [...s.tx].sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1)).slice(0, 6), [s.tx]);

  const spent = sum.expense[month], earned = sum.income[month];
  const monthTotal = top.reduce((a, x) => a + x.value, 0);
  const slices = top.slice(0, 5).map((x) => ({ name: x.name, value: x.value, color: catStyle(x.name, 'Expense').color }));
  const rest = monthTotal - slices.reduce((a, x) => a + x.value, 0);
  if (rest > 0.5) slices.push({ name: 'Everything else', value: rest, color: c.faint });

  const yearExp = sum.byCat.filter((x) => x.type === 'Expense').sort((a, b) => b.total - a.total);
  const yearExpTotal = yearExp.reduce((a, x) => a + x.total, 0);
  const sum1 = (a: number[]) => a.reduce((x, v) => x + v, 0);
  const yInc = sum1(sum.income), yExp = sum1(sum.expense), yInv = sum1(sum.invest);
  const over = bl.filter((b) => b.status === 'Over budget').length, near = bl.filter((b) => b.status === 'Near limit').length;
  const catTrend = sum.byCat.find((x) => x.name === cat);
  const subs = useMemo(() => (cat ? subSplit(s.tx, cat, year) : []), [s.tx, cat, year]);
  const cash = nw.cashBank + nw.cards;
  const statusColor = (st: string) => (st === 'Over budget' ? c.red : st === 'Near limit' ? c.amber : c.green);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingBottom: 120 + insets.bottom }} showsVerticalScrollIndicator={false}>
        {/* ---------------- hero */}
        <Gradient colors={c.hero} glow={dark ? c.glow : '#FFFFFF'} style={{ paddingTop: insets.top + 14, paddingHorizontal: 20, paddingBottom: 74, borderBottomLeftRadius: 34, borderBottomRightRadius: 34 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 22 }}>
            <MonthBar year={year} month={month} onYear={setYear} onMonth={setMonth} years={years} onHero />
            <View style={{ flex: 1 }} />
            <IconBtn icon="cog-outline" onPress={() => nav.push({ name: 'settings' })} color={c.heroText} bg="rgba(255,255,255,0.16)" label="Settings" />
          </View>
          <Sub style={{ color: c.heroSub, fontSize: 13.5, fontWeight: '600' }}>Cash, bank & cards</Sub>
          <Money animate value={cash} size={40} weight="800" color={c.heroText} style={{ letterSpacing: -1, marginTop: 2 }} />
          <Sub style={{ color: c.heroSub, marginTop: 2 }}>Net worth {nw.total < 0 ? '−' : ''}₹{fmt(Math.abs(nw.total))} with investments{nw.iOwe > 0.005 || nw.loans > 0.5 ? ', after what you owe' : ' and money owed to you'}</Sub>
          <View style={{ flexDirection: 'row', marginTop: 20 }}>
            <HeroStat icon="arrow-bottom-left" label={'Income · ' + MONTHS[month]} value={earned} tint="#B2F2D6" />
            <View style={{ width: 10 }} />
            <HeroStat icon="arrow-top-right" label={'Spent · ' + MONTHS[month]} value={spent} tint="#FFD1DA" />
          </View>
        </Gradient>

        {/* ---------------- wallets, overlapping the hero */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: -52 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 8 }}>
          {accts.map((a, i) => {
            const k = kindStyle(a.kind);
            return (
              <FadeIn key={a.name} delay={80 + stagger(i, 60)} y={0} duration={380}>
              <Gradient colors={k.grad} glow="#FFFFFF" style={{ width: 168, height: 104, borderRadius: 22, padding: 14, marginRight: 12, justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' }}><Icon name={k.icon} size={17} color="#FFFFFF" /></View>
                  {i === 0 && <T size={10.5} weight="800" color="rgba(255,255,255,0.85)" style={{ marginLeft: 'auto', letterSpacing: 0.6 }}>DEFAULT</T>}
                </View>
                <View>
                  <T size={12.5} weight="600" color="rgba(255,255,255,0.85)" numberOfLines={1}>{a.name}</T>
                  <Money value={a.balance} size={18} weight="800" color="#FFFFFF" />
                </View>
              </Gradient>
              </FadeIn>
            );
          })}
          <Card onPress={() => nav.push({ name: 'accounts' })} pad={14} style={{ width: 104, height: 104, marginBottom: 0, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="wallet-plus-outline" size={26} color={c.primary} />
            <T size={12.5} weight="700" color={c.primary} style={{ marginTop: 6 }}>Accounts</T>
          </Card>
        </ScrollView>

        {year === now.getFullYear() && month === now.getMonth() && <SafeSpendCard />}
        <RemindBanner />
        <BackupBanner />
        <GoalsStrip />
        <QuickChips where="home" onPick={(r) => { void addFromRecurring(r); }} style={{ paddingHorizontal: 20, paddingTop: 4 }} />

        <FadeIn delay={140} y={22} duration={460} style={{ paddingHorizontal: 18, paddingTop: 10 }}>
        <SwapIn k={year * 12 + month}>
          {/* ---------------- spending donut */}
          <SectionTitle title={'Spending in ' + MONTHS_LONG[month]} action="All entries" onAction={() => nav.setTab('tx')} />
          <Card>
            {monthTotal <= 0 ? (
              <Empty icon="chart-donut" title="Nothing spent yet" text={'Expenses you add for ' + MONTHS_LONG[month] + ' ' + year + ' show up here by category.'} />
            ) : (
              <>
                <View style={{ alignItems: 'center', marginVertical: 6 }}>
                  <Donut slices={slices} center={
                    <View style={{ alignItems: 'center' }}>
                      <Sub>Spent</Sub>
                      <Money animate value={monthTotal} size={22} weight="800" />
                      <Sub>{top.length} {top.length === 1 ? 'category' : 'categories'}</Sub>
                    </View>
                  } />
                </View>
                <View style={{ marginTop: 14 }}>
                  {slices.map((x) => (
                    <Pressable key={x.name} disabled={x.name === 'Everything else'} onPress={() => setCat(x.name)} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 7 }}>
                      {x.name === 'Everything else' ? <Badge icon="dots-horizontal" color={c.faint} size={34} /> : <Badge icon={catStyle(x.name, 'Expense').icon} color={x.color} size={34} />}
                      <T weight="600" size={14} style={{ flex: 1, marginLeft: 12 }} numberOfLines={1}>{label(x.name)}</T>
                      <Sub style={{ marginRight: 10, fontWeight: '600' }}>{Math.round((x.value / monthTotal) * 100)}%</Sub>
                      <Money value={x.value} size={14.5} />
                    </Pressable>
                  ))}
                </View>
              </>
            )}
          </Card>

          {/* ---------------- budgets */}
          <SectionTitle title="Budgets" action={s.budgets.length ? 'See all' : 'Set one'} onAction={() => nav.setTab('budget')} />
          <Card onPress={s.budgets.length ? undefined : () => nav.setTab('budget')}>
            {bl.length === 0 ? (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Badge icon="target" color={c.primary} size={44} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <T weight="700">Set a monthly budget</T>
                  <Sub>Get a heads-up at 80% and when a category goes over.</Sub>
                </View>
                <Icon name="chevron-right" color={c.faint} />
              </View>
            ) : (
              <>
                {(over > 0 || near > 0) && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: (over ? c.red : c.amber) + '1A', borderRadius: 12, padding: 10, marginBottom: 8 }}>
                    <Icon name="alert-circle-outline" size={18} color={over ? c.red : c.amber} />
                    <T size={13} weight="700" color={over ? c.red : c.amber} style={{ marginLeft: 8 }}>{[over ? over + ' over budget' : '', near ? near + ' near the limit' : ''].filter(Boolean).join(' · ')}</T>
                  </View>
                )}
                {[...bl].sort((a, b) => (b.used ?? 0) - (a.used ?? 0)).slice(0, 3).map((l) => (
                  <View key={l.category} style={{ marginBottom: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Badge icon={catStyle(l.category, 'Expense').icon} color={catStyle(l.category, 'Expense').color} size={30} />
                      <T weight="600" size={14} style={{ flex: 1, marginLeft: 10 }} numberOfLines={1}>{label(l.category)}</T>
                      <Sub style={{ fontWeight: '600' }}>₹{fmt(l.spent)} / {fmt(l.monthly)}</Sub>
                    </View>
                    <Progress value={l.used ?? 0} color={statusColor(l.status)} height={7} />
                  </View>
                ))}
              </>
            )}
          </Card>

          {/* ---------------- recent */}
          <SectionTitle title="Recent entries" action={s.tx.length ? 'See all' : undefined} onAction={() => nav.setTab('tx')} />
          <Card pad={recent.length ? 10 : 16} style={{ paddingHorizontal: 14 }}>
            {recent.length === 0 ? (
              <Empty icon="receipt-text-plus-outline" title="No entries yet" text="Add your first expense or income, or import your Excel tracker from More → Import / Export." action="Add entry" onAction={() => nav.push({ name: 'add' })} />
            ) : recent.map((t, i) => <TxRow key={t.id} t={t} showDate last={i === recent.length - 1} onPress={() => nav.push({ name: 'add', id: t.id })} />)}
          </Card>

          {/* ---------------- month at a glance */}
          <SectionTitle title={MONTHS_LONG[month] + ' at a glance'} />
          <Card>
            <Line label="Income" value={'₹' + fmt(earned)} color={c.green} />
            <Line label="Expenses" value={'₹' + fmt(spent)} color={c.red} />
            <Line label="Investments" value={'₹' + fmt(sum.invest[month])} color={c.purple} />
            <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginVertical: 6 }} />
            <Line label="Left over" value={(sum.leftOver[month] < 0 ? '−' : '') + '₹' + fmt(Math.abs(sum.leftOver[month]))} bold color={sum.leftOver[month] < 0 ? c.red : c.text} />
            <Line label="Closing balance" value={'₹' + fmt(sum.closing[month])} />
          </Card>

          {/* ---------------- year */}
          <SectionTitle title={'Year ' + year} action="Full summary" onAction={() => nav.setTab('summary')} />
          <Card>
            <View style={{ flexDirection: 'row', marginBottom: 12 }}>
              <YearStat label="Income" value={yInc} color={c.green} />
              <YearStat label="Expenses" value={yExp} color={c.red} />
              <YearStat label="Invested" value={yInv} color={c.purple} />
            </View>
            <View style={{ flexDirection: 'row', backgroundColor: c.input, borderRadius: 14, padding: 12, marginBottom: 14 }}>
              <View style={{ flex: 1 }}><Sub>Savings rate</Sub><T weight="800" size={17}>{yInc > 0 ? pct((yInc - yExp) / yInc) : '–'}</T></View>
              <View style={{ flex: 1.6 }}><Sub>Opening → closing</Sub><T weight="800" size={15} num>₹{fmt(sum.opening[0])} → ₹{fmt(sum.closing[11])}</T></View>
            </View>
            <BarChart highlight={month} labels={MONTHS} series={[
              { name: 'Income', color: c.green, values: sum.income },
              { name: 'Expenses', color: c.red, values: sum.expense },
              { name: 'Investments', color: c.purple, values: sum.invest },
            ]} />
          </Card>

          <SectionTitle title={'Where the money went in ' + year} />
          <Card>
            <HBars items={yearExp.slice(0, 6).map((x) => ({ name: x.name, value: x.total }))} total={yearExpTotal} iconType="Expense" onPress={setCat} />
            {yearExp.length > 0 && <Sub>Tap a category for its monthly trend.</Sub>}
          </Card>

          {/* ---------------- net worth */}
          <SectionTitle title="Net worth" action="Accounts" onAction={() => nav.push({ name: 'accounts' })} />
          <Card>
            <Line label="Cash, bank, wallets" value={'₹' + fmt(nw.cashBank)} />
            <Line label="Credit cards" value={(nw.cards < 0 ? '−' : '') + '₹' + fmt(Math.abs(nw.cards))} color={nw.cards < 0 ? c.red : undefined} />
            <Line label="Investments" value={'₹' + fmt(nw.investments)} />
            <Pressable onPress={() => nav.push({ name: 'owed' })}><Line label="Others owe me  ›" value={'₹' + fmt(nw.owed)} color={c.amber} /></Pressable>
            {nw.iOwe > 0.005 && <Pressable onPress={() => nav.push({ name: 'owed', mode: 'iowe' })}><Line label="I owe  ›" value={'−₹' + fmt(nw.iOwe)} color={c.red} /></Pressable>}
            {nw.loans > 0.5 && <Pressable onPress={() => nav.push({ name: 'loans' })}><Line label="Loans  ›" value={'−₹' + fmt(nw.loans)} color={c.red} /></Pressable>}
            <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginVertical: 6 }} />
            <Line label="Total" value={'₹' + fmt(nw.total)} bold />
          </Card>
          <Btn kind="ghost" icon="magnify" title="Look at one category" onPress={() => setCat(yearExp[0]?.name ?? s.mains[0]?.name ?? '')} />
        </SwapIn>
        </FadeIn>
      </ScrollView>

      {/* ---------------- category detail */}
      <Sheet visible={cat !== ''} title={label(cat)} onClose={() => setCat('')} full>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {s.mains.filter((m) => m.type !== 'Transfer').map((m) => (
              <View key={m.name} style={{ marginRight: 8 }}>
                <Btn small kind={m.name === cat ? 'primary' : 'ghost'} title={label(m.name)} onPress={() => setCat(m.name)} />
              </View>
            ))}
          </ScrollView>
          <Sub style={{ marginBottom: 6 }}>Monthly trend · {year}</Sub>
          <BarChart highlight={month} labels={MONTHS} series={[{ name: label(cat), color: catStyle(cat).color, values: catTrend ? catTrend.months : Array(12).fill(0) }]} height={120} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, marginBottom: 16 }}>
            <Sub>Total in {year}</Sub><Money value={catTrend?.total ?? 0} size={15} />
          </View>
          <Sub style={{ marginBottom: 10 }}>By sub category</Sub>
          <HBars items={subs} color={catStyle(cat).color} />
        </ScrollView>
      </Sheet>
    </View>
  );
}

function HeroStat({ icon, label: lab, value, tint }: { icon: string; label: string; value: number; tint: string }) {
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 18, padding: 12 }}>
      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', marginRight: 10 }}>
        <Icon name={icon} size={18} color={tint} />
      </View>
      <View style={{ flex: 1 }}>
        <T size={11.5} weight="600" color="rgba(255,255,255,0.8)" numberOfLines={1}>{lab}</T>
        <Money animate value={value} size={16} weight="800" color="#FFFFFF" />
      </View>
    </View>
  );
}
function YearStat({ label: lab, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 2 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color, marginRight: 6 }} />
        <Sub>{lab}</Sub>
      </View>
      <T weight="800" size={16} num>₹{fmt(value)}</T>
    </View>
  );
}

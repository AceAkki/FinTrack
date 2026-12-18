import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useStore } from '../store';
import { safeToSpend } from '../safespend';
import { animateLayout, Badge, Card, Icon, Line, Money, Sub, useTheme } from '../ui';
import { fmt, MONTHS } from '../format';
import { FadeIn } from './anim';

const rs = (v: number) => '₹' + fmt(Math.round(Math.abs(v)));

/** Home: what can be spent for the rest of this month once bills and card dues are set aside. */
export function SafeSpendCard() {
  const s = useStore();
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const now = new Date();
  const day = now.toDateString();
  const r = useMemo(() => safeToSpend(s.tx, s.accounts, s.mains, s.recurring, s.meta, new Date()), [s.tx, s.accounts, s.mains, s.recurring, s.meta, day]); // eslint-disable-line react-hooks/exhaustive-deps
  if (r.inHand <= 0 && r.committed <= 0 && !r.toSave) return null;
  const short = r.safe < 0;
  const tint = short ? c.red : r.perDay < 200 ? c.amber : c.green;
  const mon = MONTHS[now.getMonth()];
  return (
    <FadeIn y={8} duration={320} style={{ paddingHorizontal: 18, paddingTop: 6 }}>
      <Card pad={14} style={{ marginBottom: 6 }} onPress={() => { animateLayout(); setOpen(!open); }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Badge icon={short ? 'alert-circle-outline' : 'shield-check-outline'} color={tint} size={40} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Sub>{short ? 'Short for bills this month' : 'Safe to spend · ' + r.daysLeft + (r.daysLeft === 1 ? ' day' : ' days') + ' left in ' + mon}</Sub>
            <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
              <Money value={Math.abs(r.safe)} size={20} weight="800" color={short ? c.red : undefined} />
              {!short && <Sub style={{ marginLeft: 6 }}>· about {rs(r.perDay)} a day</Sub>}
            </View>
          </View>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={c.sub} />
        </View>
        {open && (
          <View style={{ marginTop: 10 }}>
            <Line label="In cash, bank & wallets now" value={rs(r.inHand)} />
            {r.outgoes.map((o, i) => (
              <Line key={o.name + i} label={o.name + ' · ' + o.day + ' ' + mon} value={'−' + rs(o.amount)} color={c.red} />
            ))}
            {r.outgoes.length === 0 && <Sub style={{ paddingVertical: 4 }}>No bills left this month.</Sub>}
            {r.inGoals > 0.5 && <Line label="Set aside in savings goals" value={'−' + rs(r.inGoals)} color={c.purple} />}
            {r.saveTarget != null && <Line label={'Still to save · ' + rs(r.savedSoFar) + ' of ' + rs(r.saveTarget) + ' done'} value={r.toSave > 0.5 ? '−' + rs(r.toSave) : 'Done'} color={r.toSave > 0.5 ? c.purple : c.green} />}
            <Line label={short ? 'Short by' : 'Safe to spend'} value={(short ? '−' : '') + rs(r.safe)} bold color={short ? c.red : c.green} />
            <Sub style={{ marginTop: 6 }}>
              Bills are your recurring entries not yet added this month, and unpaid card bills due this month. {r.saveTarget == null ? 'Set a monthly savings target under Goals to keep savings apart too.' : 'Savings count Investment entries and money added to goals this month.'}
              {r.incomeExpected > 0 ? ' Expected income of ' + rs(r.incomeExpected) + ' is not counted until it arrives.' : ''}
            </Sub>
          </View>
        )}
      </Card>
    </FadeIn>
  );
}

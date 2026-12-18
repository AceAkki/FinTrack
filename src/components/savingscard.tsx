import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useStore } from '../store';
import { goalsNeedPerMonth, parseTarget, savingsByMonth, type SaveTarget } from '../savings';
import { Btn, Card, Field, FormSheet, Seg, Sub, T, toast, useTheme } from '../ui';
import { fmt, MONTHS, num, todayYmd } from '../format';
import { ProgressRing } from './ring';

const rs = (v: number) => '₹' + fmt(Math.round(v));

/** Goals screen: this month's and this year's savings against the target, and the place to set the target. */
export function SavingsCard() {
  const s = useStore();
  const { c } = useTheme();
  const now = new Date(), m = now.getMonth(), y = now.getFullYear();
  const target = parseTarget(s.meta);
  const months = useMemo(() => savingsByMonth(s.tx, s.mains, s.meta, y), [s.tx, s.mains, s.meta, y]);
  const need = useMemo(() => goalsNeedPerMonth(s.meta, todayYmd()), [s.meta]);
  const [edit, setEdit] = useState(false);
  const [mode, setMode] = useState<SaveTarget['mode']>('amount');
  const [value, setValue] = useState('');

  const open = () => { setMode(target?.mode ?? 'amount'); setValue(target ? String(target.value) : need > 0 ? String(Math.ceil(need / 100) * 100) : ''); setEdit(true); };
  const save = async () => {
    const v = num(value);
    if (!(v > 0)) { await s.setMeta('saveTarget', ''); setEdit(false); toast('Savings target removed'); return; }
    await s.setMeta('saveTarget', JSON.stringify({ mode, value: mode === 'percent' ? Math.min(100, v) : v }));
    setEdit(false);
    toast('Savings target saved');
  };

  const mo = months[m];
  const yearSaved = months.slice(0, m + 1).reduce((a, x) => a + x.saved, 0);
  const yearTarget = target ? (target.mode === 'amount' ? target.value * 12 : months.reduce((a, x) => a + (x.target ?? 0), 0)) : 0;
  const ring = (saved: number, tgt: number | null, label: string, sub: string) => {
    const pct = tgt && tgt > 0 ? Math.min(1, Math.max(0, saved / tgt)) : 0;
    const done = tgt != null && tgt > 0 && saved >= tgt - 0.5;
    return (
      <View style={{ flex: 1, alignItems: 'center' }}>
        <ProgressRing value={pct} size={86} thickness={9} color={done ? c.green : c.purple}>
          <T bold size={15}>{tgt && tgt > 0 ? Math.floor(pct * 100) + '%' : '–'}</T>
        </ProgressRing>
        <T weight="800" size={13.5} style={{ marginTop: 8 }}>{label}</T>
        <Sub style={{ textAlign: 'center' }}>{rs(Math.max(0, saved))}{tgt != null ? ' of ' + rs(tgt) : ''}</Sub>
        <Sub style={{ textAlign: 'center', color: done ? c.green : undefined }}>{done ? 'Target met' : sub}</Sub>
      </View>
    );
  };

  return (
    <Card style={{ marginBottom: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
        <View style={{ flex: 1 }}>
          <T weight="800" size={15.5}>Savings target</T>
          <Sub>{target ? (target.mode === 'amount' ? rs(target.value) + ' a month' : target.value + '% of each month\u2019s income') : 'Not set yet'}</Sub>
        </View>
        <Btn small kind={target ? 'ghost' : 'primary'} icon={target ? 'pencil-outline' : 'target'} title={target ? 'Edit' : 'Set target'} onPress={open} />
      </View>
      {target ? (
        <View style={{ flexDirection: 'row' }}>
          {ring(mo.saved, mo.target, MONTHS[m] + ' ' + y, mo.target != null && mo.target > mo.saved ? rs(mo.target - mo.saved) + ' to go' : '')}
          {ring(yearSaved, yearTarget, y + ' total', yearTarget > yearSaved ? rs(yearTarget - yearSaved) + ' to go for the year' : '')}
        </View>
      ) : (
        <Sub>Set how much to save each month. Safe to spend on Home then keeps it apart, and Stats shows each month against it.{need > 0 ? ' Your dated goals need about ' + rs(need) + ' a month.' : ''}</Sub>
      )}
      {target && <Sub style={{ marginTop: 12 }}>Saved = Investment entries (SIPs, FDs, gold…) + money added to goals.</Sub>}

      <FormSheet visible={edit} title="Monthly savings target" onClose={() => setEdit(false)}>
        <View>
          <Seg<SaveTarget['mode']> options={['amount', 'percent']} labels={{ amount: 'Fixed amount', percent: '% of income' }} value={mode} onChange={setMode} style={{ marginBottom: 14 }} />
          <Field label={mode === 'amount' ? 'Save each month (₹)' : 'Share of income to save (%)'} value={value} onChangeText={setValue} keyboardType="decimal-pad" placeholder={mode === 'amount' ? 'e.g. 10000' : 'e.g. 20'} icon={mode === 'amount' ? 'cash' : 'percent-outline'} />
          {need > 0 && mode === 'amount' && (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: -4, marginBottom: 12 }}>
              <Sub style={{ flex: 1, marginRight: 8 }}>Your dated goals need about {rs(need)} a month to finish on time.</Sub>
              <Btn small kind="ghost" title="Use this" onPress={() => setValue(String(Math.ceil(need / 100) * 100))} />
            </View>
          )}
          <Btn title="Save" icon="check" onPress={save} />
          {target && <Btn title="Remove target" icon="close" kind="danger" style={{ marginTop: 10 }} onPress={() => { setValue(''); void s.setMeta('saveTarget', '').then(() => { setEdit(false); toast('Savings target removed'); }); }} />}
        </View>
      </FormSheet>
    </Card>
  );
}

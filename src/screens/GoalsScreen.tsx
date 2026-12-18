import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { ProgressRing } from '../components/ring';
import { animateLayout, Badge, Btn, Card, Chip, confirm, DateField, Field, FormSheet, Icon, Money, notice, Overline, PopIn, Screen, Seg, Sub, T, toast, useTheme } from '../ui';
import { fmt, prettyDate, todayYmd } from '../format';
import { GOAL_COLORS, goalInfo, newId, parseGoals, parseWishes, PRIORITY_ORDER, type Goal, type Priority, type Wish } from '../goals';
import { useNav } from '../nav';
import { PromptModal } from '../prompt';
import { useStore } from '../store';
import { success } from '../haptics';
import { SavingsCard } from '../components/savingscard';

/** "5 months left · about ₹5,500 a month" style line under a goal. */
export function goalLine(g: Goal, today: string): string {
  const i = goalInfo(g, today);
  if (i.done) return 'Goal reached';
  if (i.daysLeft == null) return '₹' + fmt(i.left) + ' to go';
  if (i.overdue) return 'Target date passed · ₹' + fmt(i.left) + ' to go';
  const months = i.daysLeft / 30.44;
  const when = i.daysLeft === 0 ? 'Due today' : i.daysLeft < 45 ? i.daysLeft + (i.daysLeft === 1 ? ' day' : ' days') + ' left' : Math.round(months) + ' months left';
  return when + ' · about ₹' + fmt(Math.ceil(i.perMonth ?? 0)) + ' a month';
}

export default function GoalsScreen() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const today = todayYmd();
  const goals = useMemo(() => parseGoals(s.meta), [s.meta]);
  const save = (next: Goal[]) => s.setMeta('goals', JSON.stringify(next));

  const [tab, setTab] = useState<'goals' | 'wishes'>('goals');
  const wishes = useMemo(() => parseWishes(s.meta).sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]), [s.meta]);
  const saveWishes = (next: Wish[]) => s.setMeta('wishes', JSON.stringify(next));
  const [wEdit, setWEdit] = useState<Wish | 'new' | null>(null);
  const [wName, setWName] = useState('');
  const [wPrice, setWPrice] = useState('');
  const [wNote, setWNote] = useState('');
  const [wPri, setWPri] = useState<Priority>('Medium');
  const startWish = (w: Wish | 'new') => {
    setWEdit(w);
    setWName(w === 'new' ? '' : w.name); setWPrice(w === 'new' ? '' : String(w.price)); setWNote(w === 'new' ? '' : w.note); setWPri(w === 'new' ? 'Medium' : w.priority);
  };
  const saveWish = async () => {
    const price = parseFloat(wPrice.replace(/,/g, ''));
    if (!wName.trim()) { notice('Name needed', 'What do you want? For example Headphones.'); return; }
    if (!(price > 0)) { notice('Price needed', 'Enter what it costs.'); return; }
    const base = { name: wName.trim(), price, note: wNote.trim(), priority: wPri };
    if (wEdit === 'new') await saveWishes([...parseWishes(s.meta), { id: newId(), ...base }]);
    else if (wEdit) await saveWishes(parseWishes(s.meta).map((w) => (w.id === wEdit.id ? { ...w, ...base } : w)));
    setWEdit(null);
  };
  const removeWish = (w: Wish) => confirm('Remove from wish list?', w.name, async () => { setWEdit(null); animateLayout(); await saveWishes(parseWishes(s.meta).filter((x) => x.id !== w.id)); }, 'Remove');
  const toGoal = async (w: Wish) => {
    await save([...goals, { id: newId(), name: w.name, target: w.price, date: '', color: GOAL_COLORS[goals.length % GOAL_COLORS.length], adds: [] }]);
    await saveWishes(parseWishes(s.meta).filter((x) => x.id !== w.id));
    animateLayout(); setTab('goals'); toast('Now a savings goal · ' + w.name);
  };
  const bought = (w: Wish) => nav.push({ name: 'add', wishId: w.id, preset: { date: todayYmd(), main: '', sub: '', description: w.name, amount: w.price, payment: '', notes: w.note, share: 0, splitWith: '', repaid: 0, account: '', toAccount: '' } });
  const wishTotal = wishes.reduce((a, w) => a + w.price, 0);
  const priColor = (p: Priority) => (p === 'High' ? c.red : p === 'Medium' ? c.amber : c.green);

  const [open, setOpen] = useState<string | null>(null);
  const [edit, setEdit] = useState<Goal | 'new' | null>(null);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [date, setDate] = useState('');
  const [color, setColor] = useState(GOAL_COLORS[0]);
  const [money, setMoney] = useState<{ goal: Goal; sign: 1 | -1 } | null>(null);

  const startEdit = (g: Goal | 'new') => {
    setEdit(g);
    setName(g === 'new' ? '' : g.name);
    setTarget(g === 'new' ? '' : String(g.target));
    setDate(g === 'new' ? '' : g.date);
    setColor(g === 'new' ? GOAL_COLORS[goals.length % GOAL_COLORS.length] : g.color);
  };
  const saveGoal = async () => {
    const t = parseFloat(target.replace(/,/g, ''));
    if (!name.trim()) { notice('Name needed', 'Give the goal a name, for example Goa trip.'); return; }
    if (!(t > 0)) { notice('Target needed', 'Enter the amount you want to save.'); return; }
    if (edit === 'new') await save([...goals, { id: newId(), name: name.trim(), target: t, date, color, adds: [] }]);
    else if (edit) await save(goals.map((g) => (g.id === edit.id ? { ...g, name: name.trim(), target: t, date, color } : g)));
    setEdit(null);
  };
  const removeGoal = (g: Goal) => confirm('Delete goal?', g.name + ' and its ' + g.adds.length + ' saved amounts will be removed. Your accounts and entries are not affected.', async () => { setEdit(null); animateLayout(); await save(goals.filter((x) => x.id !== g.id)); }, 'Delete');
  const addMoney = async (v: string) => {
    if (!money) return;
    const a = parseFloat(v.replace(/,/g, ''));
    const g = money.goal;
    setMoney(null);
    if (!(a > 0)) return;
    const have = goalInfo(g, today).saved;
    if (money.sign < 0 && a > have + 0.005) { notice('Not that much saved', 'This goal only has ₹' + fmt(have) + ' in it.'); return; }
    const was = goalInfo(g, today).done;
    const next = goals.map((x) => (x.id === g.id ? { ...x, adds: [...x.adds, { id: newId(), date: today, amount: a * money.sign, note: '' }] } : x));
    await save(next);
    const now = goalInfo(next.find((x) => x.id === g.id)!, today).done;
    if (now && !was) { success(); toast('Goal reached · ' + g.name); } else toast(money.sign > 0 ? 'Added to ' + g.name : 'Taken out of ' + g.name);
  };
  const removeAdd = (g: Goal, id: string) => confirm('Remove this amount?', 'It will no longer count towards ' + g.name + '.', () => { void save(goals.map((x) => (x.id === g.id ? { ...x, adds: x.adds.filter((a) => a.id !== id) } : x))); }, 'Remove');

  return (
    <Screen title="Goals & wish list" onBack={nav.pop} right={<Btn small icon="plus" title="New" onPress={() => (tab === 'goals' ? startEdit('new') : startWish('new'))} />}>
      <View style={{ marginBottom: 14 }}><Seg<'goals' | 'wishes'> options={['goals', 'wishes']} value={tab} onChange={(v) => { animateLayout(); setTab(v); }} labels={{ goals: 'Goals', wishes: 'Wish list' }} /></View>
      {tab === 'wishes' && (
        <View>
          {wishes.length === 0 ? (
            <Card>
              <View style={{ alignItems: 'center', paddingVertical: 10 }}>
                <Badge icon="heart-outline" color={c.red} size={56} />
                <T bold size={16} style={{ marginTop: 12 }}>Things you want</T>
                <Sub style={{ textAlign: 'center', marginTop: 4, marginBottom: 14 }}>Keep a list with prices and priorities. Turn an item into a savings goal, or mark it bought to log the expense.</Sub>
                <Btn icon="plus" title="Add a wish" onPress={() => startWish('new')} />
              </View>
            </Card>
          ) : (
            <View>
              <Card style={{ marginBottom: 12 }}><Sub>Everything on the list</Sub><Money value={wishTotal} size={22} weight="800" /><Sub>{wishes.length} {wishes.length === 1 ? 'item' : 'items'}</Sub></Card>
              {wishes.map((w) => (
                <Card key={w.id} style={{ marginBottom: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <T bold size={15.5} numberOfLines={1}>{w.name}</T>
                      {w.note !== '' && <Sub numberOfLines={2}>{w.note}</Sub>}
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Money value={w.price} size={16} />
                      <T size={12} weight="700" color={priColor(w.priority)} style={{ marginTop: 2 }}>{w.priority}</T>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 12 }}>
                    <Btn small icon="piggy-bank-outline" title="Save for it" onPress={() => toGoal(w)} style={{ marginRight: 8, marginBottom: 6 }} />
                    <Btn small kind="ghost" icon="cart-check" title="Bought" onPress={() => bought(w)} style={{ marginRight: 8, marginBottom: 6 }} />
                    <Btn small kind="ghost" icon="pencil-outline" title="Edit" onPress={() => startWish(w)} style={{ marginBottom: 6 }} />
                  </View>
                </Card>
              ))}
            </View>
          )}
        </View>
      )}
      {tab === 'goals' && <SavingsCard />}
      {tab === 'goals' && goals.length === 0 && (
        <Card>
          <View style={{ alignItems: 'center', paddingVertical: 10 }}>
            <Badge icon="piggy-bank-outline" color={c.primary} size={56} />
            <T bold size={16} style={{ marginTop: 12 }}>Save towards something</T>
            <Sub style={{ textAlign: 'center', marginTop: 4, marginBottom: 14 }}>For example Goa trip, ₹40,000 by June. Add money as you set it aside and watch the ring fill. Goals do not change your accounts or entries.</Sub>
            <Btn icon="plus" title="Create a goal" onPress={() => startEdit('new')} />
          </View>
        </Card>
      )}
      {tab === 'goals' && goals.map((g) => {
        const i = goalInfo(g, today);
        const isOpen = open === g.id;
        return (
          <Card key={g.id} style={{ marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <ProgressRing value={i.pct} color={i.done ? c.green : g.color}>
                {i.done ? <PopIn><Icon name="check-bold" size={30} color={c.green} /></PopIn> : <T bold size={17}>{Math.floor(i.pct * 100)}%</T>}
              </ProgressRing>
              <View style={{ flex: 1, marginLeft: 16 }}>
                <T bold size={16} numberOfLines={1}>{g.name}</T>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 2 }}>
                  <Money value={i.saved} size={15} />
                  <Sub> of ₹{fmt(g.target)}</Sub>
                </View>
                <Sub style={{ marginTop: 4, color: i.overdue ? c.red : i.done ? c.green : undefined }}>{goalLine(g, today)}</Sub>
                {g.date !== '' && <Sub>By {prettyDate(g.date)}</Sub>}
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 14 }}>
              <Btn small icon="plus" title="Add money" onPress={() => setMoney({ goal: g, sign: 1 })} style={{ marginRight: 8, marginBottom: 6 }} />
              <Btn small kind="ghost" icon="minus" title="Take out" onPress={() => setMoney({ goal: g, sign: -1 })} disabled={i.saved <= 0} style={{ marginRight: 8, marginBottom: 6 }} />
              <Btn small kind="ghost" icon="pencil-outline" title="Edit" onPress={() => startEdit(g)} style={{ marginRight: 8, marginBottom: 6 }} />
              <Btn small kind="ghost" icon={isOpen ? 'chevron-up' : 'history'} title={isOpen ? 'Hide' : 'History'} onPress={() => { animateLayout(); setOpen(isOpen ? null : g.id); }} style={{ marginBottom: 6 }} />
            </View>
            {isOpen && (
              <View style={{ marginTop: 6 }}>
                {g.adds.length === 0 ? <Sub>Nothing added yet.</Sub> : [...g.adds].reverse().map((a) => (
                  <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8 }}>
                    <View style={{ flex: 1 }}><T size={13.5} weight="600">{a.amount >= 0 ? 'Added' : 'Taken out'}</T><Sub>{prettyDate(a.date)}</Sub></View>
                    <Money value={Math.abs(a.amount)} signed={a.amount >= 0 ? 'in' : 'out'} size={14} />
                    <Btn small kind="ghost" icon="close" title="" onPress={() => removeAdd(g, a.id)} style={{ marginLeft: 6 }} />
                  </View>
                ))}
              </View>
            )}
          </Card>
        );
      })}

      <FormSheet visible={edit != null} title={edit === 'new' ? 'New goal' : 'Edit goal'} onClose={() => setEdit(null)}>
        <View>
          <Field label="Goal name" value={name} onChangeText={setName} placeholder="e.g. Goa trip" icon="flag-outline" />
          <Field label="Target amount (₹)" value={target} onChangeText={setTarget} keyboardType="decimal-pad" placeholder="40000" icon="cash" />
          <Overline style={{ marginBottom: 8, marginLeft: 2 }}>Target date (optional)</Overline>
          <View style={{ flexDirection: 'row', marginBottom: 6 }}>
            <Chip label="No date" active={date === ''} onPress={() => setDate('')} />
            <Chip label="Choose a date" icon="calendar" active={date !== ''} onPress={() => { if (!date) { const d = new Date(); d.setMonth(d.getMonth() + 6); setDate(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')); } }} />
          </View>
          {date !== '' && <DateField label="Save by" value={date} onChange={setDate} />}
          <Overline style={{ marginBottom: 8, marginLeft: 2, marginTop: 6 }}>Colour</Overline>
          <View style={{ flexDirection: 'row', marginBottom: 14 }}>
            {GOAL_COLORS.map((x) => (
              <View key={x} style={{ marginRight: 10 }}>
                <Btn small kind={color === x ? 'primary' : 'ghost'} title="" icon={color === x ? 'check' : 'circle'} onPress={() => setColor(x)} style={{ backgroundColor: x, width: 40, paddingHorizontal: 0 }} />
              </View>
            ))}
          </View>
          <Btn title="Save" icon="check" onPress={saveGoal} />
          {edit !== 'new' && edit != null && <Btn title="Delete goal" icon="delete-outline" kind="danger" style={{ marginTop: 10 }} onPress={() => removeGoal(edit)} />}
        </View>
      </FormSheet>
      <FormSheet visible={wEdit != null} title={wEdit === 'new' ? 'New wish' : 'Edit wish'} onClose={() => setWEdit(null)}>
        <View>
          <Field label="What do you want?" value={wName} onChangeText={setWName} placeholder="e.g. Headphones" icon="heart-outline" />
          <Field label="Price (₹)" value={wPrice} onChangeText={setWPrice} keyboardType="decimal-pad" placeholder="4999" icon="cash" />
          <Field label="Note or link (optional)" value={wNote} onChangeText={setWNote} placeholder="Model, shop, link" icon="note-text-outline" />
          <Overline style={{ marginBottom: 8, marginLeft: 2 }}>Priority</Overline>
          <Seg options={['High', 'Medium', 'Low'] as const} value={wPri} onChange={setWPri} style={{ marginBottom: 14 }}
            colors={{ High: priColor('High'), Medium: priColor('Medium'), Low: priColor('Low') }} />
          <Btn title="Save" icon="check" onPress={saveWish} />
          {wEdit !== 'new' && wEdit != null && <Btn title="Remove from list" icon="delete-outline" kind="danger" style={{ marginTop: 10 }} onPress={() => removeWish(wEdit)} />}
        </View>
      </FormSheet>
      <PromptModal visible={money != null} title={money ? (money.sign > 0 ? 'Add to ' : 'Take out of ') + money.goal.name : ''} keyboard="decimal-pad" onSubmit={addMoney} onCancel={() => setMoney(null)} />
    </Screen>
  );
}

import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { label } from '../catstyle';
import { useNav } from '../nav';
import { PromptModal } from '../prompt';
import { useStore } from '../store';
import { TX_TYPES, type TxType } from '../types';
import { Btn, Card, CatBadge, confirm, Field, Icon, Screen, Seg, Sub, T, TYPE_COLOR, useTheme, notice, animateLayout } from '../ui';

type Ask = { title: string; initial: string; onOk: (v: string) => void } | null;

export default function CategoriesScreen() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const [open, setOpen] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<TxType>('Expense');
  const [ask, setAsk] = useState<Ask>(null);
  const prompt = (title: string, initial: string, onOk: (v: string) => void) => setAsk({ title, initial, onOk });

  const mainUsed = (n: string) => s.tx.some((t) => t.main === n) || s.budgets.some((b) => b.category === n) || s.recurring.some((r) => r.main === n);
  const addMain = async () => {
    const n = newName.trim();
    if (!n) return;
    if (s.mains.some((m) => m.name.toLowerCase() === n.toLowerCase())) { notice('Already exists', 'There is already a main category with this name.'); return; }
    await s.setMains([...s.mains, { name: n, type: newType, subs: ['Other'] }]);
    setNewName(''); setOpen(n);
  };

  return (
    <Screen title="Categories" onBack={nav.pop}>
      <Card>
        <T weight="800" size={15} style={{ marginBottom: 10 }}>New main category</T>
        <Field label="Name" icon="shape-plus" value={newName} onChangeText={setNewName} placeholder="e.g. Education" />
        <Seg options={TX_TYPES} value={newType} onChange={setNewType} colors={Object.fromEntries(TX_TYPES.map((t) => [t, TYPE_COLOR(c, t)])) as Record<TxType, string>} />
        <Btn title="Add category" icon="plus" onPress={addMain} style={{ marginTop: 12 }} />
      </Card>
      {TX_TYPES.map((ty) => {
        const list = s.mains.filter((m) => m.type === ty);
        if (!list.length) return null;
        return (
          <View key={ty}>
            <T weight="800" size={13} color={TYPE_COLOR(c, ty)} style={{ marginLeft: 6, marginTop: 8, marginBottom: 8, letterSpacing: 0.6 }}>{ty.toUpperCase()} · {list.length}</T>
            {list.map((m) => (
              <Card key={m.name} pad={12}>
                <Pressable onPress={() => { animateLayout(); setOpen(open === m.name ? null : m.name); }} accessibilityRole="button" accessibilityState={{ expanded: open === m.name }} style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <CatBadge name={m.name} type={m.type} size={40} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <T weight="700" size={15}>{label(m.name)}</T>
                    <Sub numberOfLines={1}>{m.subs.length ? m.subs.join(' · ') : 'No sub categories'}</Sub>
                  </View>
                  <Icon name={open === m.name ? 'chevron-up' : 'chevron-down'} size={22} color={c.faint} />
                </Pressable>
                {open === m.name && (
                  <View style={{ marginTop: 10, paddingTop: 6, borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }}>
                    {m.subs.map((sub) => (
                      <View key={sub} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8 }}>
                        <T style={{ flex: 1 }}>{sub}</T>
                        <Pressable hitSlop={8} onPress={() => prompt('Rename sub category', sub, async (v) => { const n = v.trim(); if (!n || n === sub) return; if (m.subs.some((y) => y !== sub && y.toLowerCase() === n.toLowerCase())) { notice('Already exists', 'There is already a sub category with this name.'); return; } await s.renameSub(m.name, sub, n); })}><View style={{ marginRight: 18 }}><Icon name="pencil-outline" size={19} color={c.primary} /></View></Pressable>
                        <Pressable hitSlop={8} onPress={() => {
                          const n = s.tx.filter((t) => t.main === m.name && t.sub === sub).length;
                          const r = s.recurring.filter((x) => x.main === m.name && x.sub === sub).length;
                          if (n + r > 0) { notice('In use', (n ? n + ' entries' : '') + (n && r ? ' and ' : '') + (r ? r + ' recurring items' : '') + ' use this sub category. Rename it instead.'); return; }
                          confirm('Delete sub category?', sub, () => s.setMains(s.mains.map((x) => (x.name === m.name ? { ...x, subs: x.subs.filter((y) => y !== sub) } : x))));
                        }}><Icon name="trash-can-outline" size={19} color={c.red} /></Pressable>
                      </View>
                    ))}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>
                      <Btn small kind="ghost" icon="plus" title="Sub category" style={{ marginRight: 8 }} onPress={() => prompt('New sub category in ' + m.name, '', async (v) => { const n = v.trim(); if (n && !m.subs.some((y) => y.toLowerCase() === n.toLowerCase())) await s.setMains(s.mains.map((x) => (x.name === m.name ? { ...x, subs: [...x.subs, n] } : x))); })} />
                      <Btn small kind="ghost" icon="pencil-outline" title="Rename" style={{ marginRight: 8 }} onPress={() => prompt('Rename ' + m.name, m.name, async (v) => { const n = v.trim(); if (!n || n === m.name) return; if (s.mains.some((x) => x.name !== m.name && x.name.toLowerCase() === n.toLowerCase())) { notice('Already exists', 'There is already a main category with this name.'); return; } await s.renameMain(m.name, n); })} />
                      <Btn small kind="danger" icon="trash-can-outline" title="Delete" onPress={() => {
                        if (mainUsed(m.name)) { notice('In use', 'Entries, budgets or recurring items use this category. Rename it instead.'); return; }
                        confirm('Delete category?', m.name, () => s.setMains(s.mains.filter((x) => x.name !== m.name)));
                      }} />
                    </View>
                  </View>
                )}
              </Card>
            ))}
          </View>
        );
      })}
      <PromptModal visible={ask != null} title={ask?.title ?? ''} initial={ask?.initial ?? ''} onCancel={() => setAsk(null)} onSubmit={(v) => { const a = ask; setAsk(null); a?.onOk(v); }} />
    </Screen>
  );
}

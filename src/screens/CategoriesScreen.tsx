import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useNav } from '../nav';
import { PromptModal } from '../prompt';
import { useStore } from '../store';
import { TX_TYPES, type TxType } from '../types';
import { Btn, Card, confirm, Field, Screen, Seg, Sub, T, useTheme } from '../ui';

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
    if (s.mains.some((m) => m.name.toLowerCase() === n.toLowerCase())) { Alert.alert('Already exists', 'There is already a main category with this name.'); return; }
    await s.setMains([...s.mains, { name: n, type: newType, subs: ['Other'] }]);
    setNewName(''); setOpen(n);
  };
  const colorOf = (t: TxType) => (t === 'Income' ? c.green : t === 'Investment' ? c.purple : t === 'Transfer' ? c.amber : c.red);

  return (
    <Screen title="Categories" onBack={nav.pop}>
      <Card>
        <T bold style={{ marginBottom: 8 }}>New main category</T>
        <Field label="Name" value={newName} onChangeText={setNewName} placeholder="e.g. Education" />
        <Seg options={TX_TYPES} value={newType} onChange={setNewType} />
        <Btn title="Add" onPress={addMain} style={{ marginTop: 10 }} />
      </Card>
      {TX_TYPES.map((ty) => {
        const list = s.mains.filter((m) => m.type === ty);
        if (!list.length) return null;
        return (
          <View key={ty}>
            <T bold color={colorOf(ty)} style={{ marginVertical: 6 }}>{ty.toUpperCase()}</T>
            {list.map((m) => (
              <Card key={m.name} style={{ paddingVertical: 10 }}>
                <Pressable onPress={() => setOpen(open === m.name ? null : m.name)} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T bold>{m.name}</T>
                  <Sub>{m.subs.length} sub · {open === m.name ? '▲' : '▼'}</Sub>
                </Pressable>
                {open === m.name && (
                  <View style={{ marginTop: 8 }}>
                    {m.subs.map((sub) => (
                      <View key={sub} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 5 }}>
                        <T style={{ flex: 1 }}>{sub}</T>
                        <Pressable hitSlop={8} onPress={() => prompt('Rename sub category', sub, async (v) => { const n = v.trim(); if (!n || n === sub) return; if (m.subs.some((y) => y !== sub && y.toLowerCase() === n.toLowerCase())) { Alert.alert('Already exists', 'There is already a sub category with this name.'); return; } await s.renameSub(m.name, sub, n); })}><Sub style={{ color: c.primary, marginRight: 16 }}>Rename</Sub></Pressable>
                        <Pressable hitSlop={8} onPress={() => {
                          const n = s.tx.filter((t) => t.main === m.name && t.sub === sub).length;
                          const r = s.recurring.filter((x) => x.main === m.name && x.sub === sub).length;
                          if (n + r > 0) { Alert.alert('In use', (n ? n + ' entries' : '') + (n && r ? ' and ' : '') + (r ? r + ' recurring items' : '') + ' use this sub category. Rename it instead.'); return; }
                          confirm('Delete sub category?', sub, () => s.setMains(s.mains.map((x) => (x.name === m.name ? { ...x, subs: x.subs.filter((y) => y !== sub) } : x))));
                        }}><Sub style={{ color: c.red }}>Delete</Sub></Pressable>
                      </View>
                    ))}
                    <View style={{ flexDirection: 'row', marginTop: 8 }}>
                      <Btn small kind="ghost" title="+ Sub category" style={{ marginRight: 8 }} onPress={() => prompt('New sub category in ' + m.name, '', async (v) => { const n = v.trim(); if (n && !m.subs.some((y) => y.toLowerCase() === n.toLowerCase())) await s.setMains(s.mains.map((x) => (x.name === m.name ? { ...x, subs: [...x.subs, n] } : x))); })} />
                      <Btn small kind="ghost" title="Rename" style={{ marginRight: 8 }} onPress={() => prompt('Rename ' + m.name, m.name, async (v) => { const n = v.trim(); if (!n || n === m.name) return; if (s.mains.some((x) => x.name !== m.name && x.name.toLowerCase() === n.toLowerCase())) { Alert.alert('Already exists', 'There is already a main category with this name.'); return; } await s.renameMain(m.name, n); })} />
                      <Btn small kind="danger" title="Delete" onPress={() => {
                        if (mainUsed(m.name)) { Alert.alert('In use', 'Entries, budgets or recurring items use this category. Rename it instead.'); return; }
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

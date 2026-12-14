import React from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { todayYmd, fmtAmt } from '../format';
import { tap } from '../haptics';
import { useStore } from '../store';
import type { Recurring } from '../types';
import { Chip, Sub, toast } from '../ui';

/** Where the user wants the shortcuts: Settings → Quick add. Default is Home. */
export type ChipsWhere = 'off' | 'add' | 'home' | 'both';
export const chipsSetting = (v: string | undefined): ChipsWhere => (v === 'off' || v === 'add' || v === 'both' || v === 'home' ? v : 'home');

/** Saved recurring entries as one-tap chips. `onPick` decides what a tap does on that screen. */
export function QuickChips({ where, onPick, style }: { where: 'add' | 'home'; onPick: (r: Recurring) => void; style?: StyleProp<ViewStyle> }) {
  const s = useStore();
  const mode = chipsSetting(s.meta.chips);
  if (!(mode === 'both' || mode === where) || s.recurring.length === 0) return null;
  return (
    <View style={style}>
      <Sub style={{ marginBottom: 6, marginLeft: 2 }}>Quick add</Sub>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingRight: 8 }}>
        {s.recurring.map((r) => <Chip key={r.id} icon="flash-outline" label={r.name + ' · ₹' + fmtAmt(r.amount)} onPress={() => { tap(); onPick(r); }} />)}
      </ScrollView>
    </View>
  );
}

/** Adds a saved item as an entry dated today (Home chips). */
export function useAddFromRecurring() {
  const s = useStore();
  return async (r: Recurring) => {
    await s.addTx({ date: todayYmd(), main: r.main, sub: r.sub, description: r.description, amount: r.amount, payment: r.payment, notes: 'Recurring: ' + r.name, share: 0, splitWith: '', repaid: 0, account: r.account, toAccount: r.toAccount });
    toast('Added · ' + r.name);
  };
}

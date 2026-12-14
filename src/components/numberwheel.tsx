import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { tap } from '../haptics';
import { PressableScale, T, useTheme } from '../ui';

const ITEM = 46;
const SHOWN = 3; // rows visible: the chosen one and one above and below

/** A vertical number wheel: scroll up or down and it snaps to a whole number. */
export function NumberWheel({ value, onChange, min = 1, max = 30, unit = 'days' }: { value: number; onChange: (n: number) => void; min?: number; max?: number; unit?: string }) {
  const { c } = useTheme();
  const ref = useRef<{ scrollTo: (o: { y: number; animated?: boolean }) => void } | null>(null);
  const [live, setLive] = useState(value);
  const last = useRef(value);
  const nums = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const at = (y: number) => clamp(min + Math.round(y / ITEM));

  useEffect(() => { const t = setTimeout(() => ref.current?.scrollTo({ y: (clamp(value) - min) * ITEM, animated: false }), 0); return () => clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const n = at(e.nativeEvent.contentOffset.y);
    if (n !== last.current) { last.current = n; setLive(n); tap(); }
  };
  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => { const n = at(e.nativeEvent.contentOffset.y); setLive(n); if (n !== value) onChange(n); };
  const go = (n: number) => { ref.current?.scrollTo({ y: (clamp(n) - min) * ITEM, animated: true }); setLive(clamp(n)); onChange(clamp(n)); };

  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ height: ITEM * SHOWN, width: 150 }}
        accessible accessibilityRole="adjustable" accessibilityLabel={'Every ' + value + ' ' + unit} accessibilityValue={{ min, max, now: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => go(value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}>
        <View pointerEvents="none" style={{ position: 'absolute', top: ITEM, left: 0, right: 0, height: ITEM, borderRadius: 14, backgroundColor: c.primary + '1A', borderWidth: 1.5, borderColor: c.primary + '55' }} />
        <ScrollView ref={ref as never} nestedScrollEnabled showsVerticalScrollIndicator={false} snapToInterval={ITEM} decelerationRate="fast" scrollEventThrottle={16}
          onScroll={onScroll} onMomentumScrollEnd={settle} onScrollEndDrag={settle} contentContainerStyle={{ paddingVertical: ITEM }}>
          {nums.map((n) => {
            const d = Math.abs(n - live);
            return (
              <PressableScale key={n} scaleTo={0.96} onPress={() => go(n)} style={{ height: ITEM, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }}>
                <T size={d === 0 ? 24 : 18} weight={d === 0 ? '800' : '600'} color={d === 0 ? c.primary : c.faint} style={{ opacity: d === 0 ? 1 : d === 1 ? 0.7 : 0.35 }}>{n}</T>
                {d === 0 && <T size={14} weight="700" color={c.primary} style={{ marginLeft: 6 }}>{n === 1 ? unit.replace(/s$/, '') : unit}</T>}
              </PressableScale>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

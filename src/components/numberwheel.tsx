import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { tap } from '../haptics';
import { PressableScale, T, useTheme } from '../ui';

const ITEM = 46;
const SHOWN = 3; // rows visible: the chosen one and one above and below

/** A vertical number wheel: scroll up or down and it snaps to a whole number. `format` changes how a number is shown (05 for minutes). */
export function NumberWheel({ value, onChange, min = 1, max = 30, unit = 'days', width = 150, format, label, onLive }: { value: number; onChange: (n: number) => void; min?: number; max?: number; unit?: string; width?: number; format?: (n: number) => string; label?: string; onLive?: (n: number) => void }) {
  const { c } = useTheme();
  const ref = useRef<{ scrollTo: (o: { y: number; animated?: boolean }) => void } | null>(null);
  const [live, setLive] = useState(value);
  const last = useRef(value);
  const nums = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const at = (y: number) => clamp(min + Math.round(y / ITEM));

  const toValue = () => ref.current?.scrollTo({ y: (clamp(value) - min) * ITEM, animated: false });
  const placed = useRef(false);
  useEffect(() => { const t = setTimeout(toValue, 0); return () => clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const target = useRef<number | null>(null); // a tapped number the wheel is still gliding to; the ones it passes do not count
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const n = at(e.nativeEvent.contentOffset.y);
    if (target.current != null) { if (n !== target.current) return; target.current = null; }
    if (n !== last.current) { last.current = n; setLive(n); onLive?.(n); tap(); }
  };
  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => { const n = at(e.nativeEvent.contentOffset.y); setLive(n); if (n !== value) onChange(n); };
  const go = (n: number) => { if (clamp(n) !== last.current) target.current = clamp(n); ref.current?.scrollTo({ y: (clamp(n) - min) * ITEM, animated: true }); setLive(clamp(n)); onChange(clamp(n)); };

  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ height: ITEM * SHOWN, width }}
        accessible accessibilityRole="adjustable" accessibilityLabel={label ?? 'Every ' + value + ' ' + unit} accessibilityValue={{ min, max, now: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => go(value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}>
        <View pointerEvents="none" style={{ position: 'absolute', top: ITEM, left: 0, right: 0, height: ITEM, borderRadius: 14, backgroundColor: c.primary + '1A', borderWidth: 1.5, borderColor: c.primary + '55' }} />
        <ScrollView ref={ref as never} nestedScrollEnabled showsVerticalScrollIndicator={false} snapToInterval={ITEM} decelerationRate="fast" scrollEventThrottle={16}
          // inside a sheet the numbers can be laid out after the first scroll, so place it again once they have a height
          onContentSizeChange={() => { if (!placed.current) { placed.current = true; toValue(); } }}
          onScrollBeginDrag={() => { target.current = null; }}
          onScroll={onScroll} onMomentumScrollEnd={settle} onScrollEndDrag={settle} contentContainerStyle={{ paddingVertical: ITEM }}>
          {nums.map((n) => {
            const d = Math.abs(n - live);
            return (
              <PressableScale key={n} scaleTo={0.96} onPress={() => go(n)} style={{ height: ITEM, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }}>
                <T size={d === 0 ? 24 : 18} weight={d === 0 ? '800' : '600'} color={d === 0 ? c.primary : c.faint} style={{ opacity: d === 0 ? 1 : d === 1 ? 0.7 : 0.35 }}>{format ? format(n) : n}</T>
                {d === 0 && unit !== '' && <T size={14} weight="700" color={c.primary} style={{ marginLeft: 6 }}>{n === 1 ? unit.replace(/s$/, '') : unit}</T>}
              </PressableScale>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

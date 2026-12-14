import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EASE_IN, run } from './anim';

interface Snack { id: number; message: string; action?: string; onAction?: () => void }
let show: ((s: Snack) => void) | null = null;
let counter = 0;
const LIFETIME = 5000;

/** Small message that slides up from the bottom, with an optional button (e.g. Undo). A newer message replaces the old one. */
export function snack(message: string, action?: string, onAction?: () => void) {
  show?.({ id: ++counter, message, action, onAction });
}

/** Mount once near the top of the app. */
export function SnackbarHost() {
  const insets = useSafeAreaInsets();
  const [s, setS] = useState<Snack | null>(null);
  const slide = useRef(new Animated.Value(0)).current;
  const bar = useRef(new Animated.Value(1)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = () => {
    if (timer.current) clearTimeout(timer.current);
    run(slide, 0, Animated.timing(slide, { toValue: 0, duration: 200, easing: EASE_IN, useNativeDriver: true }), (finished) => { if (finished) setS(null); });
  };
  useEffect(() => {
    show = (x) => setS(x);
    return () => { show = null; if (timer.current) clearTimeout(timer.current); };
  }, []);
  useEffect(() => {
    if (!s) return;
    slide.setValue(0);
    bar.setValue(1);
    run(slide, 1, Animated.spring(slide, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 7 }));
    Animated.timing(bar, { toValue: 0, duration: LIFETIME, easing: (t) => t, useNativeDriver: false }).start();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(hide, LIFETIME);
  }, [s?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!s) return null;
  return (
    <Animated.View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 92, opacity: slide, transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }, { scale: slide.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }], zIndex: 50, elevation: 24 }}>
      <View style={{ backgroundColor: '#23262F', borderRadius: 16, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 8, paddingVertical: 6, minHeight: 52 }}>
          <Text style={{ flex: 1, color: '#FFFFFF', fontSize: 14.5, fontWeight: '600' }} numberOfLines={2}>{s.message}</Text>
          {s.action && (
            <Pressable onPress={() => { const f = s.onAction; hide(); f?.(); }} hitSlop={8} accessibilityRole="button" style={{ paddingHorizontal: 14, paddingVertical: 12 }}>
              <Text style={{ color: '#8FB4FF', fontSize: 14.5, fontWeight: '800', letterSpacing: 0.3 }}>{s.action.toUpperCase()}</Text>
            </Pressable>
          )}
        </View>
        <Animated.View style={{ height: 3, backgroundColor: '#8FB4FF', opacity: 0.55, width: bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
      </View>
    </Animated.View>
  );
}

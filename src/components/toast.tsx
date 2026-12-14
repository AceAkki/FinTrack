import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EASE_IN, reduceMotion } from './anim';
import { Icon, T, useTheme } from '../ui';

/* A short confirmation that slides up above the tab bar and goes away by itself ("Saved", "Deleted").
   For news the user only needs to see, never for questions: those stay dialogs. */

type Msg = { id: number; text: string; icon: string };
let show: ((m: Msg) => void) | null = null;
let seq = 0;

export function toast(text: string, icon = 'check-circle') {
  show?.({ id: ++seq, text, icon });
}

export function ToastHost() {
  const { c, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const [msg, setMsg] = useState<Msg | null>(null);
  const p = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    show = (m) => {
      setMsg(m);
      AccessibilityInfo.announceForAccessibility?.(m.text);
      if (timer.current) clearTimeout(timer.current);
      p.stopAnimation();
      if (reduceMotion()) p.setValue(1);
      else { p.setValue(0); Animated.spring(p, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 7 }).start(); }
      timer.current = setTimeout(() => {
        const hide = () => setMsg((cur) => (cur?.id === m.id ? null : cur));
        if (reduceMotion()) hide();
        else Animated.timing(p, { toValue: 0, duration: 180, easing: EASE_IN, useNativeDriver: true }).start(({ finished }) => finished && hide());
      }, 1700);
    };
    return () => { show = null; if (timer.current) clearTimeout(timer.current); };
  }, [p]);

  if (!msg) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 96, alignItems: 'center' }}>
      <Animated.View accessibilityLiveRegion="polite" style={{
        flexDirection: 'row', alignItems: 'center', paddingVertical: 11, paddingHorizontal: 16, borderRadius: 18, maxWidth: '86%',
        backgroundColor: dark ? c.raised : '#1B1F3B', borderWidth: dark ? 0.5 : 0, borderColor: c.border,
        shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8,
        opacity: p.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1] }),
        transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }, { scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }],
      }}>
        <Icon name={msg.icon} size={19} color={dark ? c.green : '#63E6BE'} />
        <T weight="700" size={14} color="#FFFFFF" numberOfLines={2} style={{ marginLeft: 9, flexShrink: 1 }}>{msg.text}</T>
      </Animated.View>
    </View>
  );
}

import React, { useEffect, useRef } from 'react';
import { Animated, Pressable } from 'react-native';
import { tap } from '../haptics';
import { useTheme } from '../ui';

/** On/off switch drawn by the app (replaces the phone's own Switch): the thumb slides and the track changes colour. */
export function Toggle({ value, onValueChange, disabled }: { value: boolean; onValueChange: (v: boolean) => void; disabled?: boolean }) {
  const { c } = useTheme();
  const p = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => { Animated.spring(p, { toValue: value ? 1 : 0, useNativeDriver: false, speed: 18, bounciness: 7 }).start(); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Pressable onPress={() => { if (disabled) return; tap(); onValueChange(!value); }} hitSlop={8} accessibilityRole="switch" accessibilityState={{ checked: value, disabled }}>
      <Animated.View style={{ width: 52, height: 32, borderRadius: 16, padding: 3, justifyContent: 'center', opacity: disabled ? 0.5 : 1, backgroundColor: p.interpolate({ inputRange: [0, 1], outputRange: [c.border, c.primary] }) }}>
        <Animated.View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 2, transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }] }} />
      </Animated.View>
    </Pressable>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, LayoutAnimation, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

/* Shared motion for the whole app. Everything uses React Native's built-in Animated, so no extra package
   or native setup is needed. Keep durations short: the app should feel quick, not floaty. */

export const EASE_OUT = Easing.out(Easing.cubic);
export const EASE_IN = Easing.in(Easing.cubic);

/** Animate the next layout change (a row removed, a list filtered). Safe to call anywhere. */
export function animateLayout() {
  try { LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity')); } catch { /* not supported: just snap */ }
}

const APressable = Animated.createAnimatedComponent(Pressable);

/** Pressable that shrinks slightly while pressed and springs back. Layout props in `style` work as on Pressable. */
export function PressableScale({ children, style, scaleTo = 0.96, onPressIn, onPressOut, ...rest }: Omit<PressableProps, 'style' | 'children'> & { children?: React.ReactNode; style?: StyleProp<ViewStyle>; scaleTo?: number }) {
  const sc = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(sc, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 5 }).start();
  return (
    <APressable {...rest} onPressIn={(e) => { to(scaleTo); onPressIn?.(e); }} onPressOut={(e) => { to(1); onPressOut?.(e); }} style={[style, { transform: [{ scale: sc }] }]}>
      {children}
    </APressable>
  );
}

/** Fades and rises into place when it first appears. `delay` lets a list stagger its rows. */
export function FadeIn({ children, delay = 0, y = 12, duration = 340, style }: { children?: React.ReactNode; delay?: number; y?: number; duration?: number; style?: StyleProp<ViewStyle> }) {
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(p, { toValue: 1, duration, delay, easing: EASE_OUT, useNativeDriver: true }).start(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <Animated.View style={[style, { opacity: p, transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [y, 0] }) }] }]}>{children}</Animated.View>;
}
/** Delay for the n-th row of a list: the first few rows cascade, later ones appear at once. */
export const stagger = (i: number, step = 45, max = 8) => Math.min(Math.max(0, i), max) * step;

/** Grows from a smaller size while fading in (charts, hero cards). */
export function PopIn({ children, delay = 0, style }: { children?: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.spring(p, { toValue: 1, delay, useNativeDriver: true, speed: 10, bounciness: 6 }).start(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <Animated.View style={[style, { opacity: p.interpolate({ inputRange: [0, 0.6], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }] }]}>{children}</Animated.View>;
}

/** A number that rolls from its old value to the new one. */
export function useCountUp(target: number, duration = 700): number {
  const val = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = val.addListener(({ value }) => setShown(value));
    return () => val.removeListener(id);
  }, [val]);
  useEffect(() => {
    Animated.timing(val, { toValue: target, duration, easing: EASE_OUT, useNativeDriver: false }).start();
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps
  return shown;
}

/** An Animated.Value that eases to `target` (bars growing, progress filling). Layout properties cannot use the native driver. */
export function useGrow(target: number, delay = 0, duration = 650): Animated.Value {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: target, duration, delay, easing: EASE_OUT, useNativeDriver: false }).start(); }, [target]); // eslint-disable-line react-hooks/exhaustive-deps
  return v;
}

/** Opening and closing for overlays: keep it mounted until the closing animation has finished. p goes 0 → 1. */
export function useModalAnim(visible: boolean, openMs = 300, closeMs = 200) {
  const [mounted, setMounted] = useState(visible);
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(p, { toValue: 1, duration: openMs, easing: EASE_OUT, useNativeDriver: true }).start();
    } else {
      Animated.timing(p, { toValue: 0, duration: closeMs, easing: EASE_IN, useNativeDriver: true }).start(({ finished }) => { if (finished) setMounted(false); });
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  return { mounted, p };
}

/** A screen pushed on top of the tabs. Slides in; when `leaving` turns true it slides out and then calls onLeft. */
export function SlideLayer({ leaving, onLeft, from = 'right', hidden, children }: { leaving?: boolean; onLeft?: () => void; from?: 'right' | 'bottom'; hidden?: boolean; children?: React.ReactNode }) {
  const p = useRef(new Animated.Value(0)).current;
  const done = useRef(onLeft); done.current = onLeft;
  useEffect(() => { Animated.timing(p, { toValue: 1, duration: 300, easing: EASE_OUT, useNativeDriver: true }).start(); }, [p]);
  useEffect(() => {
    if (leaving) Animated.timing(p, { toValue: 0, duration: 220, easing: EASE_IN, useNativeDriver: true }).start(({ finished }) => { if (finished) done.current?.(); });
  }, [leaving, p]);
  const t = from === 'bottom'
    ? { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [70, 0] }) }
    : { translateX: p.interpolate({ inputRange: [0, 1], outputRange: [56, 0] }) };
  return <Animated.View style={[StyleSheet.absoluteFill, { opacity: p, display: hidden ? 'none' : 'flex', transform: [t] }]}>{children}</Animated.View>;
}

/** One of the main tabs: hidden when not active, fades and rises in each time it becomes active. */
export function TabLayer({ active, children }: { active: boolean; children?: React.ReactNode }) {
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) return;
    p.setValue(0);
    Animated.timing(p, { toValue: 1, duration: 260, easing: EASE_OUT, useNativeDriver: true }).start();
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={{ flex: 1, display: active ? 'flex' : 'none' }}>
      <Animated.View style={{ flex: 1, opacity: p, transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>{children}</Animated.View>
    </View>
  );
}

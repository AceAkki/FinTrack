import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, LayoutAnimation, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

/* Shared motion for the whole app. Everything uses React Native's built-in Animated, so no extra package
   or native setup is needed. Keep durations short: the app should feel quick, not floaty. */

export const EASE_OUT = Easing.out(Easing.cubic);
export const EASE_IN = Easing.in(Easing.cubic);

/* Respect the phone's "Remove animations" / reduce-motion setting: everything below then jumps straight
   to its end state. Checked once at start and kept up to date while the app runs. */
let reduced = false;
AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { reduced = !!v; }).catch(() => {});
AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => { reduced = !!v; });
export const reduceMotion = () => reduced;
/** Run an animation, or jump to its end when reduce-motion is on. */
function run(v: Animated.Value, to: number, anim: Animated.CompositeAnimation, done?: (finished: boolean) => void) {
  if (reduced) { v.setValue(to); done?.(true); return; }
  anim.start(({ finished }) => done?.(finished));
}

/** Animate the next layout change (a row removed, a list filtered). Safe to call anywhere. */
export function animateLayout() {
  if (reduced) return;
  try { LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity')); } catch { /* not supported: just snap */ }
}

const APressable = Animated.createAnimatedComponent(Pressable);

/** Pressable that shrinks slightly while pressed and springs back. Layout props in `style` work as on Pressable. */
export function PressableScale({ children, style, scaleTo = 0.96, onPressIn, onPressOut, ...rest }: Omit<PressableProps, 'style' | 'children'> & { children?: React.ReactNode; style?: StyleProp<ViewStyle>; scaleTo?: number }) {
  const sc = useRef(new Animated.Value(1)).current;
  const to = (v: number) => run(sc, v, Animated.spring(sc, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 5 }));
  return (
    <APressable {...rest} onPressIn={(e) => { to(scaleTo); onPressIn?.(e); }} onPressOut={(e) => { to(1); onPressOut?.(e); }} style={[style, { transform: [{ scale: sc }] }]}>
      {children}
    </APressable>
  );
}

/** Fades and rises into place when it first appears. `delay` lets a list stagger its rows. */
export function FadeIn({ children, delay = 0, y = 12, duration = 340, style }: { children?: React.ReactNode; delay?: number; y?: number; duration?: number; style?: StyleProp<ViewStyle> }) {
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => { run(p, 1, Animated.timing(p, { toValue: 1, duration, delay, easing: EASE_OUT, useNativeDriver: true })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <Animated.View style={[style, { opacity: p, transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [y, 0] }) }] }]}>{children}</Animated.View>;
}
/** Delay for the n-th row of a list: the first few rows cascade, later ones appear at once. */
export const stagger = (i: number, step = 45, max = 8) => Math.min(Math.max(0, i), max) * step;

/** Grows from a smaller size while fading in (charts, hero cards). */
export function PopIn({ children, delay = 0, style }: { children?: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => { run(p, 1, Animated.spring(p, { toValue: 1, delay, useNativeDriver: true, speed: 10, bounciness: 6 })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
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
    run(val, target, Animated.timing(val, { toValue: target, duration, easing: EASE_OUT, useNativeDriver: false }));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps
  return shown;
}

/** An Animated.Value that eases to `target` (bars growing, progress filling). Layout properties cannot use the native driver. */
export function useGrow(target: number, delay = 0, duration = 650): Animated.Value {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { run(v, target, Animated.timing(v, { toValue: target, duration, delay, easing: EASE_OUT, useNativeDriver: false })); }, [target]); // eslint-disable-line react-hooks/exhaustive-deps
  return v;
}

/** Opening and closing for overlays: keep it mounted until the closing animation has finished. p goes 0 → 1. */
export function useModalAnim(visible: boolean, openMs = 300, closeMs = 200) {
  const [mounted, setMounted] = useState(visible);
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (visible) {
      setMounted(true);
      run(p, 1, Animated.timing(p, { toValue: 1, duration: openMs, easing: EASE_OUT, useNativeDriver: true }));
    } else {
      run(p, 0, Animated.timing(p, { toValue: 0, duration: closeMs, easing: EASE_IN, useNativeDriver: true }), (finished) => { if (finished) setMounted(false); });
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  return { mounted, p };
}

/** A screen pushed on top of the tabs. Slides in; when `leaving` turns true it slides out and then calls onLeft. */
export function SlideLayer({ leaving, onLeft, from = 'right', hidden, children }: { leaving?: boolean; onLeft?: () => void; from?: 'right' | 'bottom'; hidden?: boolean; children?: React.ReactNode }) {
  const p = useRef(new Animated.Value(0)).current;
  const done = useRef(onLeft); done.current = onLeft;
  useEffect(() => { run(p, 1, Animated.timing(p, { toValue: 1, duration: 300, easing: EASE_OUT, useNativeDriver: true })); }, [p]);
  useEffect(() => {
    if (leaving) run(p, 0, Animated.timing(p, { toValue: 0, duration: 220, easing: EASE_IN, useNativeDriver: true }), (finished) => { if (finished) done.current?.(); });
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
    run(p, 1, Animated.timing(p, { toValue: 1, duration: 260, easing: EASE_OUT, useNativeDriver: true }));
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={{ flex: 1, display: active ? 'flex' : 'none' }}>
      <Animated.View style={{ flex: 1, opacity: p, transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>{children}</Animated.View>
    </View>
  );
}

/**
 * Content that changes with a key (the month on Home): slides in from the side the user moved towards,
 * so stepping to the next month feels like turning a page. No animation on first show.
 */
export function SwapIn({ k, children, style }: { k: number; children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const p = useRef(new Animated.Value(1)).current;
  const prev = useRef(k);
  const [dir, setDir] = useState(1);
  useEffect(() => {
    if (prev.current === k) return;
    setDir(k > prev.current ? 1 : -1);
    prev.current = k;
    p.setValue(0);
    run(p, 1, Animated.timing(p, { toValue: 1, duration: 260, easing: EASE_OUT, useNativeDriver: true }));
  }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View style={[style, { opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }), transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [dir * 32, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** 0 → 1 over `duration`, restarted whenever `key` changes. A plain number, for drawing (the donut sweep). */
export function useSweep(key: string, duration = 750): number {
  const v = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(reduced ? 1 : 0);
  useEffect(() => {
    const id = v.addListener(({ value }) => setShown(value));
    return () => v.removeListener(id);
  }, [v]);
  useEffect(() => {
    v.setValue(0);
    run(v, 1, Animated.timing(v, { toValue: 1, duration, easing: Easing.out(Easing.quad), useNativeDriver: false }));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return shown;
}

/** A quick side-to-side shake, for a field the user must fix. Returns the style and the trigger. */
export function useShake() {
  const x = useRef(new Animated.Value(0)).current;
  const shake = () => {
    if (reduced) return;
    x.setValue(0);
    Animated.sequence([10, -9, 7, -5, 3, 0].map((to) => Animated.timing(x, { toValue: to, duration: 45, useNativeDriver: true }))).start();
  };
  return { style: { transform: [{ translateX: x }] }, shake };
}

/** Springs a little larger and back each time `on` turns true (a picked category). */
export function Pop({ on, children, style }: { on: boolean; children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const sc = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!on || reduced) return;
    sc.setValue(0.82);
    Animated.spring(sc, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 14 }).start();
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Animated.View style={[style, { transform: [{ scale: sc }] }]}>{children}</Animated.View>;
}

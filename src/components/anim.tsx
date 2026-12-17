import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon as UIIcon } from '../ui';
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
export function run(v: Animated.Value, to: number, anim: Animated.CompositeAnimation, done?: (finished: boolean) => void) {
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
  const first = useRef(true);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = val.addListener(({ value }) => setShown(value));
    return () => val.removeListener(id);
  }, [val]);
  useEffect(() => {
    // the first count is the entrance; a later change (another month) only ticks quickly from the old number
    const d = first.current ? duration : 260;
    first.current = false;
    run(val, target, Animated.timing(val, { toValue: target, duration: d, easing: EASE_OUT, useNativeDriver: false }));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps
  return shown;
}

/** An Animated.Value that eases to `target` (bars growing, progress filling). Layout properties cannot use the native driver. */
export function useGrow(target: number, delay = 0, duration = 650): Animated.Value {
  const v = useRef(new Animated.Value(0)).current;
  const first = useRef(true);
  useEffect(() => {
    const later = !first.current;
    first.current = false;
    run(v, target, Animated.timing(v, { toValue: target, duration: later ? 260 : duration, delay: later ? 0 : delay, easing: EASE_OUT, useNativeDriver: false }));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps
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
  const wasLeaving = useRef(false);
  useEffect(() => {
    if (leaving) {
      wasLeaving.current = true;
      run(p, 0, Animated.timing(p, { toValue: 0, duration: 220, easing: EASE_IN, useNativeDriver: true }), (finished) => { if (finished) done.current?.(); });
    } else if (wasLeaving.current) {
      // the user opened another screen before this one finished closing; the layer now holds the new
      // screen, so slide it in again instead of leaving it half faded
      wasLeaving.current = false;
      p.stopAnimation();
      p.setValue(0);
      run(p, 1, Animated.timing(p, { toValue: 1, duration: 300, easing: EASE_OUT, useNativeDriver: true }));
    }
  }, [leaving, p]);
  const t = from === 'bottom'
    ? { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [70, 0] }) }
    : { translateX: p.interpolate({ inputRange: [0, 1], outputRange: [56, 0] }) };
  return <Animated.View style={[StyleSheet.absoluteFill, { opacity: p, display: hidden ? 'none' : 'flex', transform: [t] }]}>{children}</Animated.View>;
}

/** One of the main tabs: hidden when not active, fades and rises in each time it becomes active. */
export function TabLayer({ active, children }: { active: boolean; children?: React.ReactNode }) {
  const p = useRef(new Animated.Value(0)).current;
  // Reset while hidden and animate before paint: otherwise a tab you come back to shows fully for a
  // frame, then blinks out and fades in.
  useLayoutEffect(() => {
    p.stopAnimation();
    if (!active) { p.setValue(0); return; }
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
  const dir = useRef(1);
  if (prev.current !== k) dir.current = k > prev.current ? 1 : -1;
  // a layout effect runs before the new month is painted, so it never flashes in fully first
  useLayoutEffect(() => {
    if (prev.current === k) return;
    prev.current = k;
    p.setValue(0);
    run(p, 1, Animated.timing(p, { toValue: 1, duration: 180, easing: EASE_OUT, useNativeDriver: true }));
  }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  // the new month is readable from the first frame: a short nudge from the side, not a fade from nearly invisible
  return (
    <Animated.View style={[style, { opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0.65, 1] }), transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [dir.current * 14, 0] }) }] }]}>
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
  // before paint: new numbers start from an empty ring instead of showing the full ring for a frame
  useLayoutEffect(() => {
    v.stopAnimation();
    v.setValue(0);
    if (!reduced) setShown(0);
    run(v, 1, Animated.timing(v, { toValue: 1, duration, easing: Easing.out(Easing.quad), useNativeDriver: false }));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return shown;
}

/** 0 → 1 on the phone's UI thread (transform only, so no layout work per frame). Restarts from 0 whenever `key` changes: bars regrow, fills refill. */
export function useReveal(key: unknown, delay = 0, duration = 650): Animated.Value {
  const v = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const first = useRef(true);
  // before paint, so new bars never show at full size for a frame first. The first reveal grows from empty;
  // a later change (another month) settles quickly from most of the way there, so nothing looks like it is loading.
  useLayoutEffect(() => {
    const later = !first.current;
    first.current = false;
    v.stopAnimation();
    v.setValue(later ? 0.7 : 0);
    run(v, 1, Animated.timing(v, { toValue: 1, duration: later ? 200 : duration, delay: later ? 0 : delay, easing: EASE_OUT, useNativeDriver: true }));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return v;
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

/** Chevron that turns upside down while `open` is true. */
export function Chevron({ open, size = 22, color }: { open: boolean; size?: number; color: string }) {
  const p = useRef(new Animated.Value(open ? 1 : 0)).current;
  useEffect(() => { run(p, open ? 1 : 0, Animated.timing(p, { toValue: open ? 1 : 0, duration: 200, easing: EASE_OUT, useNativeDriver: true })); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Animated.View style={{ transform: [{ rotate: p.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }}><UIIcon name="chevron-down" size={size} color={color} /></Animated.View>;
}

/** A colour that eases to its new value instead of jumping (the amount when Expense / Income changes). */
export function useColorEase(color: string) {
  const from = useRef(color);
  const to = useRef(color);
  const p = useRef(new Animated.Value(1)).current;
  const [, force] = useState(0);
  useEffect(() => {
    if (to.current === color) return;
    from.current = to.current; to.current = color;
    p.setValue(0); force((n) => n + 1);
    run(p, 1, Animated.timing(p, { toValue: 1, duration: 260, easing: EASE_OUT, useNativeDriver: false }));
  }, [color]); // eslint-disable-line react-hooks/exhaustive-deps
  return p.interpolate({ inputRange: [0, 1], outputRange: [from.current, to.current] });
}

/** A round check mark that pops in and fades away: the "saved" confirmation. Calls onDone at the end (at once if reduce-motion is on). */
export function SavedPulse({ color, onDone }: { color: string; onDone?: () => void }) {
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) { onDone?.(); return; }
    Animated.sequence([
      Animated.spring(p, { toValue: 1, useNativeDriver: true, speed: 22, bounciness: 12 }),
      Animated.delay(120),
      Animated.timing(p, { toValue: 2, duration: 180, useNativeDriver: true }),
    ]).start(() => onDone?.());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (reduced) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: color, alignItems: 'center', justifyContent: 'center',
        opacity: p.interpolate({ inputRange: [0, 0.4, 1, 2], outputRange: [0, 1, 1, 0] }), transform: [{ scale: p.interpolate({ inputRange: [0, 1, 2], outputRange: [0.4, 1, 1.15] }) }] }}>
        <UIIcon name="check" size={52} color="#FFFFFF" />
      </Animated.View>
    </View>
  );
}

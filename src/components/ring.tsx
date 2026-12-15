import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { reduceMotion } from './anim';
import { useTheme } from '../ui';

const AnimatedCircle = Reanimated.createAnimatedComponent(Circle);

/** A progress ring. `value` is 0 to 1; the arc moves on the UI thread and eases to each new value. */
export function ProgressRing({ value, size = 92, thickness = 10, color, children }: { value: number; size?: number; thickness?: number; color: string; children?: React.ReactNode }) {
  const { c } = useTheme();
  const r = (size - thickness) / 2;
  const circ = 2 * Math.PI * r;
  const p = useSharedValue(reduceMotion() ? value : 0);
  useEffect(() => {
    const to = Math.min(1, Math.max(0, value));
    if (reduceMotion()) p.value = to; else p.value = withTiming(to, { duration: 800, easing: Easing.out(Easing.cubic) });
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const props = useAnimatedProps(() => ({ strokeDasharray: [circ * p.value, circ] }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.input} strokeWidth={thickness} fill="none" />
        <AnimatedCircle animatedProps={props} cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={thickness} fill="none" strokeLinecap="round"
          strokeDasharray={[0, circ]} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </Svg>
      {children}
    </View>
  );
}

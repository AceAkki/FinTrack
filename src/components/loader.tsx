import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, useColorScheme, View } from 'react-native';
import { reduceMotion } from './anim';

const BRAND = '#6C63FF';
const BG = { light: '#F2F4FA', dark: '#090B12' };

/** The app's loading spinner: a brand-coloured arc turning on a faint ring. Still (no spin) with Remove animations on. */
export function Spinner({ size = 22, color = BRAND, track }: { size?: number; color?: string; track?: string }) {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion()) return;
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 800, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [spin]);
  const stroke = Math.max(2, Math.round(size / 9));
  return (
    <Animated.View accessibilityRole="progressbar" accessibilityLabel="Loading"
      style={{ width: size, height: size, borderRadius: size / 2, borderWidth: stroke, borderColor: track ?? color + '2E', borderTopColor: color, borderRightColor: color,
        transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }} />
  );
}

/**
 * Full-screen start-up screen: the logo on the app's background with the spinner under it. It looks like the
 * splash screen, so going from the splash to this to the app has no blank or mismatched frame. No text, so it
 * works before the app's font has loaded.
 */
export function LoadingScreen({ bg, color }: { bg?: string; color?: string }) {
  const dark = useColorScheme() === 'dark';
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: bg ?? (dark ? BG.dark : BG.light) }}>
      <Image source={require('../../assets/splash-icon.png')} style={{ width: 200, height: 200 }} resizeMode="contain" accessibilityIgnoresInvertColors />
      <View style={{ position: 'absolute', bottom: '18%' }}><Spinner size={28} color={color} /></View>
    </View>
  );
}

import React, { useCallback, useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Gradient, Icon, reduceMotion, T, useTheme } from '../ui';

/**
 * Asks for fingerprint / face / phone screen lock. If the phone has no way to authenticate any more
 * (screen lock removed, or a backup with app lock restored on a phone without one), it calls
 * onUnavailable instead of staying locked forever.
 */
export default function LockScreen({ onUnlock, onUnavailable }: { onUnlock: () => void; onUnavailable: () => void }) {
  const { c } = useTheme();
  const busy = useRef(false);
  const go = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const level = await LocalAuthentication.getEnrolledLevelAsync();
      if (level === LocalAuthentication.SecurityLevel.NONE) { onUnavailable(); return; }
      // disableDeviceFallback false (the default): the phone's PIN / pattern works when the fingerprint does not.
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock Expense Tracker', disableDeviceFallback: false });
      if (r.success) onUnlock();
      else if (r.error === 'not_enrolled' || r.error === 'passcode_not_set') onUnavailable();
    } catch {
      /* stay locked; the Unlock button tries again */
    } finally {
      busy.current = false;
    }
  }, [onUnlock, onUnavailable]);
  useEffect(() => { go(); }, [go]);
  const ring = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion()) return;
    const loop = Animated.loop(Animated.timing(ring, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [ring]);
  return (
    <Gradient colors={c.hero} glow={c.glow} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 }}>
      <View style={{ width: 84, height: 84, alignItems: 'center', justifyContent: 'center', marginBottom: 22 }}>
        {/* a soft ring that breathes out from the fingerprint, inviting a touch */}
        <Animated.View style={{ position: 'absolute', width: 84, height: 84, borderRadius: 42, backgroundColor: 'rgba(255,255,255,0.22)', opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) }] }} />
        <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="fingerprint" size={46} color="#FFFFFF" />
        </View>
      </View>
      <T weight="800" size={24} color="#FFFFFF" style={{ marginBottom: 6 }}>Expense Tracker</T>
      <T color="rgba(255,255,255,0.78)" style={{ marginBottom: 30 }}>Locked · unlock to see your money</T>
      <Pressable onPress={go} accessibilityRole="button" style={({ pressed }) => ({ backgroundColor: '#FFFFFF', paddingHorizontal: 34, paddingVertical: 14, borderRadius: 18, opacity: pressed ? 0.85 : 1, flexDirection: 'row', alignItems: 'center' })}>
        <Icon name="lock-open-variant-outline" size={20} color="#3B3FC6" />
        <T weight="800" size={16} color="#3B3FC6" style={{ marginLeft: 8 }}>Unlock</T>
      </Pressable>
    </Gradient>
  );
}

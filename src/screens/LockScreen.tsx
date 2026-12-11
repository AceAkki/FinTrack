import React, { useCallback, useEffect, useRef } from 'react';
import { View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Btn, T, useTheme } from '../ui';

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
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', padding: 30 }}>
      <T bold size={22} style={{ marginBottom: 6 }}>Expense Tracker</T>
      <T color={c.sub} style={{ marginBottom: 24 }}>Locked</T>
      <Btn title="Unlock" onPress={go} />
    </View>
  );
}

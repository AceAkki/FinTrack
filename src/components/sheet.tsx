import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Dimensions, Modal, PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconBtn, T, useTheme } from '../ui';
import { useModalAnim } from './anim';

/**
 * Bottom sheet: dimmed backdrop fades in, the panel slides up, and it can be dragged down (by its top bar) to close.
 * Stays mounted until the closing animation has finished.
 */
export function Sheet({ visible, title, onClose, children, full }: { visible: boolean; title?: string; onClose: () => void; children?: React.ReactNode; full?: boolean }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { mounted, p } = useModalAnim(visible);
  const drag = useRef(new Animated.Value(0)).current;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => { if (!mounted) drag.setValue(0); }, [mounted, drag]);
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => g.dy > 6 && g.dy > Math.abs(g.dx) * 1.5,
    onPanResponderMove: (_e, g) => { drag.setValue(Math.max(0, g.dy)); },
    onPanResponderRelease: (_e, g) => {
      if (g.dy > 100 || g.vy > 0.9) closeRef.current();
      else Animated.spring(drag, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
    },
    onPanResponderTerminate: () => { Animated.spring(drag, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start(); },
  }), [drag]);
  if (!mounted) return null;
  const H = Dimensions.get('window').height;
  const translateY = Animated.add(p.interpolate({ inputRange: [0, 1], outputRange: [H, 0] }), drag);
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim, opacity: p }]} />
      <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" />
      <Animated.View style={{ backgroundColor: c.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: full ? '92%' : '80%', paddingBottom: insets.bottom + 10, transform: [{ translateY }] }}>
        <View {...pan.panHandlers}>
          <View style={{ alignItems: 'center', paddingTop: 10 }}><View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: c.border }} /></View>
          {title != null && (
            <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'center' }}>
              <T weight="800" size={18} style={{ flex: 1 }}>{title}</T>
              <IconBtn icon="close" onPress={onClose} size={34} bg={c.input} label="Close" />
            </View>
          )}
        </View>
        {children}
      </Animated.View>
    </Modal>
  );
}

/** A tall sheet for add/edit forms: scrolls, keeps taps working while the keyboard is up, leaves room under the last field. */
export function FormSheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children?: React.ReactNode }) {
  return (
    <Sheet visible={visible} title={title} onClose={onClose} full>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: 140 }}>
        {children}
      </ScrollView>
    </Sheet>
  );
}

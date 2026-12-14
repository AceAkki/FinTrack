import React, { useRef } from 'react';
import { Text } from 'react-native';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Reanimated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { thud } from '../haptics';
import { Icon, reduceMotion, useTheme } from '../ui';

function Panel({ progress, color, icon, text }: { progress: SharedValue<number>; color: string; icon: string; text: string }) {
  const reduced = reduceMotion();
  const st = useAnimatedStyle(() => ({
    opacity: Math.min(1, progress.value * 1.6),
    transform: [{ scale: reduced ? 1 : 0.6 + 0.4 * Math.min(1, progress.value) }],
  }));
  // The panel sits behind the row. Until the swipe library has measured the row (and while the row
  // fades in on first load) it would show through as a blue / red edge, so it only exists while a swipe is under way.
  const shown = useAnimatedStyle(() => ({ opacity: progress.value > 0.001 ? 1 : 0 }));
  return (
    <Reanimated.View style={[{ width: 92, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }, shown]}>
      <Reanimated.View style={[{ alignItems: 'center' }, st]}>
        <Icon name={icon} size={24} color="#FFFFFF" />
        <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800', marginTop: 3 }}>{text}</Text>
      </Reanimated.View>
    </Reanimated.View>
  );
}

/**
 * Swipe a row right to edit, left to delete. Pulling past the halfway point runs the action and the row springs back.
 * Put it inside a container with overflow hidden so the coloured panel follows the rounded corners.
 */
export function SwipeRow({ children, onEdit, onDelete }: { children?: React.ReactNode; onEdit?: () => void; onDelete?: () => void }) {
  const { c } = useTheme();
  const ref = useRef<SwipeableMethods>(null);
  return (
    <ReanimatedSwipeable
      ref={ref}
      friction={1.6}
      overshootLeft={false}
      overshootRight={false}
      leftThreshold={46}
      rightThreshold={46}
      dragOffsetFromLeft={12}
      renderLeftActions={onEdit ? (p) => <Panel progress={p} color={c.primary} icon="pencil" text="Edit" /> : undefined}
      renderRightActions={onDelete ? (p) => <Panel progress={p} color={c.red} icon="trash-can-outline" text="Delete" /> : undefined}
      onSwipeableWillOpen={() => thud()}
      onSwipeableOpen={(dir) => {
        ref.current?.close();
        // the direction is the way the row was swiped: right reveals Edit, left reveals Delete
        if (String(dir) === 'right') onEdit?.(); else onDelete?.();
      }}
    >
      {children}
    </ReanimatedSwipeable>
  );
}

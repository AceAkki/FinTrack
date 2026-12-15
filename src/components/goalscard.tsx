import React, { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { goalInfo, parseGoals } from '../goals';
import { todayYmd } from '../format';
import { useNav } from '../nav';
import { useStore } from '../store';
import { Card, FadeIn, Icon, PressableScale, Sub, T, useTheme } from '../ui';
import { ProgressRing } from './ring';

/** Home: each savings goal as a small ring card. Tapping opens the goals screen. Hidden when there are no goals. */
export function GoalsStrip() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const goals = useMemo(() => parseGoals(s.meta), [s.meta]);
  if (goals.length === 0) return null;
  const today = todayYmd();
  return (
    <FadeIn y={8} duration={300} style={{ paddingTop: 10 }}>
      <Pressable onPress={() => nav.push({ name: 'goals' })} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 22, marginBottom: 8 }}>
        <T bold size={15} style={{ flex: 1 }}>Savings goals</T>
        <Sub>See all</Sub>
        <Icon name="chevron-right" size={18} color={c.faint} />
      </Pressable>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 18 }}>
        {goals.map((g) => {
          const i = goalInfo(g, today);
          return (
            <PressableScale key={g.id} onPress={() => nav.push({ name: 'goals' })} scaleTo={0.97} style={{ marginRight: 10 }}>
              <Card pad={12} style={{ width: 150, alignItems: 'center' }}>
                <ProgressRing value={i.pct} size={72} thickness={8} color={i.done ? c.green : g.color}>
                  {i.done ? <Icon name="check-bold" size={24} color={c.green} /> : <T bold size={14}>{Math.floor(i.pct * 100)}%</T>}
                </ProgressRing>
                <T weight="700" size={13.5} numberOfLines={1} style={{ marginTop: 8 }}>{g.name}</T>
                <Sub numberOfLines={1}>₹{Math.round(i.saved).toLocaleString('en-IN')} / ₹{Math.round(g.target).toLocaleString('en-IN')}</Sub>
              </Card>
            </PressableScale>
          );
        })}
      </ScrollView>
    </FadeIn>
  );
}

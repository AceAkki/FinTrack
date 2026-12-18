import React from 'react';
import { View } from 'react-native';
import { useNav, type Route } from '../nav';
import { useStore } from '../store';
import { Badge, Card, FadeIn, Icon, Row, Screen, stagger, Sub, T, useTheme } from '../ui';

const GROUPS: { title: string; items: { route: Route; title: string; sub: string; icon: string; color: string }[] }[] = [
  {
    title: 'Money',
    items: [
      { route: { name: 'accounts' }, title: 'Accounts', sub: 'Banks, cash, wallets, cards and net worth', icon: 'wallet', color: '#4B5BF6' },
      { route: { name: 'owed' }, title: 'Others owe me', sub: 'Who owes you and which entries count', icon: 'account-cash', color: '#F59F00' },
      { route: { name: 'investments' }, title: 'Investments', sub: 'Holdings, interest received and returns', icon: 'chart-line', color: '#8A4DF5' },
      { route: { name: 'loans' }, title: 'Loans & EMIs', sub: 'What is left to repay, EMIs left, interest vs principal', icon: 'bank-outline', color: '#1C7ED6' },
      { route: { name: 'goals' }, title: 'Savings goals', sub: 'Targets like a trip, with a progress ring', icon: 'piggy-bank-outline', color: '#E64980' },
      { route: { name: 'tags' }, title: 'Tags', sub: 'What each trip, event or project cost', icon: 'pound', color: '#7048E8' },
      { route: { name: 'recurring' }, title: 'Recurring entries', sub: 'Salary, rent, SIPs in one tap', icon: 'repeat', color: '#12B886' },
    ],
  },
  {
    title: 'Setup',
    items: [
      { route: { name: 'categories' }, title: 'Categories', sub: 'Add, rename or remove categories', icon: 'shape', color: '#F59F00' },
      { route: { name: 'data' }, title: 'Import / Export', sub: 'Excel, backup and restore', icon: 'swap-vertical-bold', color: '#15AABF' },
      { route: { name: 'settings' }, title: 'Settings', sub: 'Theme, app lock, alerts, start date, payment methods', icon: 'cog', color: '#868E96' },
    ],
  },
];

export default function MoreScreen() {
  const nav = useNav();
  const s = useStore();
  const { c } = useTheme();
  return (
    <Screen title="More">
      {GROUPS.map((g, idx) => (
        <FadeIn key={g.title} delay={stagger(idx, 70)} y={10} duration={320}>
          <T weight="800" size={13} color={c.sub} style={{ marginLeft: 6, marginBottom: 8, marginTop: 4, letterSpacing: 0.6, textTransform: 'uppercase' }}>{g.title}</T>
          <Card pad={6} style={{ paddingHorizontal: 14 }}>
            {g.items.map((i, k) => (
              <Row key={i.title} onPress={() => nav.push(i.route)} last={k === g.items.length - 1}
                left={<Badge icon={i.icon} color={i.color} size={40} />}
                title={i.title} sub={i.sub}
                right={<Icon name="chevron-right" size={22} color={c.faint} />} />
            ))}
          </Card>
        </FadeIn>
      ))}
      <View style={{ alignItems: 'center', marginTop: 6 }}>
        <Sub>{s.tx.length} entries · stored only on this phone</Sub>
      </View>
    </Screen>
  );
}

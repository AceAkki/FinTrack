import React from 'react';
import { Pressable, View } from 'react-native';
import { useNav, type Route } from '../nav';
import { useStore } from '../store';
import { Card, Screen, Sub, T, useTheme } from '../ui';

const ITEMS: { route: Route; title: string; sub: string }[] = [
  { route: { name: 'accounts' }, title: 'Accounts', sub: 'Banks, cash, wallets, credit cards, balances, net worth' },
  { route: { name: 'investments' }, title: 'Investments', sub: 'Holdings, interest received, current value and returns' },
  { route: { name: 'categories' }, title: 'Categories', sub: 'Add or rename main and sub categories' },
  { route: { name: 'recurring' }, title: 'Recurring entries', sub: 'Salary, rent, SIP and other repeats in one tap' },
  { route: { name: 'data' }, title: 'Import / Export', sub: 'Excel import and export, backup and restore' },
  { route: { name: 'settings' }, title: 'Settings', sub: 'Theme, app lock, budget alerts, start date, payment methods' },
];
export default function MoreScreen() {
  const nav = useNav();
  const s = useStore();
  const { c } = useTheme();
  return (
    <Screen title="More">
      {ITEMS.map((i) => (
        <Pressable key={i.title} onPress={() => nav.push(i.route)}>
          <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}><T bold>{i.title}</T><Sub>{i.sub}</Sub></View>
            <T color={c.sub} size={20}>›</T>
          </Card>
        </Pressable>
      ))}
      <Sub style={{ textAlign: 'center', marginTop: 8 }}>{s.tx.length} entries stored on this phone</Sub>
    </Screen>
  );
}

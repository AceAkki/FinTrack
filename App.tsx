import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, BackHandler, Modal, Pressable, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { NavCtx, type Route, type Tab } from './src/nav';
import { StoreProvider, useStore } from './src/store';
import { ThemeProvider, useTheme } from './src/ui';
import AccountsScreen from './src/screens/AccountsScreen';
import AddScreen from './src/screens/AddScreen';
import BudgetScreen from './src/screens/BudgetScreen';
import CategoriesScreen from './src/screens/CategoriesScreen';
import DataScreen from './src/screens/DataScreen';
import HomeScreen from './src/screens/HomeScreen';
import InvestmentsScreen from './src/screens/InvestmentsScreen';
import LockScreen from './src/screens/LockScreen';
import MoreScreen from './src/screens/MoreScreen';
import RecurringScreen from './src/screens/RecurringScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import SummaryScreen from './src/screens/SummaryScreen';
import TransactionsScreen from './src/screens/TransactionsScreen';

/** How long the app may stay in the background before it asks to be unlocked again. */
const LOCK_AFTER_MS = 30_000;

const TABS:{ key: Tab; label: string; icon: string }[] = [
  { key: 'home', label: 'Home', icon: '◧' },
  { key: 'tx', label: 'Entries', icon: '☰' },
  { key: 'summary', label: 'Summary', icon: '▦' },
  { key: 'budget', label: 'Budget', icon: '◔' },
  { key: 'more', label: 'More', icon: '⋯' },
];

function Root() {
  const s = useStore();
  const { c, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('home');
  const [stack, setStack] = useState<Route[]>([]);
  const [locked, setLocked] = useState(true);
  const lockOn = s.meta.lock === '1';
  const lockRef = useRef(lockOn);
  lockRef.current = lockOn;
  const showLock = lockOn && locked;
  const showLockRef = useRef(showLock);
  showLockRef.current = showLock;

  const push = useCallback((r: Route) => setStack((st) => [...st, r]), []);
  const pop = useCallback(() => setStack((st) => st.slice(0, -1)), []);

  // Lock decision for this launch is taken once the data is loaded. Turning the lock on later in
  // Settings (which already asked for the fingerprint) must not lock the app straight away again.
  const lockInit = useRef(false);
  useEffect(() => {
    if (!s.ready || lockInit.current) return;
    lockInit.current = true;
    setLocked(s.meta.lock === '1');
  }, [s.ready, s.meta.lock]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showLockRef.current) return false;
      if (stack.length > 0) { pop(); return true; }
      if (tab !== 'home') { setTab('home'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, tab, pop]);

  // Lock again only after a real absence: the file picker, share sheet and fingerprint dialog
  // also send the app to the background for a moment, and those must not lock it.
  useEffect(() => {
    let leftAt = 0;
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') leftAt = Date.now();
      else if (st === 'active' && leftAt) {
        if (lockRef.current && Date.now() - leftAt > LOCK_AFTER_MS) setLocked(true);
        leftAt = 0;
      }
    });
    return () => sub.remove();
  }, []);

  const lockUnavailable = useCallback(async () => {
    setLocked(false);
    await s.setMeta('lock', '0');
    Alert.alert('App lock turned off', 'This phone has no fingerprint, face or screen lock set up, so the app cannot be locked. Set one up in your phone settings, then turn App lock on again in Settings.');
  }, [s]);

  if (!s.ready) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}><ActivityIndicator color={c.primary} /></View>;

  const top = stack[stack.length - 1];
  let body: React.ReactNode;
  if (top) {
    switch (top.name) {
      case 'add': body = <AddScreen key={'add' + (top.id ?? 'new') + stack.length} id={top.id} preset={top.preset} />; break;
      case 'accounts': body = <AccountsScreen />; break;
      case 'investments': body = <InvestmentsScreen />; break;
      case 'categories': body = <CategoriesScreen />; break;
      case 'recurring': body = <RecurringScreen />; break;
      case 'data': body = <DataScreen />; break;
      case 'settings': body = <SettingsScreen />; break;
    }
  } else {
    body = tab === 'home' ? <HomeScreen /> : tab === 'tx' ? <TransactionsScreen /> : tab === 'summary' ? <SummaryScreen /> : tab === 'budget' ? <BudgetScreen /> : <MoreScreen />;
  }

  return (
    <NavCtx.Provider value={{ push, pop, tab, setTab: (t) => { setStack([]); setTab(t); } }}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <StatusBar style={dark ? 'dark' : 'light'} />
        <View style={{ flex: 1 }}>{body}</View>
        {!top && (
          <View style={{ flexDirection: 'row', backgroundColor: c.card, borderTopWidth: 0.5, borderTopColor: c.border, paddingBottom: insets.bottom + 6, paddingTop: 6 }}>
            {TABS.map((t) => (
              <Pressable key={t.key} onPress={() => setTab(t.key)} style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }}>
                <Text style={{ fontSize: 20, color: tab === t.key ? c.primary : c.sub }}>{t.icon}</Text>
                <Text style={{ fontSize: 11, color: tab === t.key ? c.primary : c.sub, fontWeight: tab === t.key ? '700' : '400' }}>{t.label}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {!top && (tab === 'home' || tab === 'tx') && (
          <Pressable onPress={() => push({ name: 'add' })} style={{ position: 'absolute', right: 18, bottom: 76 + insets.bottom, width: 56, height: 56, borderRadius: 28, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center', elevation: 6 }}>
            <Text style={{ color: c.onPrimary, fontSize: 30, marginTop: -2 }}>+</Text>
          </Pressable>
        )}
        {/* The lock covers the screens instead of replacing them, so a half-filled form survives a lock.
            It is a Modal so it also covers any dialog that was open. */}
        <Modal visible={showLock} animationType="none" statusBarTranslucent onRequestClose={() => BackHandler.exitApp()}>
          <LockScreen onUnlock={() => setLocked(false)} onUnavailable={lockUnavailable} />
        </Modal>
      </View>
    </NavCtx.Provider>
  );
}

function ThemedRoot() {
  const s = useStore();
  return <ThemeProvider mode={s.meta.theme ?? 'auto'}><Root /></ThemeProvider>;
}

export default function App() {
  return <SafeAreaProvider><StoreProvider><ThemedRoot /></StoreProvider></SafeAreaProvider>;
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, BackHandler, Modal, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { NavCtx, type Route, type Tab } from './src/nav';
import { StoreProvider, useStore } from './src/store';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold } from '@expo-google-fonts/inter';
import { DialogHost, ToastHost, Gradient, Icon, notice, PressableScale, ThemeProvider, useShadow, useTheme, Text } from './src/ui';
import { EASE_IN, EASE_OUT, reduceMotion, SlideLayer, TabLayer } from './src/components/anim';
import AccountsScreen from './src/screens/AccountsScreen';
import AddScreen from './src/screens/AddScreen';
import BudgetScreen from './src/screens/BudgetScreen';
import CategoriesScreen from './src/screens/CategoriesScreen';
import DataScreen from './src/screens/DataScreen';
import HomeScreen from './src/screens/HomeScreen';
import InvestmentsScreen from './src/screens/InvestmentsScreen';
import LockScreen from './src/screens/LockScreen';
import MoreScreen from './src/screens/MoreScreen';
import OwedScreen from './src/screens/OwedScreen';
import StatementScreen from './src/screens/StatementScreen';
import GoalsScreen from './src/screens/GoalsScreen';
import LoansScreen from './src/screens/LoansScreen';
import TagsScreen from './src/screens/TagsScreen';
import SetupScreen from './src/screens/SetupScreen';
import RecurringScreen from './src/screens/RecurringScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import SummaryScreen from './src/screens/SummaryScreen';
import TransactionsScreen from './src/screens/TransactionsScreen';
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { ErrorBoundary } from './src/components/errorboundary';
import { SnackbarHost } from './src/components/snackbar';
import { tap } from './src/haptics';
import { LoadingScreen } from './src/components/loader';
import { QuickAddHost } from './src/components/quickaddhost';
import * as SplashScreen from 'expo-splash-screen';

// Keep the phone's splash screen up until the font and the saved data are ready, so start-up goes straight
// from the splash to the app with no blank frame. Fails quietly where there is no splash (web).
SplashScreen.preventAutoHideAsync().catch(() => {});
const hideSplash = () => { SplashScreen.hideAsync().catch(() => {}); };

/** How long the app may stay in the background before it asks to be unlocked again. */
const LOCK_AFTER_MS = 30_000;

// Stats covers both Summary and Budget (a switch at the top of each); the centre slot is the Add button.
const TABS: { key: Tab; label: string; icon: string; iconOff: string; also?: Tab }[] = [
  { key: 'home', label: 'Home', icon: 'home-variant', iconOff: 'home-variant-outline' },
  { key: 'tx', label: 'Entries', icon: 'receipt-text', iconOff: 'receipt-text-outline' },
  { key: 'summary', label: 'Stats', icon: 'chart-donut', iconOff: 'chart-donut-variant', also: 'budget' },
  { key: 'more', label: 'More', icon: 'view-grid', iconOff: 'view-grid-outline' },
];

function Root() {
  const s = useStore();
  const { c, dark } = useTheme();
  const shadow = useShadow();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('home');
  const [stack, setStack] = useState<Route[]>([]);
  // Tabs already opened stay mounted (hidden) so their month, filters, search and scroll position survive
  // opening an entry or another screen and coming back.
  const [visited, setVisited] = useState<Tab[]>(['home']);
  useEffect(() => { setVisited((v) => (v.includes(tab) ? v : [...v, tab])); }, [tab]);
  const [locked, setLocked] = useState(true);
  const lockOn = s.meta.lock === '1';
  const lockRef = useRef(lockOn);
  lockRef.current = lockOn;
  const showLock = lockOn && locked;
  const showLockRef = useRef(showLock);
  showLockRef.current = showLock;

  // The top screen slides out first (`leaving`), then it is removed from the stack.
  const [leaving, setLeaving] = useState(false);
  const leavingRef = useRef(false);
  leavingRef.current = leaving;
  const stackRef = useRef<Route[]>([]);
  stackRef.current = stack;
  const push = useCallback((r: Route) => {
    const wasLeaving = leavingRef.current;
    leavingRef.current = false;
    setLeaving(false);
    setStack((st) => (wasLeaving ? [...st.slice(0, -1), r] : [...st, r]));
  }, []);
  const pop = useCallback(() => { if (leavingRef.current || stackRef.current.length === 0) return; setLeaving(true); }, []);
  const popDone = useCallback(() => { setStack((st) => st.slice(0, -1)); setLeaving(false); }, []);

  // Lock decision for this launch is taken once the data is loaded. Turning the lock on later in
  // Settings (which already asked for the fingerprint) must not lock the app straight away again.
  const lockInit = useRef(false);
  useEffect(() => {
    if (!s.ready || lockInit.current) return;
    lockInit.current = true;
    setLocked(s.meta.lock === '1');
  }, [s.ready, s.meta.lock]);
  useEffect(() => { if (s.ready) hideSplash(); }, [s.ready]);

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
    notice('App lock turned off', 'This phone has no fingerprint, face or screen lock set up, so the app cannot be locked. Set one up in your phone settings, then turn App lock on again in Settings.');
  }, [s]);

  const [setupDone, setSetupDone] = useState(false);
  if (!s.ready) return <LoadingScreen bg={c.bg} color={c.primary} />;

  const routeBody = (r: Route, depth: number): React.ReactNode => {
    switch (r.name) {
      case 'add': return <AddScreen key={'add' + (r.id ?? 'new') + depth} id={r.id} preset={r.preset} wishId={r.wishId} startType={r.type} />;
      case 'accounts': return <AccountsScreen />;
      case 'owed': return <OwedScreen mode={r.mode} />;
      case 'statement': return <StatementScreen />;
      case 'goals': return <GoalsScreen />;
      case 'loans': return <LoansScreen />;
      case 'tags': return <TagsScreen tag={r.tag} />;
      case 'investments': return <InvestmentsScreen />;
      case 'categories': return <CategoriesScreen />;
      case 'recurring': return <RecurringScreen />;
      case 'data': return <DataScreen />;
      case 'settings': return <SettingsScreen />;
    }
  };
  const tabBody = (k: Tab): React.ReactNode =>
    k === 'home' ? <HomeScreen /> : k === 'tx' ? <TransactionsScreen /> : k === 'summary' ? <SummaryScreen /> : k === 'budget' ? <BudgetScreen /> : <MoreScreen />;
  const ALL_TABS: Tab[] = ['home', 'tx', 'summary', 'budget', 'more'];

  const showSetup = !setupDone && s.tx.length === 0 && s.meta.setup !== '1';
  const barHidden = stack.length > 0 && !leaving;
  return (
    <NavCtx.Provider value={{ push, pop, tab, setTab: (t) => { setStack([]); setLeaving(false); setTab(t); } }}>
      <View style={{ flex: 1, backgroundColor: c.bg, overflow: 'hidden' }}>
        <StatusBar style={dark ? 'light' : 'dark'} />
        {ALL_TABS.filter((k) => k === tab || visited.includes(k)).map((k) => (
          <TabLayer key={k} active={k === tab}>{tabBody(k)}</TabLayer>
        ))}
        <TabBar hidden={barHidden} tab={tab} setTab={setTab} onAdd={() => push({ name: 'add' })} />
        {stack.map((r, i) => (
          <SlideLayer key={i} from={r.name === 'add' ? 'bottom' : 'right'} leaving={leaving && i === stack.length - 1} onLeft={popDone} hidden={i < stack.length - 2}>
            {routeBody(r, i)}
          </SlideLayer>
        ))}
        {showSetup && <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}><SetupScreen onDone={() => setSetupDone(true)} /></View>}
        <ToastHost />
        <QuickAddHost />
        <SnackbarHost />
        <DialogHost />
        {/* The lock covers the screens instead of replacing them, so a half-filled form survives a lock.
            It is a Modal so it also covers any dialog that was open. */}
        <Modal visible={showLock} animationType="none" statusBarTranslucent onRequestClose={() => BackHandler.exitApp()}>
          <LockScreen onUnlock={() => setLocked(false)} onUnavailable={lockUnavailable} />
        </Modal>
      </View>
    </NavCtx.Provider>
  );
}

/** The floating bottom bar. Slides away while a screen is open on top, and back when it closes. */
function TabBar({ hidden, tab, setTab, onAdd }: { hidden: boolean; tab: Tab; setTab: (t: Tab) => void; onAdd: () => void }) {
  const { c, dark } = useTheme();
  const shadow = useShadow();
  const insets = useSafeAreaInsets();
  const p = useRef(new Animated.Value(hidden ? 1 : 0)).current;
  // sliding highlight behind the active tab
  const slots = [TABS[0], TABS[1], null, TABS[2], TABS[3]];
  const activeIdx = slots.findIndex((t) => t && (tab === t.key || tab === t.also));
  const [barW, setBarW] = useState(0);
  const slotW = barW / 5;
  const pillX = useRef(new Animated.Value(0)).current;
  const pillShown = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!barW || activeIdx < 0) return;
    if (reduceMotion()) { pillX.setValue(activeIdx * slotW); pillShown.setValue(1); return; }
    Animated.spring(pillX, { toValue: activeIdx * slotW, useNativeDriver: true, speed: 16, bounciness: 6 }).start();
    Animated.timing(pillShown, { toValue: 1, duration: 160, useNativeDriver: true }).start();
  }, [activeIdx, barW]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (reduceMotion()) { p.setValue(hidden ? 1 : 0); return; }
    Animated.timing(p, { toValue: hidden ? 1 : 0, duration: hidden ? 200 : 280, easing: hidden ? EASE_IN : EASE_OUT, useNativeDriver: true }).start();
  }, [hidden]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View pointerEvents={hidden ? 'none' : 'auto'} style={{ position: 'absolute', left: 14, right: 14, bottom: insets.bottom + 10, height: 66, borderRadius: 26, backgroundColor: c.card, flexDirection: 'row', alignItems: 'center', borderWidth: dark ? 0.5 : 0, borderColor: c.border, ...shadow, ...(dark ? {} : { shadowOpacity: 0.12, elevation: 10 }), transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, 66 + insets.bottom + 40] }) }] }} onLayout={(e) => setBarW(e.nativeEvent.layout.width)}>
      {barW > 0 && activeIdx >= 0 && <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 7, left: 8, width: slotW - 16, height: 52, borderRadius: 20, backgroundColor: c.primary + '1A', opacity: pillShown, transform: [{ translateX: pillX }] }} />}
      {slots.map((t) => {
        if (!t) return (
          <View key="add" style={{ flex: 1, alignItems: 'center' }}>
            <PressableScale onPress={onAdd} scaleTo={0.92} accessibilityRole="button" accessibilityLabel="Add entry" style={{ marginTop: -30 }}>
              <Gradient colors={dark ? ['#8593FF', '#B38CFF'] : c.hero} style={{ width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center', borderWidth: 5, borderColor: c.bg }}>
                <Icon name="plus" size={30} color="#FFFFFF" />
              </Gradient>
            </PressableScale>
          </View>
        );
        const on = tab === t.key || tab === t.also;
        return (
          <PressableScale key={t.key} onPress={() => { tap(); setTab(t.key); }} scaleTo={0.9} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ flex: 1, alignItems: 'center', paddingVertical: 8 }}>
            <TabIcon on={on} name={on ? t.icon : t.iconOff} />
            <Text style={{ fontSize: 11, marginTop: 3, color: on ? c.primary : c.faint, fontWeight: on ? '800' : '600' }}>{t.label}</Text>
          </PressableScale>
        );
      })}
    </Animated.View>
  );
}
/** Tab icon that pops when its tab becomes the active one. */
function TabIcon({ on, name }: { on: boolean; name: string }) {
  const { c } = useTheme();
  const sc = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!on || reduceMotion()) return;
    sc.setValue(0.7);
    Animated.spring(sc, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 14 }).start();
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Animated.View style={{ transform: [{ scale: sc }] }}><Icon name={name} size={24} color={on ? c.primary : c.faint} /></Animated.View>;
}

function ThemedRoot() {
  const s = useStore();
  return <ThemeProvider mode={s.meta.theme ?? 'auto'}><Root /></ThemeProvider>;
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });
  // never leave the splash up for good: if loading stalls, the in-app loading screen takes over
  useEffect(() => { const t = setTimeout(hideSplash, 6000); return () => clearTimeout(t); }, []);
  // wait for the bundled font (it loads from the app itself, no internet); on an error carry on with the phone's font
  if (!fontsLoaded && !fontError) return <LoadingScreen />;
  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <ErrorBoundary>
          <StoreProvider>
            <ThemedRoot />
          </StoreProvider>
        </ErrorBoundary>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

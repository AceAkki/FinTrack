import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  BackHandler,
  Modal,
  Pressable,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { NavCtx, type Route, type Tab } from "./src/nav";
import { StoreProvider, useStore } from "./src/store";
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from "@expo-google-fonts/inter";
import {
  Gradient,
  Icon,
  ThemeProvider,
  useShadow,
  useTheme,
  Text,
} from "./src/ui";
import AccountsScreen from "./src/screens/AccountsScreen";
import AddScreen from "./src/screens/AddScreen";
import BudgetScreen from "./src/screens/BudgetScreen";
import CategoriesScreen from "./src/screens/CategoriesScreen";
import DataScreen from "./src/screens/DataScreen";
import HomeScreen from "./src/screens/HomeScreen";
import InvestmentsScreen from "./src/screens/InvestmentsScreen";
import LockScreen from "./src/screens/LockScreen";
import MoreScreen from "./src/screens/MoreScreen";
import OwedScreen from "./src/screens/OwedScreen";
import RecurringScreen from "./src/screens/RecurringScreen";
import SettingsScreen from "./src/screens/SettingsScreen";
import SummaryScreen from "./src/screens/SummaryScreen";
import TransactionsScreen from "./src/screens/TransactionsScreen";
import { GestureHandlerRootView } from "react-native-gesture-handler";

/** How long the app may stay in the background before it asks to be unlocked again. */
const LOCK_AFTER_MS = 30_000;

// Stats covers both Summary and Budget (a switch at the top of each); the centre slot is the Add button.
const TABS: {
  key: Tab;
  label: string;
  icon: string;
  iconOff: string;
  also?: Tab;
}[] = [
  {
    key: "home",
    label: "Home",
    icon: "home-variant",
    iconOff: "home-variant-outline",
  },
  {
    key: "tx",
    label: "Entries",
    icon: "receipt-text",
    iconOff: "receipt-text-outline",
  },
  {
    key: "summary",
    label: "Stats",
    icon: "chart-donut",
    iconOff: "chart-donut-variant",
    also: "budget",
  },
  {
    key: "more",
    label: "More",
    icon: "view-grid",
    iconOff: "view-grid-outline",
  },
];

function Root() {
  const s = useStore();
  const { c, dark } = useTheme();
  const shadow = useShadow();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>("home");
  const [stack, setStack] = useState<Route[]>([]);
  // Tabs already opened stay mounted (hidden) so their month, filters, search and scroll position survive
  // opening an entry or another screen and coming back.
  const [visited, setVisited] = useState<Tab[]>(["home"]);
  useEffect(() => {
    setVisited((v) => (v.includes(tab) ? v : [...v, tab]));
  }, [tab]);
  const [locked, setLocked] = useState(true);
  const lockOn = s.meta.lock === "1";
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
    setLocked(s.meta.lock === "1");
  }, [s.ready, s.meta.lock]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (showLockRef.current) return false;
      if (stack.length > 0) {
        pop();
        return true;
      }
      if (tab !== "home") {
        setTab("home");
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, tab, pop]);

  // Lock again only after a real absence: the file picker, share sheet and fingerprint dialog
  // also send the app to the background for a moment, and those must not lock it.
  useEffect(() => {
    let leftAt = 0;
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "background") leftAt = Date.now();
      else if (st === "active" && leftAt) {
        if (lockRef.current && Date.now() - leftAt > LOCK_AFTER_MS)
          setLocked(true);
        leftAt = 0;
      }
    });
    return () => sub.remove();
  }, []);

  const lockUnavailable = useCallback(async () => {
    setLocked(false);
    await s.setMeta("lock", "0");
    Alert.alert(
      "App lock turned off",
      "This phone has no fingerprint, face or screen lock set up, so the app cannot be locked. Set one up in your phone settings, then turn App lock on again in Settings.",
    );
  }, [s]);

  if (!s.ready)
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: c.bg,
        }}
      >
        <ActivityIndicator color={c.primary} />
      </View>
    );

  const top = stack[stack.length - 1];
  const routeBody = (r: Route, depth: number): React.ReactNode => {
    switch (r.name) {
      case "add":
        return (
          <AddScreen
            key={"add" + (r.id ?? "new") + depth}
            id={r.id}
            preset={r.preset}
          />
        );
      case "accounts":
        return <AccountsScreen />;
      case "owed":
        return <OwedScreen />;
      case "investments":
        return <InvestmentsScreen />;
      case "categories":
        return <CategoriesScreen />;
      case "recurring":
        return <RecurringScreen />;
      case "data":
        return <DataScreen />;
      case "settings":
        return <SettingsScreen />;
    }
  };
  const tabBody = (k: Tab): React.ReactNode =>
    k === "home" ? (
      <HomeScreen />
    ) : k === "tx" ? (
      <TransactionsScreen />
    ) : k === "summary" ? (
      <SummaryScreen />
    ) : k === "budget" ? (
      <BudgetScreen />
    ) : (
      <MoreScreen />
    );
  const ALL_TABS: Tab[] = ["home", "tx", "summary", "budget", "more"];

  return (
    <NavCtx.Provider
      value={{
        push,
        pop,
        tab,
        setTab: (t) => {
          setStack([]);
          setTab(t);
        },
      }}
    >
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <StatusBar style={dark ? "light" : "dark"} />
        {ALL_TABS.filter((k) => k === tab || visited.includes(k)).map((k) => (
          <View
            key={k}
            style={{ flex: 1, display: !top && k === tab ? "flex" : "none" }}
          >
            {tabBody(k)}
          </View>
        ))}
        {stack.map((r, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              display: i === stack.length - 1 ? "flex" : "none",
            }}
          >
            {routeBody(r, i)}
          </View>
        ))}
        {!top && (
          <View
            style={{
              position: "absolute",
              left: 14,
              right: 14,
              bottom: insets.bottom + 10,
              height: 66,
              borderRadius: 26,
              backgroundColor: c.card,
              flexDirection: "row",
              alignItems: "center",
              borderWidth: dark ? 0.5 : 0,
              borderColor: c.border,
              ...shadow,
              ...(dark ? {} : { shadowOpacity: 0.12, elevation: 10 }),
            }}
          >
            {[TABS[0], TABS[1], null, TABS[2], TABS[3]].map((t, i) => {
              if (!t)
                return (
                  <View key="add" style={{ flex: 1, alignItems: "center" }}>
                    <Pressable
                      onPress={() => push({ name: "add" })}
                      accessibilityRole="button"
                      accessibilityLabel="Add entry"
                      style={({ pressed }) => ({
                        marginTop: -30,
                        transform: [{ scale: pressed ? 0.94 : 1 }],
                      })}
                    >
                      <Gradient
                        colors={dark ? ["#8593FF", "#B38CFF"] : c.hero}
                        style={{
                          width: 62,
                          height: 62,
                          borderRadius: 31,
                          alignItems: "center",
                          justifyContent: "center",
                          borderWidth: 5,
                          borderColor: c.bg,
                        }}
                      >
                        <Icon name="plus" size={30} color="#FFFFFF" />
                      </Gradient>
                    </Pressable>
                  </View>
                );
              const on = tab === t.key || tab === t.also;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => setTab(t.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  style={{ flex: 1, alignItems: "center", paddingVertical: 8 }}
                >
                  <Icon
                    name={on ? t.icon : t.iconOff}
                    size={24}
                    color={on ? c.primary : c.faint}
                  />
                  <Text
                    style={{
                      fontSize: 11,
                      marginTop: 3,
                      color: on ? c.primary : c.faint,
                      fontWeight: on ? "800" : "600",
                    }}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
        {/* The lock covers the screens instead of replacing them, so a half-filled form survives a lock.
            It is a Modal so it also covers any dialog that was open. */}
        <Modal
          visible={showLock}
          animationType="none"
          statusBarTranslucent
          onRequestClose={() => BackHandler.exitApp()}
        >
          <LockScreen
            onUnlock={() => setLocked(false)}
            onUnavailable={lockUnavailable}
          />
        </Modal>
      </View>
    </NavCtx.Provider>
  );
}

function ThemedRoot() {
  const s = useStore();
  return (
    <ThemeProvider mode={s.meta.theme ?? "auto"}>
      <Root />
    </ThemeProvider>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });
  // wait for the bundled font (it loads from the app itself, no internet); on an error carry on with the phone's font
  if (!fontsLoaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <StoreProvider>
          <ThemedRoot />
        </StoreProvider>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, Text, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Last line of defence: if any screen throws while drawing, show this instead of a blank screen. It uses no app context on purpose. */
export class ErrorBoundary extends React.Component<{ children?: React.ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: React.ErrorInfo) { console.error('FinTrack crashed:', error, info.componentStack); }
  render() {
    if (!this.state.error) return this.props.children;
    return <CrashScreen error={this.state.error} onRetry={() => this.setState({ error: null })} />;
  }
}

function CrashScreen({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const dark = useColorScheme() === 'dark';
  const insets = useSafeAreaInsets();
  const bg = dark ? '#0F1117' : '#F4F6FB', card = dark ? '#1A1D27' : '#FFFFFF', text = dark ? '#F2F4FA' : '#161A26', sub = dark ? '#9AA1B5' : '#5B6378', accent = '#5B6CFF';
  const [open, setOpen] = React.useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: bg, paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24, paddingHorizontal: 24, justifyContent: 'center' }}>
      <View style={{ backgroundColor: card, borderRadius: 28, padding: 26, alignItems: 'center' }}>
        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: '#F59F0022', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
          <MaterialCommunityIcons name="alert-circle-outline" size={38} color="#F59F00" />
        </View>
        <Text style={{ color: text, fontSize: 21, fontWeight: '800', textAlign: 'center' }}>Something went wrong</Text>
        <Text style={{ color: sub, fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: 10 }}>
          Your entries are stored on this phone and were not changed by this error. Try again; if it keeps happening, close the app fully and open it again.
        </Text>
        <Pressable onPress={onRetry} accessibilityRole="button" style={{ marginTop: 22, alignSelf: 'stretch', backgroundColor: accent, borderRadius: 16, minHeight: 52, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '800' }}>Try again</Text>
        </Pressable>
        <Pressable onPress={() => setOpen(!open)} hitSlop={10} style={{ marginTop: 16 }}>
          <Text style={{ color: sub, fontSize: 13, fontWeight: '600' }}>{open ? 'Hide details' : 'Show details'}</Text>
        </Pressable>
        {open && (
          <ScrollView style={{ maxHeight: 160, alignSelf: 'stretch', marginTop: 10, backgroundColor: bg, borderRadius: 12, padding: 12 }}>
            <Text selectable style={{ color: sub, fontSize: 12, fontFamily: 'monospace' }}>{error.name}: {error.message}</Text>
          </ScrollView>
        )}
      </View>
    </View>
  );
}

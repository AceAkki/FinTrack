import React, { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Btn, Icon, Sub, T, useTheme } from '../ui';
import { useModalAnim } from './anim';

/* ---------------------------------------------------------------- frame */
/** Centred card on a dimmed backdrop; scales and fades in. Used by every dialog in the app. */
export function DialogFrame({ visible, onClose, children, align = 'center' }: { visible: boolean; onClose: () => void; children?: React.ReactNode; align?: 'center' | 'top' }) {
  const { c } = useTheme();
  const { mounted, p } = useModalAnim(visible, 260, 170);
  if (!mounted) return null;
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,10,20,0.55)', opacity: p }]} />
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      <View pointerEvents="box-none" style={{ flex: 1, justifyContent: align === 'top' ? 'flex-start' : 'center', padding: 24, paddingTop: align === 'top' ? 90 : 24 }}>
        <Animated.View style={{ backgroundColor: c.card, borderRadius: 26, padding: 22, opacity: p, transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }, { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

/* ---------------------------------------------------------------- service */
export type DialogTone = 'info' | 'warn' | 'danger';
export interface DialogButton { text: string; kind?: 'primary' | 'danger' | 'ghost'; onPress?: () => void }
interface Spec { title: string; message?: string; tone: DialogTone; icon: string; buttons: DialogButton[] }

let listener: ((s: Spec | null) => void) | null = null;
let current: Spec | null = null;
const queue: Spec[] = [];

function pump() {
  if (current || !listener) return;
  const next = queue.shift();
  if (next) { current = next; listener(next); }
}
function show(spec: Spec) { queue.push(spec); pump(); }
function finished() { current = null; setTimeout(pump, 200); }

const DANGER_WORDS = /delete|erase|remove|wipe/i;

/** Ask before doing something that cannot be undone. Replaces the phone's own alert box. */
export function confirm(title: string, message: string, onYes: () => void, yesLabel = 'Delete') {
  const danger = DANGER_WORDS.test(yesLabel) || DANGER_WORDS.test(title);
  show({
    title, message, tone: danger ? 'danger' : 'warn', icon: danger ? 'trash-can-outline' : 'help-circle-outline',
    buttons: [{ text: 'Cancel', kind: 'ghost' }, { text: yesLabel, kind: danger ? 'danger' : 'primary', onPress: onYes }],
  });
}
/** A message with one OK button. The tone (icon and colour) follows the wording of the title. */
export function notice(title: string, message?: string, onOk?: () => void) {
  const bad = /not saved|went wrong|not a backup|damaged|failed|error/i.test(title);
  const warn = /needed|check|pick|already|in use|exists|not available|nothing found|turned off|can't|cannot/i.test(title);
  const tone: DialogTone = bad ? 'danger' : warn ? 'warn' : 'info';
  show({ title, message, tone, icon: bad ? 'alert-circle-outline' : warn ? 'alert-outline' : 'check-circle-outline', buttons: [{ text: 'OK', kind: 'primary', onPress: onOk }] });
}
/** A question with your own buttons (two side by side, three or more stacked). */
export function choose(title: string, message: string, buttons: DialogButton[], tone: DialogTone = 'info') {
  show({ title, message, tone, icon: tone === 'danger' ? 'alert-outline' : 'help-circle-outline', buttons });
}

/* ---------------------------------------------------------------- host */
/** Mount once, at the top of the app. Shows the queued dialogs one after another. */
export function DialogHost() {
  const { c } = useTheme();
  const [spec, setSpec] = useState<Spec | null>(null);
  const [open, setOpen] = useState(false);
  const specRef = useRef<Spec | null>(null);
  useEffect(() => {
    listener = (s) => { specRef.current = s; setSpec(s); setOpen(s != null); };
    pump();
    return () => { listener = null; };
  }, []);
  const close = (b?: DialogButton) => {
    setOpen(false);
    finished();
    b?.onPress?.();
  };
  const tone = spec?.tone ?? 'info';
  const col = tone === 'danger' ? c.red : tone === 'warn' ? c.amber : c.primary;
  const row = (spec?.buttons.length ?? 0) === 2;
  return (
    <DialogFrame visible={open && spec != null} onClose={() => close()}>
      {spec && (
        <View>
          <View style={{ alignItems: 'center', marginBottom: 14 }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: col + '1F', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={spec.icon} size={32} color={col} />
            </View>
          </View>
          <T weight="800" size={18.5} style={{ textAlign: 'center' }}>{spec.title}</T>
          {!!spec.message && <Sub style={{ textAlign: 'center', marginTop: 8, fontSize: 14.5, lineHeight: 21 }}>{spec.message}</Sub>}
          <View style={{ flexDirection: row ? 'row' : 'column', marginTop: 22 }}>
            {spec.buttons.map((b, i) => (
              <Btn key={b.text + i} title={b.text} kind={b.kind ?? 'primary'} onPress={() => close(b)}
                style={row ? { flex: 1, marginLeft: i === 0 ? 0 : 10 } : { marginTop: i === 0 ? 0 : 8 }} />
            ))}
          </View>
        </View>
      )}
    </DialogFrame>
  );
}

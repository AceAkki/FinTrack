import { Platform } from 'react-native';

type Notifications = typeof import('expo-notifications');

/** The sound of every notification. The file is built into the app through the expo-notifications plugin in app.json. */
export const SOUND = 'cash_register.wav';

/* Android fixes a channel's sound when the channel is first created, so changing SOUND later needs new channel ids here
   (and the old ids added to OLD_CHANNELS). */
export const CHANNELS = {
  budget: { id: 'budget-cash', name: 'Budget alerts' },
  reminders: { id: 'reminders-cash', name: 'Reminders' },
};
const OLD_CHANNELS = ['default', 'reminders'];

export async function ensureChannel(N: Notifications, which: keyof typeof CHANNELS): Promise<void> {
  if (Platform.OS !== 'android') return;
  for (const id of OLD_CHANNELS) await N.deleteNotificationChannelAsync(id).catch(() => {});
  await N.setNotificationChannelAsync(CHANNELS[which].id, { name: CHANNELS[which].name, importance: N.AndroidImportance.DEFAULT, sound: SOUND });
}

let handlerSet = false;
/** Without this, a notification that comes while the app is open is not shown and makes no sound. */
export function showWhileOpen(N: Notifications): void {
  if (handlerSet) return;
  handlerSet = true;
  N.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

/** Local notifications are optional: every call is wrapped so the app never crashes without them (e.g. in Expo Go). */
export async function notify(title: string, body: string): Promise<void> {
  try {
    const N = await import('expo-notifications');
    showWhileOpen(N);
    // Android 13+ only shows the permission prompt once the app has a notification channel,
    // so the channel must be created before asking.
    await ensureChannel(N, 'budget');
    const perm = await N.getPermissionsAsync();
    let granted = perm.granted;
    if (!granted && perm.canAskAgain) granted = (await N.requestPermissionsAsync()).granted;
    if (!granted) return;
    await N.scheduleNotificationAsync({ content: { title, body, sound: SOUND }, trigger: Platform.OS === 'android' ? { channelId: CHANNELS.budget.id } : null });
  } catch {
    /* notifications unavailable - ignore */
  }
}

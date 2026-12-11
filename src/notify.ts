import { Platform } from 'react-native';

let handlerSet = false;

/** Local notifications are optional: every call is wrapped so the app never crashes without them (e.g. in Expo Go). */
export async function notify(title: string, body: string): Promise<void> {
  try {
    const N = await import('expo-notifications');
    if (!handlerSet) {
      N.setNotificationHandler({
        handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
      });
      handlerSet = true;
    }
    // Android 13+ only shows the permission prompt once the app has a notification channel,
    // so the channel must be created before asking.
    if (Platform.OS === 'android') await N.setNotificationChannelAsync('default', { name: 'Budget alerts', importance: N.AndroidImportance.DEFAULT });
    const perm = await N.getPermissionsAsync();
    let granted = perm.granted;
    if (!granted && perm.canAskAgain) granted = (await N.requestPermissionsAsync()).granted;
    if (!granted) return;
    await N.scheduleNotificationAsync({ content: { title, body }, trigger: null });
  } catch {
    /* notifications unavailable - ignore */
  }
}

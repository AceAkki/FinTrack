/** Light touch feedback. Optional: if the haptics module is missing (or the phone has none) every call quietly does nothing. */
type H = typeof import('expo-haptics');
let lib: H | null | undefined;
async function get(): Promise<H | null> {
  if (lib === undefined) {
    try { lib = await import('expo-haptics'); } catch { lib = null; }
  }
  return lib;
}
/** A small tick: tabs, switches, picking something. */
export function tap(): void { void get().then((h) => h?.impactAsync(h.ImpactFeedbackStyle.Light)).catch(() => {}); }
/** A firmer tap: long press, swipe action opening. */
export function thud(): void { void get().then((h) => h?.impactAsync(h.ImpactFeedbackStyle.Medium)).catch(() => {}); }
/** Saved / done. */
export function success(): void { void get().then((h) => h?.notificationAsync(h.NotificationFeedbackType.Success)).catch(() => {}); }
/** Deleted / needs attention. */
export function warn(): void { void get().then((h) => h?.notificationAsync(h.NotificationFeedbackType.Warning)).catch(() => {}); }

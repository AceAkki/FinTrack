import { useCallback } from 'react';
import { snack } from './components/snackbar';
import { animateLayout } from './components/anim';
import { warn } from './haptics';
import { useStore } from './store';
import type { Tx } from './types';

/** Delete an entry, then offer "Undo" for a few seconds (puts it back exactly as it was). */
export function useDeleteEntry() {
  const s = useStore();
  return useCallback(async (t: Tx) => {
    animateLayout();
    await s.removeTx(t.id);
    warn();
    snack('Entry deleted', 'Undo', () => { void s.restoreTx(t); });
  }, [s]);
}

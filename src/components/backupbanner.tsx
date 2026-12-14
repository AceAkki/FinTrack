import React, { useState } from 'react';
import { View } from 'react-native';
import { backupJson, backupStatus } from '../backup';
import { shareFile } from '../files';
import { todayYmd } from '../format';
import { useStore } from '../store';
import { Badge, Btn, Card, FadeIn, notice, Sub, T, useTheme } from '../ui';

/** Home banner shown when a backup is due (backup reminder on, no working auto-backup, not snoozed today). */
export function BackupBanner() {
  const s = useStore();
  const { c } = useTheme();
  const [busy, setBusy] = useState(false);
  const today = todayYmd();
  const autoOk = s.meta.autoBackup === '1' && !!s.meta.autoBackupDir && !s.meta.autoBackupError;
  const st = backupStatus(s.meta, today);
  if (s.meta.backupRemind !== '1' || autoOk || !st.due || s.meta.backupSnooze === today) return null;
  const now = async () => {
    setBusy(true);
    try {
      await shareFile('Expense_Tracker_backup_' + today + '.json', backupJson(s), 'utf8', 'application/json');
      await s.setMeta('lastBackup', today);
    } catch (e) { notice('Backup failed', e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  return (
    <FadeIn y={8} duration={300} style={{ paddingHorizontal: 18, paddingTop: 6 }}>
      <Card pad={14} style={{ marginBottom: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Badge icon="cloud-upload-outline" color={c.amber} size={40} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <T weight="800" size={14.5}>Time to back up</T>
            <Sub>{s.meta.lastBackup ? 'Last backup ' + st.daysSince + (st.daysSince === 1 ? ' day' : ' days') + ' ago' : 'No backup yet'}</Sub>
          </View>
        </View>
        <View style={{ flexDirection: 'row', marginTop: 12 }}>
          <Btn small icon="content-save-outline" title="Back up now" onPress={now} disabled={busy} style={{ marginRight: 8 }} />
          <Btn small kind="ghost" title="Later" onPress={() => s.setMeta('backupSnooze', today)} disabled={busy} />
        </View>
      </Card>
    </FadeIn>
  );
}

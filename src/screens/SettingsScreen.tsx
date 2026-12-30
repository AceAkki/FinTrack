import { useState } from 'react';
import { Pressable, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { useNav } from '../nav';
import { PromptModal } from '../prompt';
import { useStore } from '../store';
import { Badge, Btn, Card, Chip, confirm, DateField, Gradient, Row, Screen, Seg, Sub, T, useTheme, notice, Toggle } from '../ui';
import { chipsSetting, type ChipsWhere } from '../components/quickchips';
import { ensureReminderPermission } from '../reminders';
import { NumberWheel } from '../components/numberwheel';
import { autoBackupDays, backupDays, backupStatus } from '../backup';
import { folderName, pickBackupFolder } from '../autobackup';
import { prettyDate, todayYmd } from '../format';
import { NudgeSettings } from '../components/nudgesettings';
import { RemindCheck } from '../components/remindcheck';

export default function SettingsScreen() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const [adding, setAdding] = useState(false);
  const themeLabel = s.meta.theme === 'dark' ? 'Dark' : s.meta.theme === 'light' ? 'Light' : 'Auto';

  const toggleLock = async (on: boolean) => {
    if (!on) { await s.setMeta('lock', '0'); return; }
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    if (level === LocalAuthentication.SecurityLevel.NONE) { notice('Not available', 'Set up a fingerprint, face or screen lock in your phone settings first.'); return; }
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Confirm to turn on app lock' });
    if (r.success) await s.setMeta('lock', '1');
  };
  const startBackupClock = async () => {
    if (!s.meta.backupSince && !s.meta.lastBackup) await s.setMeta('backupSince', todayYmd());
  };
  const toggleBackupRemind = async (on: boolean) => {
    await s.setMeta('backupRemind', on ? '1' : '0');
    if (!on) return;
    await startBackupClock();
    if (!(await ensureReminderPermission())) notice('Notifications are off', 'Allow notifications for FinTrack in your phone settings. The reminder also shows on the Home screen.');
  };
  const chooseFolderAndBackup = async (): Promise<boolean> => {
    const f = await pickBackupFolder();
    if (!f) return false;
    await s.setMeta('autoBackupDir', f.uri);
    await s.setMeta('autoBackupError', '');
    return true;
  };
  const firstAutoBackup = async () => {
    const ok = await s.autoBackup(true);
    notice(ok ? 'Backup saved' : 'Could not save the backup', ok ? 'A backup file is now in your chosen folder. A new one is saved when the number of days you set has passed.' : 'FinTrack could not write to that folder. Choose the folder again.');
  };
  const toggleAuto = async (on: boolean) => {
    if (!on) { await s.setMeta('autoBackup', '0'); return; }
    if (!s.meta.autoBackupDir && !(await chooseFolderAndBackup())) return;
    await s.setMeta('autoBackup', '1');
    await startBackupClock();
    await firstAutoBackup();
  };
  const changeFolder = async () => { if (await chooseFolderAndBackup()) await firstAutoBackup(); };
  const due = (kind: 'remind' | 'auto') => { const st = backupStatus(s.meta, todayYmd(), kind); return st.due ? 'due now' : prettyDate(st.dueOn); };
  const savePayments = (list: string[]) => s.setMeta('payments', JSON.stringify(list));

  return (
    <Screen title="Settings" onBack={nav.pop}>
      <T weight="800" size={13} color={c.sub} style={{ marginLeft: 6, marginBottom: 8, letterSpacing: 0.6 }}>LOOK</T>
      <View style={{ flexDirection: 'row', marginBottom: 14, marginHorizontal: -5 }}>
        {(['auto', 'light', 'dark'] as const).map((m) => {
          const on = (s.meta.theme ?? 'auto') === m;
          return (
            <Pressable key={m} onPress={() => s.setMeta('theme', m)} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ flex: 1, padding: 5 }}>
              <View style={{ borderRadius: 18, padding: 6, borderWidth: 2, borderColor: on ? c.primary : 'transparent', backgroundColor: c.card }}>
                <View style={{ height: 74, borderRadius: 13, overflow: 'hidden', flexDirection: 'row' }}>
                  {(m === 'auto' ? ['light', 'dark'] : [m]).map((x) => (
                    <View key={x} style={{ flex: 1, backgroundColor: x === 'dark' ? '#090B12' : '#F2F4FA', padding: 6 }}>
                      <Gradient colors={x === 'dark' ? ['#1C2142', '#0D101C'] : ['#4B5BF6', '#8A4DF5']} style={{ height: 22, borderRadius: 6, marginBottom: 5 }} />
                      <View style={{ height: 10, borderRadius: 4, backgroundColor: x === 'dark' ? '#131725' : '#FFFFFF', marginBottom: 4 }} />
                      <View style={{ height: 10, width: '70%', borderRadius: 4, backgroundColor: x === 'dark' ? '#131725' : '#FFFFFF' }} />
                    </View>
                  ))}
                </View>
                <T weight={on ? '800' : '600'} size={13} color={on ? c.primary : c.text} style={{ textAlign: 'center', marginTop: 6, marginBottom: 2 }}>{m === 'auto' ? 'Auto' : m === 'light' ? 'Bright' : 'Dark'}</T>
              </View>
            </Pressable>
          );
        })}
      </View>

      <Card pad={6} style={{ paddingHorizontal: 14 }}>
        <Row left={<Badge icon="fingerprint" color="#4B5BF6" size={38} />} title="App lock" sub="Fingerprint, face or phone lock to open"
          right={<Toggle value={s.meta.lock === '1'} onValueChange={toggleLock} />} />
        <Row last left={<Badge icon="bell-ring" color="#F59F00" size={38} />} title="Budget alerts" sub="At 80% and when a category goes over"
          right={<Toggle value={s.meta.alerts !== '0'} onValueChange={(v) => s.setMeta('alerts', v ? '1' : '0')} />} />
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
          <Badge icon="flash-outline" color="#7048E8" size={38} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <T weight="700" size={15}>Quick add</T>
            <Sub>Your saved Recurring entries as one-tap chips</Sub>
          </View>
        </View>
        <View style={{ marginTop: 10 }}>
          <Seg<ChipsWhere> options={['off', 'add', 'home', 'both']} value={chipsSetting(s.meta.chips)} onChange={(v) => s.setMeta('chips', v)} labels={{ off: 'Off', add: 'Add screen', home: 'Home', both: 'Both' }} />
        </View>
        <Sub style={{ marginTop: 8 }}>On Home a tap adds the entry for today. On the Add screen a tap fills the form and you press Save.</Sub>
      </Card>

      <NudgeSettings>
        {(s.meta.cards || '{}') !== '{}' && (
          <Row left={<Badge icon="credit-card-clock-outline" color="#7048E8" size={38} />} title="Credit card bills" sub="3 days before and on the due day"
            right={<Toggle value={(s.meta.cardRemind ?? '1') === '1'} onValueChange={async (on) => { await s.setMeta('cardRemind', on ? '1' : '0'); if (on) await ensureReminderPermission(); }} />} />
        )}
        <Sub style={{ paddingBottom: 12 }}>Bill reminders are set on each entry under More → Recurring. Card bill dates are set on each card under More → Accounts.</Sub>
      </NudgeSettings>
      <RemindCheck />

      <Card pad={6} style={{ paddingHorizontal: 14 }}>
        <Row last={s.meta.backupRemind === '1'} left={<Badge icon="cloud-upload-outline" color="#1C7ED6" size={38} />} title="Backup reminder" sub="To save a copy off this phone"
          right={<Toggle value={s.meta.backupRemind === '1'} onValueChange={toggleBackupRemind} />} />
        {s.meta.backupRemind === '1' && (
          <View style={{ paddingBottom: 12 }}>
            <Sub style={{ textAlign: 'center' }}>Remind me every</Sub>
            <NumberWheel value={backupDays(s.meta)} label={'Backup reminder every ' + backupDays(s.meta) + ' days'} onChange={(n) => { void s.setMeta('backupDays', String(n)); }} />
            <Sub style={{ textAlign: 'center', marginTop: 4 }}>{(s.meta.lastBackup ? 'Last copy saved ' + prettyDate(s.meta.lastBackup) : 'No copy saved yet') + ' · next reminder ' + due('remind')}</Sub>
          </View>
        )}
      </Card>

      <Card pad={6} style={{ paddingHorizontal: 14 }}>
        <Row last left={<Badge icon="folder-sync-outline" color="#0CA678" size={38} />} title="Auto-backup"
          sub={s.meta.autoBackup === '1' && s.meta.autoBackupDir ? 'Saves into ' + folderName(s.meta.autoBackupDir) : 'Saves a file into a folder you choose'}
          right={<Toggle value={s.meta.autoBackup === '1'} onValueChange={toggleAuto} />} />
        {s.meta.autoBackup === '1' && (
          <View style={{ paddingBottom: 12 }}>
            <Sub style={{ textAlign: 'center' }}>Save a file every</Sub>
            <NumberWheel value={autoBackupDays(s.meta)} label={'Auto-backup every ' + autoBackupDays(s.meta) + ' days'} onChange={(n) => { void s.setMeta('autoBackupDays', String(n)); }} />
            <Sub style={{ textAlign: 'center', marginTop: 4 }}>{(s.meta.lastAutoBackup ? 'Last file ' + prettyDate(s.meta.lastAutoBackup) : 'No file saved yet') + ' · next ' + due('auto')}</Sub>
            {!!s.meta.autoBackupError && <T size={13} weight="600" color={c.red} style={{ textAlign: 'center', marginTop: 6 }}>Auto-backup failed: {s.meta.autoBackupError}</T>}
            <Btn small kind="ghost" icon="folder-outline" title="Change folder" onPress={changeFolder} style={{ marginTop: 10, alignSelf: 'center' }} />
            <Sub style={{ textAlign: 'center', marginTop: 8 }}>Runs when you open the app. Keeps the 5 newest files.</Sub>
          </View>
        )}
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
          <Badge icon="calendar-start" color="#12B886" size={38} />
          <T weight="700" size={15} style={{ marginLeft: 12 }}>Tracking start date</T>
        </View>
        <DateField label="Opening balances on the Accounts screen are as of this date" value={s.startDate} onChange={(v) => s.setMeta('startDate', v)} />
        <Sub>The monthly summary carries your balance forward from this date. Leave it on your first entry date unless you know your balance on another day.</Sub>
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
          <Badge icon="credit-card-outline" color="#E64980" size={38} />
          <T weight="700" size={15} style={{ marginLeft: 12, flex: 1 }}>Payment methods</T>
          <Btn small kind="ghost" icon="plus" title="Add" onPress={() => setAdding(true)} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {s.payments.map((p) => <Chip key={p} label={p} icon="close" onPress={() => confirm('Remove payment method?', p, () => savePayments(s.payments.filter((x) => x !== p)), 'Remove')} />)}
        </View>
        <Sub>Tap one to remove it.</Sub>
      </Card>
      <PromptModal visible={adding} title="New payment method" onCancel={() => setAdding(false)} onSubmit={(v) => { setAdding(false); const n = v.trim(); if (n && !s.payments.includes(n)) savePayments([...s.payments, n]); }} />
    </Screen>
  );
}

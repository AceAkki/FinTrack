import React, { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { pickBase64, pickText, shareFile, XLSX_MIME } from '../files';
import { todayYmd } from '../format';
import { useNav } from '../nav';
import { useStore } from '../store';
import { buildWorkbook, parseWorkbook } from '../xlsx';
import type { ImportData } from '../types';
import { backupToImport } from '../backup';
import { Btn, Card, confirm, Screen, Sub, T, useTheme, Badge, notice, choose } from '../ui';

export default function DataScreen() {
  const s = useStore();
  const nav = useNav();
  const { c } = useTheme();
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); } catch (e) { notice('Something went wrong', e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };

  const importExcel = () => run(async () => {
    const b64 = await pickBase64();
    if (!b64) return;
    const d = parseWorkbook(b64);
    if (!d.tx.length && !d.mains.length) { notice('Nothing found', 'This file has no Transactions or Categories sheet in the tracker layout.'); return; }
    const skippedMsg = d.skipped ? '\n\n' + d.skipped + (d.skipped === 1 ? ' row has' : ' rows have') + ' a date but no amount the app can read, and will be left out. Check the Amount column of those rows in Excel.' : '';
    const msg = d.tx.length + ' transactions, ' + d.mains.length + ' categories, ' + d.accounts.length + ' accounts, ' + d.investments.length + ' investments, ' + d.budgets.length + ' budgets found.' + skippedMsg;
    choose('Import Excel', msg + '\n\nReplace everything in the app, or add only what is new?', [
      { text: 'Add new only', kind: 'primary', onPress: () => run(async () => { const n = await s.importData(d, 'merge'); notice('Done', n + ' new transactions added.'); }) },
      { text: 'Replace all', kind: 'danger', onPress: () => run(async () => { const n = await s.importData(d, 'replace'); notice('Done', n + ' transactions imported.'); }) },
      { text: 'Cancel', kind: 'ghost' },
    ]);
  });
  const exportExcel = () => run(async () => {
    const b64 = buildWorkbook({ tx: s.tx, mains: s.mains, accounts: s.accounts, investments: s.investments, budgets: s.budgets, startDate: s.startDate });
    await shareFile('Expense_Tracker_' + todayYmd() + '.xlsx', b64, 'base64', XLSX_MIME);
  });
  const backup = () => run(async () => {
    const json = JSON.stringify({ app: 'expense-tracker', version: 1, tx: s.tx, mains: s.mains, accounts: s.accounts, investments: s.investments, budgets: s.budgets, recurring: s.recurring, meta: s.meta });
    await shareFile('Expense_Tracker_backup_' + todayYmd() + '.json', json, 'utf8', 'application/json');
  });
  const restore = () => run(async () => {
    const text = await pickText();
    if (!text) return;
    let j: any;
    try { j = JSON.parse(text); } catch { notice('Not a backup', 'This file is not a valid backup.'); return; }
    if (j?.app !== 'expense-tracker' || !Array.isArray(j.tx)) { notice('Not a backup', 'This file is not an Expense Tracker backup.'); return; }
    let d: ImportData;
    try { d = backupToImport(j); } catch (e) { notice('Not a backup', 'This backup file is damaged: ' + (e instanceof Error ? e.message : String(e))); return; }
    confirm('Restore backup?', d.tx.length + ' transactions. This replaces everything now in the app (app lock stays as it is on this phone).', () => run(async () => {
      // one transaction: entries, categories, accounts, investments, budgets, recurring items and settings
      await s.importData(d, 'replace');
      notice('Restored', 'Backup restored.');
    }), 'Restore');
  });
  const wipe = () => confirm('Erase all data?', 'This deletes every entry, account, investment and budget on this phone. Export a backup first.', () => confirm('Really erase everything?', 'This cannot be undone.', () => run(() => s.wipe()), 'Erase all'), 'Continue');

  return (
    <Screen title="Import / Export" onBack={nav.pop}>
      {busy && <ActivityIndicator color={c.primary} style={{ marginBottom: 10 }} />}
      <Card style={{ marginBottom: 12 }}>
        <Head icon="bank-outline" color="#1971C2" title="Bank statement" />
        <Sub style={{ marginBottom: 12 }}>Match a bank statement to your entries, fill in payment methods and list the bank lines that have no entry yet.</Sub>
        <Btn title="Match a statement" icon="file-search-outline" onPress={() => nav.push({ name: 'statement' })} disabled={busy} />
      </Card>
      <Card>
        <Head icon="microsoft-excel" color="#2F9E44" title="Excel" />
        <Sub style={{ marginBottom: 12 }}>Import your tracker workbook (Transactions, Categories, Accounts, Investments and Budget sheets). Export gives an .xlsx in the same column order: paste columns A to J into the workbook's Transactions A to J, and Account / To Account into O and P.</Sub>
        <Btn title="Import Excel file" icon="file-import-outline" onPress={importExcel} disabled={busy} />
        <Btn title="Export to Excel" icon="file-export-outline" kind="ghost" onPress={exportExcel} disabled={busy} style={{ marginTop: 10 }} />
      </Card>
      <Card>
        <Head icon="cloud-upload-outline" color="#4B5BF6" title="Backup" />
        <Sub style={{ marginBottom: 12 }}>A backup file holds everything including recurring entries and settings. Save it to Drive or send it to yourself now and then.</Sub>
        <Btn title="Save a backup" icon="content-save-outline" onPress={backup} disabled={busy} />
        <Btn title="Restore from backup" icon="backup-restore" kind="ghost" onPress={restore} disabled={busy} style={{ marginTop: 10 }} />
      </Card>
      <Card>
        <Head icon="alert-octagon-outline" color="#E03131" title="Erase" />
        <Sub style={{ marginBottom: 12 }}>Deletes every entry, account, investment and budget on this phone.</Sub>
        <Btn title="Erase all data" icon="trash-can-outline" kind="danger" onPress={wipe} disabled={busy} />
      </Card>
    </Screen>
  );
}

function Head({ icon, color, title }: { icon: string; color: string; title: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
      <Badge icon={icon} color={color} size={38} />
      <T weight="800" size={16} style={{ marginLeft: 12 }}>{title}</T>
    </View>
  );
}

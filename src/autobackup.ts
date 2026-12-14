import { Directory, File } from 'expo-file-system';

const KEEP = 5;
const NAME = /^FinTrack_backup_\d{4}-\d{2}-\d{2}.*\.json$/;

/** Lets the user choose the folder once (Android's folder picker). Returns null if they cancel. */
export async function pickBackupFolder(): Promise<{ uri: string; name: string } | null> {
  try {
    const d = await Directory.pickDirectoryAsync();
    return { uri: d.uri, name: d.name };
  } catch { return null; }
}
export function folderName(uri: string): string {
  try { return decodeURIComponent(uri.split('/').pop() || '').split(':').pop() || 'chosen folder'; } catch { return 'chosen folder'; }
}

/** Writes today's backup into the chosen folder and removes old ones, keeping the newest few. Only files this app made are touched. */
export async function writeAutoBackup(dirUri: string, json: string, today: string): Promise<void> {
  const dir = new Directory(dirUri);
  const name = 'FinTrack_backup_' + today + '.json';
  for (const e of dir.list()) if (e instanceof File && e.name === name) e.delete();
  const f = dir.createFile(name, 'application/json');
  await f.write(json);
  const mine = dir.list().filter((e): e is File => e instanceof File && NAME.test(e.name)).sort((a, b) => (a.name < b.name ? 1 : -1));
  for (const old of mine.slice(KEEP)) { try { old.delete(); } catch { /* leave it */ } }
}

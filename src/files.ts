import { File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

async function pick(): Promise<File | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (r.canceled || !r.assets?.length) return null;
  return new File(r.assets[0].uri);
}
export async function pickBase64(): Promise<string | null> {
  const f = await pick();
  return f ? await f.base64() : null;
}
export async function pickText(): Promise<string | null> {
  const f = await pick();
  return f ? await f.text() : null;
}
/** Writes a file to the cache folder and opens the Android share sheet (Save to Drive / Files / WhatsApp ...). */
export async function shareFile(name: string, content: string, encoding: 'base64' | 'utf8', mime: string): Promise<void> {
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.create();
  await f.write(content, { encoding });
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device');
  await Sharing.shareAsync(f.uri, { mimeType: mime, dialogTitle: name });
}

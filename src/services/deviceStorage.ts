import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { supabase } from './supabase';

export const BUCKET = 'mlbb-files';
export const MAX_BYTES = 6 * 1024 * 1024;
export type FileKind = 'camera' | 'documents';
export type SavedFile = { name: string; path: string; kind: FileKind };

export async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error(error?.message ?? 'Silakan login kembali.');
  return data.user.id;
}

export async function uploadDeviceFile(uri: string, name: string, mime: string, kind: FileKind, size?: number) {
  if (size !== undefined && size > MAX_BYTES) throw new Error('Ukuran maksimal 6 MB.');
  const uid = await currentUserId();
  let bytes: ArrayBuffer;
  if (Platform.OS === 'web') {
    const response = await fetch(uri);
    if (!response.ok) throw new Error('File tidak bisa dibaca.');
    bytes = await response.arrayBuffer();
  } else {
    const file = new File(uri);
    if (!file.exists) throw new Error('File lokal tidak ditemukan. Pilih ulang file.');
    if (file.size > MAX_BYTES) throw new Error('Ukuran maksimal 6 MB.');
    bytes = await file.arrayBuffer();
  }
  if (!bytes.byteLength || bytes.byteLength > MAX_BYTES) throw new Error('File kosong atau melebihi 6 MB.');
  const safeName = name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100) || 'file';
  const path = `${uid}/${kind}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}-${safeName}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: mime, upsert: false });
  if (error) throw new Error(error.message);
  return path;
}

export async function listDeviceFiles(): Promise<SavedFile[]> {
  const uid = await currentUserId();
  const groups = await Promise.all((['camera', 'documents'] as const).map(async kind => {
    const prefix = `${uid}/${kind}`;
    const files: SavedFile[] = [];
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await supabase.storage.from(BUCKET).list(prefix, { limit: 100, offset, sortBy: { column: 'name', order: 'desc' } });
      if (error) throw new Error(error.message);
      for (const file of data ?? []) if (file.id) files.push({ name: file.name, path: `${prefix}/${file.name}`, kind });
      if (!data || data.length < 100) break;
    }
    return files;
  }));
  return groups.flat();
}

export async function signedFileUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60);
  if (error || !data) throw new Error(error?.message ?? 'Link tidak tersedia.');
  return data.signedUrl;
}

export async function saveLocation(latitude: number, longitude: number, accuracy: number | null) {
  const user_id = await currentUserId();
  const { error } = await supabase.from('device_locations').insert({ user_id, latitude, longitude, accuracy });
  if (error) throw new Error(error.message);
}

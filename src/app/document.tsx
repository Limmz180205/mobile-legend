import * as DocumentPicker from 'expo-document-picker';
import { useState } from 'react';
import { DeviceButton, DeviceBusy, DeviceMessage, DevicePage } from '../components/DeviceUI';
import { uploadDeviceFile, MAX_BYTES } from '../services/deviceStorage';

export default function DocumentScreen() {
  const [document, setDocument] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploaded, setUploaded] = useState(false);
  const [message, setMessage] = useState('');
  async function pickDocument() {
    setBusy(true); setMessage('');
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: '*/*', multiple: false, copyToCacheDirectory: true });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) throw new Error('Tidak ada file yang dipilih.');
      setDocument(asset); setUploaded(false);
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Gagal memilih file.'); }
    finally { setBusy(false); }
  }
  async function upload() {
    if (!document || busy || uploaded) return;
    setBusy(true); setMessage('');
    try {
      const path = await uploadDeviceFile(document.uri, document.name, document.mimeType || 'application/octet-stream', 'documents', document.size);
      setUploaded(true); setMessage(`Dokumen berhasil disimpan: ${path}`);
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Upload gagal.'); }
    finally { setBusy(false); }
  }
  return <DevicePage title="Dokumen Tim MLBB">
    <DeviceButton title="Pilih File" onPress={pickDocument} disabled={busy} />
    {document && <>
      <DeviceMessage>Nama: {document.name}</DeviceMessage>
      <DeviceMessage>Ukuran: {document.size === undefined ? 'Tidak diketahui' : `${document.size} bytes`}</DeviceMessage>
      <DeviceMessage>MIME: {document.mimeType || 'Tidak diketahui'}</DeviceMessage>
      <DeviceMessage>URI: {document.uri}</DeviceMessage>
      <DeviceButton title={uploaded ? 'Dokumen sudah tersimpan' : 'Upload Dokumen'} onPress={upload} disabled={busy || uploaded || (document.size ?? 0) > MAX_BYTES} />
      {(document.size ?? 0) > MAX_BYTES && <DeviceMessage>File terlalu besar (maksimal 6 MB).</DeviceMessage>}
    </>}
    {busy && <DeviceBusy />}{!!message && <DeviceMessage>{message}</DeviceMessage>}
  </DevicePage>;
}

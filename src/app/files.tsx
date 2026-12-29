import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Linking, View } from 'react-native';
import { DeviceButton, DeviceBusy, DeviceMessage, DevicePage, deviceStyles } from '../components/DeviceUI';
import { listDeviceFiles, SavedFile, signedFileUrl } from '../services/deviceStorage';

export default function FilesScreen() {
  const [files, setFiles] = useState<SavedFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const load = useCallback(async () => {
    setBusy(true); setMessage('');
    try { setFiles(await listDeviceFiles()); }
    catch (e) { setFiles([]); setMessage(e instanceof Error ? e.message : 'Gagal memuat file.'); }
    finally { setBusy(false); }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  async function open(file: SavedFile) {
    setBusy(true); setMessage('');
    try { await Linking.openURL(await signedFileUrl(file.path)); }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Gagal membuka file.'); }
    finally { setBusy(false); }
  }
  return <DevicePage title="File Saya">
    <DeviceButton title="Refresh File" onPress={load} disabled={busy} />
    {busy && <DeviceBusy />}{!!message && <DeviceMessage>{message}</DeviceMessage>}
    {!busy && !message && files.length === 0 && <DeviceMessage>Belum ada file tersimpan.</DeviceMessage>}
    {files.map(file => <View key={file.path} style={deviceStyles.panel}>
      <DeviceMessage>{file.kind === 'camera' ? 'Foto kamera' : 'Dokumen'}: {file.name}</DeviceMessage>
      <DeviceButton title="Buka File" disabled={busy} onPress={() => { void open(file); }} />
    </View>)}
  </DevicePage>;
}

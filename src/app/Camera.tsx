import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import { useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useCallback, useRef, useState } from 'react';
import { Image, Linking, View } from 'react-native';
import { DeviceButton, DeviceBusy, DeviceMessage, DevicePage } from '../components/DeviceUI';
import { uploadDeviceFile } from '../services/deviceStorage';

export default function CameraScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [ready, setReady] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploaded, setUploaded] = useState(false);
  const [message, setMessage] = useState('');
  const camera = useRef<CameraView>(null);
  const [focused, setFocused] = useState(false);
  useFocusEffect(useCallback(() => { setFocused(true); return () => { setFocused(false); setReady(false); }; }, []));

  async function capture() {
    if (!camera.current || !ready || busy) return;
    setBusy(true); setMessage('');
    try {
      const result = await camera.current.takePictureAsync({ quality: 0.65 });
      if (!result?.uri) throw new Error('Foto tidak tersedia.');
      setPhoto(result.uri); setUploaded(false); setReady(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Gagal mengambil foto.'); }
    finally { setBusy(false); }
  }
  async function upload() {
    if (!photo || uploaded || busy) return;
    setBusy(true); setMessage('');
    try {
      const path = await uploadDeviceFile(photo, 'match.jpg', 'image/jpeg', 'camera');
      setUploaded(true); setMessage(`Foto berhasil disimpan: ${path}`);
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Upload gagal.'); }
    finally { setBusy(false); }
  }
  return <DevicePage title="Kamera Pertandingan">
    {!permission ? <DeviceBusy /> : !permission.granted ? <>
      <DeviceMessage>Izinkan kamera untuk mengambil foto pertandingan.</DeviceMessage>
      <DeviceButton title={permission.canAskAgain ? 'Izinkan Kamera' : 'Buka Pengaturan Izin'} onPress={() => { void (permission.canAskAgain ? requestPermission() : Linking.openSettings()).catch(() => setMessage('Tidak dapat membuka izin kamera.')); }} />
    </> : photo ? <>
      <Image source={{ uri: photo }} style={{ width: '100%', height: 320, borderRadius: 12 }} resizeMode="contain" />
      <DeviceButton title={uploaded ? 'Foto sudah tersimpan' : 'Upload ke Supabase'} onPress={upload} disabled={busy || uploaded} />
      <DeviceButton title="Ambil ulang foto" disabled={busy} onPress={() => { setPhoto(null); setReady(false); setUploaded(false); setMessage(''); }} />
    </> : <>
      <View style={{ height: 360, overflow: 'hidden', borderRadius: 12 }}>
        {focused && <CameraView key={facing} ref={camera} style={{ flex: 1 }} facing={facing} onCameraReady={() => setReady(true)} onMountError={e => { setReady(false); setMessage(e.message); }} />}
      </View>
      <DeviceButton title="Ganti Kamera Depan / Belakang" disabled={busy} onPress={() => { setReady(false); setFacing(old => old === 'back' ? 'front' : 'back'); }} />
      <DeviceButton title="Ambil Foto" disabled={!ready || busy || !focused} onPress={capture} />
    </>}
    {busy && <DeviceBusy />}
    {!!message && <DeviceMessage>{message}</DeviceMessage>}
  </DevicePage>;
}

import * as Location from 'expo-location';
import { useState } from 'react';
import { DeviceButton, DeviceBusy, DeviceMessage, DevicePage } from '../components/DeviceUI';
import { saveLocation } from '../services/deviceStorage';

export default function LocationScreen() {
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState('');
  async function getLocation() {
    setBusy(true); setMessage('');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') throw new Error('Izin lokasi ditolak. Periksa pengaturan perangkat.');
      const result = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setLocation(result); setSaved(false);
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Gagal mengambil lokasi.'); }
    finally { setBusy(false); }
  }
  async function save() {
    if (!location || busy || saved) return;
    setBusy(true); setMessage('');
    try {
      const { latitude, longitude, accuracy } = location.coords;
      await saveLocation(latitude, longitude, accuracy);
      setSaved(true); setMessage('Lokasi berhasil disimpan ke database.');
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Gagal menyimpan lokasi.'); }
    finally { setBusy(false); }
  }
  return <DevicePage title="Lokasi Turnamen">
    <DeviceMessage>GPS hanya diakses saat tombol ditekan. Lokasi baru dikirim ke Supabase jika kamu memilih Simpan.</DeviceMessage>
    <DeviceButton title="Ambil Lokasi" onPress={getLocation} disabled={busy} />
    {location && <>
      <DeviceMessage>Latitude: {location.coords.latitude}</DeviceMessage>
      <DeviceMessage>Longitude: {location.coords.longitude}</DeviceMessage>
      <DeviceMessage>Accuracy: {location.coords.accuracy === null ? 'Tidak diketahui' : `${location.coords.accuracy} meter`}</DeviceMessage>
      <DeviceButton title={saved ? 'Lokasi sudah tersimpan' : 'Simpan Lokasi ke Supabase'} onPress={save} disabled={busy || saved} />
    </>}
    {busy && <DeviceBusy />}{!!message && <DeviceMessage>{message}</DeviceMessage>}
  </DevicePage>;
}

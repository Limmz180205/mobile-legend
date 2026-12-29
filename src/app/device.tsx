import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { DeviceButton, DeviceMessage, DevicePage } from '../components/DeviceUI';

export default function DeviceScreen() {
  const router = useRouter();
  return <DevicePage title="MLBB Device Access">
    <DeviceMessage>Dokumentasikan pertandingan, pilih dokumen tim, atau simpan lokasi turnamen.</DeviceMessage>
    <DeviceButton title="Kamera Pertandingan" onPress={() => router.push('/camera')} />
    <DeviceButton title="Pilih Dokumen / Screenshot" onPress={() => router.push('/document')} />
    <DeviceButton title="Lokasi Turnamen / GPS" onPress={() => router.push('/location')} />
    <DeviceButton title="File Saya (Supabase Storage)" onPress={() => router.push('/files')} />
    <DeviceButton title="Notifikasi & Push Token (Modul 6)" onPress={() => router.push('/notifications')} />
    <DeviceButton title="Uji Haptic Feedback" onPress={() => { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); }} />
    <DeviceMessage>Getaran bergantung pada dukungan perangkat dan pengaturan sistem.</DeviceMessage>
  </DevicePage>;
}

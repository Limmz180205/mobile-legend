import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, AppState, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useNotificationActivity } from "../context/NotificationContext";
import { useStats } from "../context/StatsContext";
import {
  cancelAllScheduledNotifications, cancelScheduledNotification, ensureNotificationPermission,
  getNotificationPermission, isAndroidExpoGo, listScheduledNotifications, getActiveNotificationChannel,
  permissionGranted, projectId, registerForPushNotificationsAsync, scheduleLocalNotification, supportsNotifications,
} from "../services/notificationService";
import { checkPushReceipt, sendPushMessage } from "../services/pushTransport";
import { destinationLabel, parseDelay, parseDestination, toPayload, type NotificationDestination } from "../utils/notificationPayload";

type Activity = { title: string; body: string; destination: NotificationDestination; at: number; source: string };
type Preset = { label: string; title: string; body: string; destination: NotificationDestination };

const PRESETS: Preset[] = [
  { label: "Favorit", title: "Cek pemain favorit", body: "Lihat kembali performa pemain favoritmu.", destination: { pathname: "/favorites" } },
  { label: "Review stats", title: "Waktunya review statistik", body: "Perbarui statistik pertandingan terakhirmu.", destination: { pathname: "/stats-form" } },
  { label: "Backup", title: "Pengingat backup", body: "Amankan statistik dengan membuat backup terbaru.", destination: { pathname: "/backup" } },
  { label: "Beranda", title: "MLBB Stats Hub", body: "Cek ringkasan statistik pemain hari ini.", destination: { pathname: "/" } },
];
const MAX_TITLE = 100;
const MAX_BODY = 250;
const dateLabel = (time: number) => new Date(time).toLocaleString("id-ID");
const errorText = (err: unknown) => err instanceof Error ? err.message : String(err);

function Action({ label, icon, onPress, disabled = false, kind = "primary" }: {
  label: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void; disabled?: boolean; kind?: "primary" | "secondary" | "danger";
}) {
  const primary = kind === "primary";
  const color = primary ? "#0b1020" : kind === "danger" ? "#fca5a5" : "#e2e8f0";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} style={({ pressed }) => [s.action, primary ? s.primary : s.secondary, kind === "danger" && s.danger, (disabled || pressed) && { opacity: disabled ? 0.45 : 0.8 }]}>
      <Ionicons name={icon} color={color} size={19} />
      <Text style={[s.actionText, { color }]}>{label}</Text>
    </Pressable>
  );
}

function Section({ title, icon, children }: { title: string; icon: keyof typeof Ionicons.glyphMap; children: ReactNode }) {
  return <View style={s.card}><View style={s.sectionTitle}><Ionicons name={icon} size={21} color="#facc15" /><Text style={s.heading}>{title}</Text></View>{children}</View>;
}

function Chip({ active, label, onPress, disabled }: { active: boolean; label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active, disabled }} onPress={onPress} disabled={disabled}
    style={[s.chip, active && s.chipActive, disabled && { opacity: 0.5 }]}>
    <Text style={[s.chipText, active && { color: "#0b1020" }]}>{label}</Text>
  </Pressable>;
}

function ActivityRow({ label, item }: { label: string; item: Activity | null }) {
  return <View style={s.activity}><Text style={s.label}>{label}</Text>
    {!item ? <Text style={s.muted}>Belum ada aktivitas.</Text> : <>
      <Text style={s.white}>{item.title}</Text>
      {!!item.body && <Text style={s.muted}>{item.body}</Text>}
      <Text style={s.muted}>{destinationLabel(item.destination)} • {dateLabel(item.at)}</Text>
      <Text style={s.green}>{item.source === "cold-start" ? "Cold start" : item.source === "tap" ? "Ketukan notifikasi" : "Diterima saat foreground"}</Text>
    </>}
  </View>;
}

export default function PushScreen() {
  const { playerId } = useLocalSearchParams<{ playerId?: string }>();
  const { players } = useStats();
  const { lastReceived, lastTapped } = useNotificationActivity();
  const [destination, setDestination] = useState<NotificationDestination>(
    playerId ? parseDestination({ screen: "/player/[id]", playerId }) : PRESETS[0].destination
  );
  const [title, setTitle] = useState(playerId ? "Review performa pemain" : PRESETS[0].title);
  const [body, setBody] = useState(playerId ? "Buka detail statistik pemain pilihanmu." : PRESETS[0].body);
  const [delay, setDelay] = useState("10");
  const [permission, setPermission] = useState<Notifications.NotificationPermissionsStatus | null>(null);
  const [exactAlarm, setExactAlarm] = useState<{ granted: boolean; canAskAgain: boolean } | null>(null);
  const [scheduled, setScheduled] = useState<Notifications.NotificationRequest[]>([]);
  const [token, setToken] = useState("");
  const [ticket, setTicket] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const lock = useRef(false);
  const mounted = useRef(true);

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const refresh = useCallback(async () => {
    if (!supportsNotifications) return;
    const [nextPermission, requests, exact] = await Promise.all([
      getNotificationPermission(), listScheduledNotifications(),
      Platform.OS === "android" ? Notifications.getExactAlarmPermissionsAsync().catch(() => null) : Promise.resolve(null),
    ]);
    if (mounted.current) {
      setPermission(nextPermission);
      setScheduled(requests);
      setExactAlarm(exact ? { granted: exact.granted, canAskAgain: exact.canAskAgain } : null);
      if (!permissionGranted(nextPermission)) {
        setToken("");
        setTicket("");
      }
    }
  }, []);

  const refreshQuietly = useCallback(() => {
    void refresh().catch((err) => {
      if (mounted.current) setNotice({ text: errorText(err), error: true });
    });
  }, [refresh]);

  useFocusEffect(useCallback(() => { refreshQuietly(); }, [refreshQuietly]));
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refreshQuietly();
    });
    return () => subscription.remove();
  }, [refreshQuietly]);
  useEffect(() => {
    if (!lastReceived) return;
    const timer = setTimeout(refreshQuietly, 300);
    return () => clearTimeout(timer);
  }, [lastReceived, refreshQuietly]);

  async function run(label: string, fn: () => Promise<string>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(label);
    setNotice(null);
    try {
      const text = await fn();
      if (mounted.current) setNotice({ text, error: false });
    } catch (err) {
      if (mounted.current) setNotice({ text: errorText(err), error: true });
    } finally {
      if (mounted.current) {
        try { await refresh(); } catch (err) {
          if (mounted.current) setNotice({ text: "Gagal memperbarui status: " + errorText(err), error: true });
        }
      }
      lock.current = false;
      if (mounted.current) setBusy(null);
    }
  }

  function choosePreset(preset: Preset) {
    setDestination(preset.destination);
    setTitle(preset.title);
    setBody(preset.body);
  }
  function message() {
    if (!title.trim() || !body.trim()) throw new Error("Isi judul dan pesan terlebih dahulu.");
    return { title: title.trim(), body: body.trim() };
  }
  const disabled = !!busy;
  const permissionLabel = permission ? permissionGranted(permission) ? "Diizinkan" : "Belum diizinkan" : notice?.error ? "Gagal diperiksa" : "Memeriksa...";
  const canRegister = !isAndroidExpoGo && Device.isDevice && typeof projectId === "string" && !!projectId;

  return (
    <View style={s.page}>
    <ScrollView style={{ flex: 1 }} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <View style={s.hero}>
        <View style={s.heroIcon}><Ionicons name="notifications" size={31} color="#facc15" /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.heroTitle}>Pusat Notifikasi</Text>
          <Text style={s.muted}>Kelola pengingat statistik, favorit, dan backup.</Text>
        </View>
      </View>

      {!supportsNotifications ? <Section title="Perangkat tidak didukung" icon="phone-portrait-outline">
        <Text style={s.muted}>Buka aplikasi ini di Android atau iOS untuk menjalankan notifikasi sistem. Fitur statistik dan backup tetap dapat digunakan di web.</Text>
      </Section> : <>
        <Section title="Izin notifikasi" icon="shield-checkmark-outline">
          <View style={s.statusRow}><Text style={s.muted}>Status izin sistem</Text><Text style={permission && permissionGranted(permission) ? s.green : s.yellow}>{permissionLabel}</Text></View>
          {Platform.OS === "android" && <Text style={s.muted}>Channel: {getActiveNotificationChannel() ? "Pengingat MLBB Stats • Prioritas tinggi" : "Bawaan sistem (fallback)"}</Text>}
          <Action label="Aktifkan notifikasi" icon="checkmark-circle-outline" disabled={disabled}
            onPress={() => void run("Meminta izin", async () => { await ensureNotificationPermission(); return "Izin notifikasi aktif."; })} />
          <Action label="Pengaturan aplikasi" icon="settings-outline" kind="secondary" disabled={disabled}
            onPress={() => void run("Membuka pengaturan", async () => { await Linking.openSettings(); return "Aktifkan izin notifikasi di pengaturan lalu kembali."; })} />
          {Platform.OS === "android" && exactAlarm?.granted === false && <>
            <Text style={s.muted}>Izin alarm tepat waktu belum aktif. Pengingat tetap dapat dijadwalkan, tetapi Android dapat menundanya.</Text>
            {exactAlarm.canAskAgain ? <Action label="Izinkan alarm tepat waktu" icon="alarm-outline" kind="secondary" disabled={disabled}
              onPress={() => void run("Izin alarm", async () => { const result = await Notifications.requestExactAlarmPermissionsAsync(); return result.granted ? "Izin alarm aktif." : "Periksa pengaturan Alarm & pengingat. Waktu pengiriman dapat tertunda."; })} /> : <Text style={s.muted}>Izin alarm tidak dapat diminta dari build ini. Untuk demo tepat waktu gunakan development build.</Text>}
          </>}
        </Section>

        <Section title="Buat pengingat" icon="calendar-outline">
          <Text style={s.label}>Tujuan ketika notifikasi diketuk</Text>
          <View style={s.chips}>
            {PRESETS.map((p) => <Chip key={p.label} disabled={disabled} active={destination.pathname === p.destination.pathname} label={p.label} onPress={() => choosePreset(p)} />)}
          </View>
          <Text style={s.label}>Detail pemain (opsional)</Text>
          {players.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexDirection: "row", gap: 7 }}>
            {players.map((player) => <Chip key={String(player.id)} disabled={disabled}
              active={destination.pathname === "/player/[id]" && destination.params.id === String(player.id)} label={player.name}
              onPress={() => choosePreset({ label: player.name, title: "Review " + player.name, body: "Lihat statistik terbaru " + player.name + ".", destination: { pathname: "/player/[id]", params: { id: String(player.id), tab: "stats" } } })} />)}
          </ScrollView> : <Text style={s.muted}>Belum ada pemain. Pilih salah satu tujuan di atas.</Text>}
          <Text style={s.green}>Tujuan: {destinationLabel(destination)}</Text>
          <Text style={s.label}>Judul</Text>
          <TextInput style={s.input} value={title} onChangeText={setTitle} editable={!disabled} maxLength={MAX_TITLE} placeholder="Judul notifikasi" placeholderTextColor="#64748b" />
          <Text style={s.label}>Pesan</Text>
          <TextInput style={[s.input, { minHeight: 75, textAlignVertical: "top" }]} multiline value={body} onChangeText={setBody} editable={!disabled} maxLength={MAX_BODY} placeholder="Isi notifikasi" placeholderTextColor="#64748b" />
          <Action label="Kirim notifikasi lokal sekarang" icon="flash-outline" disabled={disabled}
            onPress={() => void run("Mengirim lokal", async () => { const m = message(); await scheduleLocalNotification(m.title, m.body, destination); return "Notifikasi lokal diserahkan ke sistem. Ketuk banner untuk membuka tujuan."; })} />
          <Text style={s.label}>Jadwalkan dalam (detik)</Text>
          <View style={s.chips}>{[5, 10, 30, 60, 300].map((n) => <Chip key={n} label={n < 60 ? n + " dtk" : n / 60 + " mnt"} active={delay === String(n)} disabled={disabled} onPress={() => setDelay(String(n))} />)}</View>
          <TextInput style={s.input} value={delay} onChangeText={setDelay} keyboardType="number-pad" maxLength={5} editable={!disabled} accessibilityLabel="Jumlah detik sebelum pengingat" />
          <Action label="Jadwalkan pengingat" icon="time-outline" disabled={disabled}
            onPress={() => void run("Menjadwalkan", async () => { const seconds = parseDelay(delay); const m = message(); await scheduleLocalNotification(m.title, m.body, destination, seconds); return "Pengingat dijadwalkan dalam " + seconds + " detik."; })} />
        </Section>

        <Section title={"Pengingat terjadwal (" + scheduled.length + ")"} icon="list-outline">
          {!scheduled.length ? <Text style={s.muted}>Belum ada pengingat yang menunggu.</Text> : scheduled.map((item) => {
            const target = parseDestination(item.content.data);
            const scheduledAt = item.content.data?.scheduledFor;
            return <View key={item.identifier} style={s.activity}>
              <Text style={s.white}>{item.content.title || "Pengingat"}</Text>
              <Text style={s.muted}>{item.content.body}</Text>
              <Text style={s.muted}>Tujuan: {destinationLabel(target)}</Text>
              {typeof scheduledAt === "number" && <Text style={s.muted}>Jadwal: {dateLabel(scheduledAt)}</Text>}
              <Text style={s.tiny} numberOfLines={1}>ID: {item.identifier}</Text>
              <Action label="Batalkan pengingat ini" icon="close-circle-outline" kind="danger" disabled={disabled}
                onPress={() => void run("Membatalkan pengingat", async () => { await cancelScheduledNotification(item.identifier); return "Pengingat dibatalkan."; })} />
            </View>;
          })}
          <Action label="Perbarui daftar" icon="refresh-outline" kind="secondary" disabled={disabled} onPress={refreshQuietly} />
          <Action label="Batalkan semua pengingat" icon="trash-outline" kind="danger" disabled={disabled || scheduled.length === 0}
            onPress={() => void run("Membatalkan semua", async () => { await cancelAllScheduledNotifications(); return "Seluruh pengingat yang menunggu telah dibatalkan."; })} />
        </Section>

        <Section title="Push jarak jauh" icon="cloud-outline">
          <View style={s.statusRow}><Text style={s.muted}>Perangkat</Text><Text style={s.white}>{Device.isDevice ? "Fisik" : "Emulator"}</Text></View>
          <View style={s.statusRow}><Text style={s.muted}>EAS Project ID</Text><Text style={projectId ? s.green : s.yellow}>{projectId ? "Terkonfigurasi" : "Belum ada"}</Text></View>
          {isAndroidExpoGo ? <Text style={s.warning}>Expo Go Android hanya mendukung notifikasi lokal. Instal development build untuk push jarak jauh.</Text>
            : !Device.isDevice ? <Text style={s.warning}>Gunakan HP fisik untuk pendaftaran token.</Text>
            : !projectId ? <Text style={s.warning}>Hubungkan proyek dengan EAS dan atur Firebase sesuai panduan README.</Text> : null}
          <Action label={token ? "Daftarkan ulang token" : "Daftarkan token push"} icon="key-outline" disabled={disabled || !canRegister}
            onPress={() => void run("Mendaftarkan token", async () => { setTicket(""); setToken(""); const result = await registerForPushNotificationsAsync(); if (mounted.current) setToken(result); return "Token Expo berhasil didapatkan."; })} />
          {token ? <>
            <Text selectable style={s.token}>{token}</Text>
            <Action label="Salin token" icon="copy-outline" kind="secondary" disabled={disabled}
              onPress={() => void run("Menyalin token", async () => { if (!await Clipboard.setStringAsync(token)) throw new Error("Gagal menyalin token."); return "Token disalin."; })} />
            <Text style={s.muted}>Kirim pesan formulir di atas melalui Expo Push Service ke HP ini. Untuk demo dari server, gunakan Expo Push Tool atau script di README.</Text>
            <Action label="Kirim push ke perangkat ini" icon="paper-plane-outline" disabled={disabled}
              onPress={() => void run("Mengirim push", async () => {
                await ensureNotificationPermission();
                const m = message();
                const result = await sendPushMessage({ to: token, ...m, data: toPayload(destination), channelId: getActiveNotificationChannel(), sound: "default", priority: "high" });
                if (mounted.current) setTicket(result);
                return "Expo menerima permintaan push. Ketuk banner jika muncul; tiket belum membuktikan pesan diterima HP.";
              })} />
          </> : <Text style={s.muted}>Token asli akan muncul setelah pendaftaran berhasil.</Text>}
          {ticket && <>
            <Text selectable style={s.token}>Tiket: {ticket}</Text>
            <Action label="Periksa receipt push" icon="receipt-outline" kind="secondary" disabled={disabled}
              onPress={() => void run("Memeriksa receipt", async () => { const receipt = await checkPushReceipt(ticket); if (receipt.status === "error") throw new Error(receipt.message); return receipt.message; })} />
          </>}
          <Action label="Buka Expo Push Tool" icon="open-outline" kind="secondary" disabled={disabled}
            onPress={() => void run("Membuka Expo Push Tool", async () => { await Linking.openURL("https://expo.dev/notifications"); return "Expo Push Tool dibuka."; })} />
        </Section>

        <Section title="Aktivitas notifikasi" icon="pulse-outline">
          <ActivityRow label="Terakhir diterima (foreground)" item={lastReceived} />
          <ActivityRow label="Terakhir diketuk (tap / cold start)" item={lastTapped} />
          <Text style={s.muted}>Notifikasi tidak membuka layar otomatis saat tiba. Navigasi terjadi ketika banner diketuk.</Text>
        </Section>
      </>}
    </ScrollView>
    {(busy || notice) && <View style={{ paddingHorizontal: 16, paddingBottom: 12, gap: 6 }}>
      {busy && <View style={s.busy}><ActivityIndicator color="#facc15" /><Text style={s.white}>{busy}...</Text></View>}
      {notice && <View accessibilityRole="alert" style={[s.notice, { borderColor: notice.error ? "#ef4444" : "#22c55e" }]}><Ionicons name={notice.error ? "alert-circle" : "information-circle"} size={20} color={notice.error ? "#fca5a5" : "#86efac"} /><Text style={[s.noticeText, { color: notice.error ? "#fca5a5" : "#86efac" }]}>{notice.text}</Text></View>}
    </View>}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#0b1020" },
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  hero: { flexDirection: "row", alignItems: "center", gap: 13, paddingVertical: 6 },
  heroIcon: { width: 56, height: 56, borderRadius: 16, backgroundColor: "#242431", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#66561c" },
  heroTitle: { fontSize: 24, color: "#facc15", fontWeight: "800" },
  card: { backgroundColor: "#151c34", borderColor: "#243055", borderWidth: 1, borderRadius: 16, padding: 15, gap: 10 },
  sectionTitle: { flexDirection: "row", gap: 9, alignItems: "center", marginBottom: 3 },
  heading: { color: "#f8fafc", fontSize: 18, fontWeight: "700", flex: 1 },
  label: { color: "#cbd5e1", fontWeight: "600", fontSize: 13 },
  muted: { color: "#9eacc3", fontSize: 13, lineHeight: 20 },
  tiny: { fontSize: 11, color: "#94a3b8" },
  white: { color: "#f8fafc", fontWeight: "600" },
  green: { color: "#86efac", fontWeight: "600", fontSize: 13 },
  yellow: { color: "#facc15", fontWeight: "600", fontSize: 13 },
  warning: { color: "#fde68a", backgroundColor: "#332c1d", padding: 10, borderRadius: 9, fontSize: 13, lineHeight: 20 },
  statusRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: "#34446e", backgroundColor: "#202d46", borderRadius: 18 },
  chipActive: { backgroundColor: "#facc15", borderColor: "#facc15" },
  chipText: { color: "#e2e8f0", fontSize: 13, fontWeight: "700" },
  input: { backgroundColor: "#0b1020", color: "#fff", borderWidth: 1, borderColor: "#34446e", borderRadius: 10, padding: 12, fontSize: 15 },
  action: { minHeight: 46, borderRadius: 10, padding: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  primary: { backgroundColor: "#facc15" },
  secondary: { backgroundColor: "#1d2945", borderWidth: 1, borderColor: "#34446e" },
  danger: { backgroundColor: "#302031", borderColor: "#7f3343", borderWidth: 1 },
  actionText: { fontSize: 14, fontWeight: "700", flexShrink: 1, textAlign: "center" },
  token: { fontFamily: "monospace", fontSize: 12, padding: 12, backgroundColor: "#0b1020", color: "#86efac", borderRadius: 10 },
  activity: { gap: 5, borderWidth: 1, borderColor: "#34446e", backgroundColor: "#10182b", borderRadius: 10, padding: 12 },
  busy: { flexDirection: "row", gap: 10, padding: 13, alignItems: "center" },
  notice: { flexDirection: "row", gap: 8, alignItems: "center", borderWidth: 1, borderRadius: 10, padding: 12, backgroundColor: "#10182b" },
  noticeText: { flex: 1, lineHeight: 20, fontSize: 13 },
});

import { Ionicons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { styles } from "../constants/styles";
import { useNotifications } from "../context/NotificationContext";
import { useStats } from "../context/StatsContext";
import { dialogService } from "../services/dialogService";
import {
  NotificationPayloadData,
  scheduleDailyReminderNotification,
  scheduleDelayedLocalNotification,
  triggerInstantLocalNotification,
} from "../services/notificationService";
import {
  triggerSelectionHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from "../utils/haptics";

type TargetPreset = "home" | "player" | "backup" | "push";

export default function LocalNotificationsScreen() {
  const router = useRouter();
  const { players } = useStats();
  const {
    scheduledNotifications,
    lastScheduledId,
    setLastScheduledId,
    refreshScheduledNotifications,
    cancelNotification,
    clearAllNotifications,
  } = useNotifications();

  const firstPlayerId = players[0] ? String(players[0].id) : "1";
  const firstPlayerName = players[0]?.name ?? "Kairi";

  const [title, setTitle] = useState<string>("Waktunya Update Stats MLBB!");
  const [body, setBody] = useState<string>(
    `Catat hasil match ${firstPlayerName} hari ini ke Supabase agar progres aman.`
  );
  const [delaySeconds, setDelaySeconds] = useState<string>("5");
  const [dailyHour, setDailyHour] = useState<string>("20");
  const [dailyMinute, setDailyMinute] = useState<string>("00");
  const [targetPreset, setTargetPreset] = useState<TargetPreset>("player");

  const buildPayloadData = (): NotificationPayloadData => {
    switch (targetPreset) {
      case "player":
        return {
          screen: "/player/[id]",
          playerId: firstPlayerId,
          tab: "stats",
          source: "local_notification",
        };
      case "backup":
        return { screen: "/backup", source: "local_notification" };
      case "push":
        return { screen: "/push", source: "local_notification" };
      default:
        return { screen: "/", source: "local_notification" };
    }
  };

  const handleInstant = async () => {
    try {
      const id = await triggerInstantLocalNotification(
        title.trim() || "Notifikasi Instan",
        body.trim() || "Ini adalah notifikasi lokal instan.",
        buildPayloadData()
      );
      setLastScheduledId(id);
      await triggerSuccessHaptic();
      await refreshScheduledNotifications();
      dialogService.alert(
        "Notifikasi Terpicu",
        `Notifikasi instan dikirim (ID: ${id}). Ketuk spanduk untuk menguji perutean dalam aplikasi.`
      );
    } catch (err: unknown) {
      await triggerWarningHaptic();
      dialogService.alert(
        "Gagal Memicu",
        err instanceof Error ? err.message : "Gagal memicu notifikasi instan."
      );
    }
  };

  const handleDelayed = async (customSeconds?: number) => {
    const sec = customSeconds ?? Number(delaySeconds);
    if (!Number.isFinite(sec) || sec < 1) {
      await triggerWarningHaptic();
      dialogService.alert("Input Tidak Valid", "Masukkan jumlah detik minimal 1.");
      return;
    }

    try {
      const id = await scheduleDelayedLocalNotification(
        sec,
        title.trim() || "Pengingat Match Tertunda",
        body.trim() || `Pengingat dijadwalkan ${sec} detik lalu.`,
        buildPayloadData()
      );
      setLastScheduledId(id);
      await triggerSuccessHaptic();
      await refreshScheduledNotifications();
      dialogService.alert(
        "Notifikasi Dijadwalkan",
        `Akan muncul dalam ${Math.round(sec)} detik.\nID: ${id}`
      );
    } catch (err: unknown) {
      await triggerWarningHaptic();
      dialogService.alert(
        "Gagal Menjadwalkan",
        err instanceof Error ? err.message : "Gagal menjadwalkan notifikasi."
      );
    }
  };

  const handleDailyReminder = async () => {
    const h = Number(dailyHour);
    const m = Number(dailyMinute);
    if (
      !Number.isInteger(h) ||
      !Number.isInteger(m) ||
      h < 0 ||
      h > 23 ||
      m < 0 ||
      m > 59
    ) {
      await triggerWarningHaptic();
      dialogService.alert(
        "Waktu Tidak Valid",
        "Jam harus 0-23 dan Menit harus 0-59."
      );
      return;
    }

    try {
      const id = await scheduleDailyReminderNotification(
        h,
        m,
        "Pengingat Harian MLBB Stats Hub",
        `Sudah pukul ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}! Cek win rate & backup data hari ini.`,
        buildPayloadData()
      );
      setLastScheduledId(id);
      await triggerSuccessHaptic();
      await refreshScheduledNotifications();
      dialogService.alert(
        "Alarm Harian Aktif",
        `Pengingat harian (DAILY) diset setiap pukul ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}.\nID: ${id}`
      );
    } catch (err: unknown) {
      await triggerWarningHaptic();
      dialogService.alert(
        "Gagal Mengatur Alarm",
        err instanceof Error ? err.message : "Gagal menjadwalkan alarm harian."
      );
    }
  };

  const handleCancelLast = async () => {
    if (!lastScheduledId) return;
    await cancelNotification(lastScheduledId);
    await triggerWarningHaptic();
    dialogService.alert(
      "Misi Dibatalkan",
      "Notifikasi terjadwal terakhir telah dibatalkan."
    );
  };

  const handleClearAll = async () => {
    await clearAllNotifications();
    await triggerWarningHaptic();
    dialogService.alert(
      "Tray Dibersihkan",
      "Semua notifikasi terjadwal dan di baki sistem telah dihapus."
    );
  };

  return (
    <ScrollView
      style={styles.detailContainer}
      contentContainerStyle={{ paddingBottom: 40 }}
    >
      <Stack.Screen options={{ title: "Notifikasi Lokal & Terjadwal" }} />

      {/* Nav switch Modul 6 */}
      <View style={localStyles.navRow}>
        <Pressable
          style={[styles.chip, styles.chipActive]}
          onPress={() => { }}
        >
          <Text style={[styles.chipText, styles.chipTextActive]}>
            Lokal & Terjadwal
          </Text>
        </Pressable>
        <Pressable
          style={styles.chip}
          onPress={() => router.replace("/push")}
        >
          <Text style={styles.chipText}>Token & Remote Push</Text>
        </Pressable>
        <Pressable
          style={styles.chip}
          onPress={() => router.replace("/alert-monitor")}
        >
          <Text style={styles.chipText}>Kondisi Data</Text>
        </Pressable>
        <Pressable
          style={styles.chip}
          onPress={() => router.replace("/notifications")}
        >
          <Text style={styles.chipText}>Log & Hub</Text>
        </Pressable>
      </View>

      {Platform.OS === "web" ? (
        <View style={[styles.authNoticeBox, { marginBottom: 12 }]}>
          <Text style={styles.authNoticeText}>
            ⚠️ Penjadwalan notifikasi lokal native hanya berjalan di Android/iOS (Expo Go atau Development Build).
          </Text>
        </View>
      ) : null}

      {/* Konten & Target Routing */}
      <View style={[styles.card, { marginBottom: 14 }]}>
        <Text style={localStyles.sectionTitle}>
          <Ionicons name="notifications-outline" size={16} color="#facc15" /> Konten & Muatan Rute
        </Text>

        <Text style={styles.authLabel}>Judul Notifikasi</Text>
        <TextInput
          style={styles.authInput}
          value={title}
          onChangeText={setTitle}
          placeholder="Judul peringatan..."
          placeholderTextColor="#64748b"
        />

        <Text style={styles.authLabel}>Isi Pesan</Text>
        <TextInput
          style={styles.authInput}
          value={body}
          onChangeText={setBody}
          placeholder="Isi pesan notifikasi..."
          placeholderTextColor="#64748b"
        />

        <Text style={styles.authLabel}>Tujuan Layar Saat Diketuk (data.screen)</Text>
        <View style={styles.filterRow}>
          {(
            [
              { key: "player", label: `Detail ${firstPlayerName}` },
              { key: "backup", label: "Backup & Restore" },
              { key: "push", label: "Layar Push" },
              { key: "home", label: "Home" },
            ] as { key: TargetPreset; label: string }[]
          ).map((opt) => {
            const active = targetPreset === opt.key;
            return (
              <Pressable
                key={opt.key}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => {
                  triggerSelectionHaptic();
                  setTargetPreset(opt.key);
                }}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Trigger Instan & Tertunda */}
      <View style={[styles.card, { marginBottom: 14 }]}>
        <Text style={localStyles.sectionTitle}>
          <Ionicons name="flash-outline" size={16} color="#facc15" /> Pemicu Instan & Timer Tertunda
        </Text>

        <Pressable
          style={[styles.primaryButton, localStyles.fullBtn]}
          onPress={handleInstant}
        >
          <Ionicons name="paper-plane-outline" size={18} color="#0b1020" />
          <Text style={styles.primaryButtonText}>
            Kirim Notifikasi Lokal Instan (trigger: null)
          </Text>
        </Pressable>

        <View style={localStyles.inlineRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.authLabel}>Tunda (Detik)</Text>
            <TextInput
              style={styles.authInput}
              keyboardType="numeric"
              value={delaySeconds}
              onChangeText={setDelaySeconds}
            />
          </View>
          <Pressable
            style={[
              styles.secondaryButton,
              { flex: 1.4, marginTop: 32, flexDirection: "row", gap: 6 },
            ]}
            onPress={() => handleDelayed()}
          >
            <Ionicons name="timer-outline" size={17} color="#facc15" />
            <Text style={[styles.secondaryButtonText, { color: "#facc15" }]}>
              Jadwalkan ({delaySeconds || 0}s)
            </Text>
          </Pressable>
        </View>

        <View style={localStyles.quickRow}>
          <Pressable
            style={[styles.secondaryButton, { flex: 1 }]}
            onPress={() => handleDelayed(5)}
          >
            <Text style={styles.secondaryButtonText}>Timer 5 Detik</Text>
          </Pressable>
          <Pressable
            style={[styles.secondaryButton, { flex: 1 }]}
            onPress={() => handleDelayed(15)}
          >
            <Text style={styles.secondaryButtonText}>Timer 15 Detik</Text>
          </Pressable>
        </View>
      </View>

      {/* Codelab 1: Pengingat Harian Berulang (DAILY) */}
      <View style={[styles.card, { marginBottom: 14 }]}>
        <Text style={localStyles.sectionTitle}>
          <Ionicons name="alarm-outline" size={16} color="#38bdf8" /> Pengingat Harian Berulang (DAILY)
        </Text>
        <Text style={localStyles.mutedNote}>
          Menggunakan trigger tipe SchedulableTriggerInputTypes.DAILY untuk pengingat rutin jam tertentu setiap hari.
        </Text>

        <View style={localStyles.inlineRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.authLabel}>Jam (0–23)</Text>
            <TextInput
              style={styles.authInput}
              keyboardType="numeric"
              value={dailyHour}
              onChangeText={setDailyHour}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.authLabel}>Menit (0–59)</Text>
            <TextInput
              style={styles.authInput}
              keyboardType="numeric"
              value={dailyMinute}
              onChangeText={setDailyMinute}
            />
          </View>
        </View>

        <Pressable
          style={[styles.secondaryButton, localStyles.fullBtn]}
          onPress={handleDailyReminder}
        >
          <Ionicons name="repeat-outline" size={18} color="#38bdf8" />
          <Text style={[styles.secondaryButtonText, { color: "#38bdf8", marginLeft: 8 }]}>
            Aktifkan Alarm Harian ({dailyHour.padStart(2, "0")}:{dailyMinute.padStart(2, "0")})
          </Text>
        </Pressable>
      </View>

      {/* Codelab 2: Pembatalan Notifikasi Terjadwal */}
      <View style={[styles.card, { marginBottom: 14 }]}>
        <View style={localStyles.rowBetween}>
          <Text style={localStyles.sectionTitle}>
            <Ionicons name="list-outline" size={16} color="#4ade80" /> Antrean Terjadwal ({scheduledNotifications.length})
          </Text>
          <Pressable onPress={refreshScheduledNotifications}>
            <Ionicons name="refresh" size={18} color="#94a3b8" />
          </Pressable>
        </View>

        {lastScheduledId ? (
          <Pressable
            style={[
              styles.secondaryButton,
              localStyles.fullBtn,
              { borderColor: "#f59e0b", backgroundColor: "rgba(245, 158, 11, 0.12)" },
            ]}
            onPress={handleCancelLast}
          >
            <Ionicons name="close-circle-outline" size={18} color="#fbbf24" />
            <Text style={[styles.secondaryButtonText, { color: "#fbbf24", marginLeft: 8 }]}>
              Batalkan Terakhir ({lastScheduledId.slice(0, 14)}...)
            </Text>
          </Pressable>
        ) : null}

        {scheduledNotifications.length === 0 ? (
          <Text style={[localStyles.mutedNote, { marginTop: 8 }]}>
            Belum ada notifikasi yang sedang menunggu di antrean sistem.
          </Text>
        ) : (
          scheduledNotifications.map((item) => (
            <View key={item.identifier} style={localStyles.queueItem}>
              <View style={{ flex: 1 }}>
                <Text style={localStyles.queueTitle}>
                  {item.content.title || "Tanpa Judul"}
                </Text>
                <Text style={localStyles.queueMeta} numberOfLines={1}>
                  ID: {item.identifier}
                </Text>
              </View>
              <Pressable
                style={localStyles.cancelPill}
                onPress={async () => {
                  await cancelNotification(item.identifier);
                  await triggerWarningHaptic();
                }}
              >
                <Text style={localStyles.cancelPillText}>Batalkan</Text>
              </Pressable>
            </View>
          ))
        )}

        <Pressable
          style={[
            styles.secondaryButton,
            localStyles.fullBtn,
            {
              marginTop: 12,
              borderColor: "#ef4444",
              backgroundColor: "rgba(239, 68, 68, 0.12)",
            },
          ]}
          onPress={handleClearAll}
        >
          <Ionicons name="trash-outline" size={17} color="#ef4444" />
          <Text style={[styles.secondaryButtonText, { color: "#ef4444", marginLeft: 8 }]}>
            Bersihkan Semua Antrean & Tray
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const localStyles = StyleSheet.create({
  navRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 10,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    color: "#facc15",
    fontSize: 15,
    fontWeight: "bold",
    marginBottom: 6,
  },
  fullBtn: {
    flex: 0,
    flexDirection: "row",
    marginRight: 0,
    marginTop: 10,
    paddingVertical: 12,
  },
  inlineRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
  },
  quickRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10,
  },
  mutedNote: {
    color: "#94a3b8",
    fontSize: 12,
    lineHeight: 18,
  },
  queueItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#243055",
    marginTop: 8,
  },
  queueTitle: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "bold",
  },
  queueMeta: {
    color: "#94a3b8",
    fontSize: 11,
    marginTop: 2,
  },
  cancelPill: {
    backgroundColor: "rgba(239, 68, 68, 0.16)",
    borderColor: "#ef4444",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginLeft: 10,
  },
  cancelPillText: {
    color: "#ef4444",
    fontSize: 12,
    fontWeight: "bold",
  },
});

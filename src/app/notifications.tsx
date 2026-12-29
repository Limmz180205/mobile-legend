import { Ionicons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { styles } from "../constants/styles";
import { useNotifications } from "../context/NotificationContext";

export default function NotificationsHubScreen() {
  const router = useRouter();
  const {
    expoPushToken,
    registrationInfo,
    scheduledNotifications,
    notificationLogs,
  } = useNotifications();

  return (
    <ScrollView
      style={styles.detailContainer}
      contentContainerStyle={{ paddingBottom: 40 }}
    >
      <Stack.Screen options={{ title: "Pusat Notifikasi (Modul 6)" }} />

      <View style={[styles.card, { marginBottom: 14 }]}>
        <Text style={localStyles.sectionTitle}>
          <Ionicons name="notifications" size={16} color="#facc15" /> Ringkasan Push & Lokal
        </Text>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Status Izin</Text>
          <Text style={styles.infoValue}>
            {registrationInfo?.permissionStatus ?? "Belum diminta"}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>ExponentPushToken</Text>
          <Text style={[styles.infoValue, { fontSize: 11, maxWidth: 185 }]} numberOfLines={1}>
            {expoPushToken ?? "Belum diambil"}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Antrean Terjadwal</Text>
          <Text style={styles.infoValue}>{scheduledNotifications.length} aktif</Text>
        </View>
        <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
          <Text style={styles.infoLabel}>Riwayat Event Sesi Ini</Text>
          <Text style={styles.infoValue}>{notificationLogs.length} log</Text>
        </View>
      </View>

      <Pressable
        style={[styles.primaryButton, localStyles.navBtn]}
        onPress={() => router.push("/local")}
      >
        <Ionicons name="alarm-outline" size={20} color="#0b1020" />
        <Text style={styles.primaryButtonText}>
          1. Notifikasi Lokal & Terjadwal (Instan / Timer / Daily)
        </Text>
      </Pressable>

      <Pressable
        style={[styles.secondaryButton, localStyles.navBtn]}
        onPress={() => router.push("/push")}
      >
        <Ionicons name="radio-outline" size={20} color="#facc15" />
        <Text style={[styles.secondaryButtonText, { color: "#facc15", marginLeft: 8 }]}>
          2. Token Push & Uji Push Jarak Jauh
        </Text>
      </Pressable>


      <View style={[styles.card, { marginTop: 16 }]}>
        <Text style={localStyles.sectionTitle}>
          <Ionicons name="pulse-outline" size={16} color="#4ade80" /> Aktivitas Penerima Notifikasi
        </Text>
        <Text style={localStyles.mutedNote}>
          Listener Foreground, Background/Tap, dan Cold-Start aktif di RootLayout (_layout.tsx) untuk merutekan payload JSON otomatis ke layar tujuan.
        </Text>

        {notificationLogs.length === 0 ? (
          <Text style={[localStyles.mutedNote, { marginTop: 10 }]}>
            Belum ada notifikasi yang diterima atau diketuk pada sesi ini.
          </Text>
        ) : (
          notificationLogs.map((log, idx) => (
            <View key={`${log.id}_${idx}`} style={localStyles.logItem}>
              <Text style={localStyles.logTitle}>
                [{log.lifecycle}] {log.title}
              </Text>
              <Text style={localStyles.mutedNote}>{log.body}</Text>
              <Text style={localStyles.logMeta}>
                {log.routedTo ? `Rute tujuan: ${log.routedTo} • ` : ""}
                {new Date(log.receivedAt).toLocaleTimeString("id-ID")}
              </Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const localStyles = StyleSheet.create({
  sectionTitle: {
    color: "#facc15",
    fontSize: 15,
    fontWeight: "bold",
    marginBottom: 8,
  },
  navBtn: {
    flex: 0,
    flexDirection: "row",
    marginRight: 0,
    marginTop: 10,
    paddingVertical: 14,
  },
  mutedNote: {
    color: "#94a3b8",
    fontSize: 12,
    lineHeight: 18,
  },
  logItem: {
    borderTopWidth: 1,
    borderTopColor: "#243055",
    paddingTop: 10,
    marginTop: 10,
  },
  logTitle: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "bold",
  },
  logMeta: {
    color: "#38bdf8",
    fontSize: 11,
    marginTop: 3,
  },
});

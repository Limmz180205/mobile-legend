import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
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
  ANDROID_TACTICAL_CHANNEL_ID,
  sendTestRemotePushViaExpo,
} from "../services/notificationService";
import {
  triggerSelectionHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from "../utils/haptics";

export default function PushNotificationScreen() {
  const router = useRouter();
  const { players } = useStats();
  const {
    expoPushToken,
    registrationInfo,
    isRegistering,
    notificationLogs,
    registerPushToken,
  } = useNotifications();

  const samplePlayerId = players[0] ? String(players[0].id) : "1";

  const [customTokenInput, setCustomTokenInput] = useState<string | null>(null);
  const targetToken = customTokenInput ?? expoPushToken ?? "";
  const [pushTitle, setPushTitle] = useState<string>(
    "Update Meta & Stats MLBB!"
  );
  const [pushBody, setPushBody] = useState<string>(
    "Ketuk notifikasi ini untuk langsung membuka detail statistik pemain."
  );
  const [payloadJson, setPayloadJson] = useState<string>(
    JSON.stringify({ screen: "/player/[id]", playerId: samplePlayerId, tab: "stats" }, null, 2)
  );
  const [sendingPush, setSendingPush] = useState<boolean>(false);

  const handleRegister = async () => {
    const res = await registerPushToken();
    if (res.token) {
      setCustomTokenInput(res.token);
      dialogService.alert(
        "Token Push Berhasil Diambil",
        `ExponentPushToken siap digunakan:\n${res.token}`
      );
    } else if (res.error) {
      await triggerWarningHaptic();
      dialogService.alert("Info Pendaftaran Token", res.error);
    }
  };

  const handleCopyToken = async () => {
    if (!expoPushToken) return;
    await Clipboard.setStringAsync(expoPushToken);
    await triggerSuccessHaptic();
    dialogService.alert("Disalin", "ExponentPushToken berhasil disalin ke clipboard.");
  };

  const handleCopySamplePayload = async () => {
    await Clipboard.setStringAsync(payloadJson);
    await triggerSelectionHaptic();
    dialogService.alert("Disalin", "JSON payload disalin untuk diuji di expo.dev/notifications.");
  };

  const handleSendRemotePush = async () => {
    let parsedData: Record<string, unknown> = { screen: "/push" };
    try {
      const candidate = JSON.parse(payloadJson);
      if (candidate && typeof candidate === "object") {
        parsedData = candidate as Record<string, unknown>;
      }
    } catch {
      await triggerWarningHaptic();
      dialogService.alert(
        "JSON Payload Tidak Valid",
        "Perbaiki format Data (JSON) sebelum mengirim push jarak jauh."
      );
      return;
    }

    setSendingPush(true);
    try {
      const res = await sendTestRemotePushViaExpo({
        to: targetToken,
        title: pushTitle,
        body: pushBody,
        data: parsedData,
      });

      if (res.success) {
        await triggerSuccessHaptic();
        dialogService.alert("Remote Push Terkirim", res.message);
      } else {
        await triggerWarningHaptic();
        dialogService.alert("Gagal Mengirim Push", res.message);
      }
    } finally {
      setSendingPush(false);
    }
  };

  return (
    <ScrollView
      style={styles.detailContainer}
      contentContainerStyle={{ paddingBottom: 40 }}
    >
      <Stack.Screen options={{ title: "Token & Remote Push" }} />

      {/* Nav switch Modul 6 */}
      <View style={localStyles.navRow}>
        <Pressable
          style={styles.chip}
          onPress={() => router.replace("/local")}
        >
          <Text style={styles.chipText}>Lokal & Terjadwal</Text>
        </Pressable>
        <Pressable style={[styles.chip, styles.chipActive]} onPress={() => {}}>
          <Text style={[styles.chipText, styles.chipTextActive]}>
            Token & Remote Push
          </Text>
        </Pressable>
        <Pressable
          style={styles.chip}
          onPress={() => router.replace("/notifications")}
        >
          <Text style={styles.chipText}>Log & Hub</Text>
        </Pressable>
      </View>

      {/* Step 1-4: Validasi Perangkat, Saluran Android, Izin & Token */}
      <View style={[styles.card, { marginBottom: 14 }]}>
        <Text style={localStyles.sectionTitle}>
          <Ionicons name="key-outline" size={16} color="#facc15" /> Pendaftaran ExponentPushToken
        </Text>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Status Perangkat</Text>
          <Text style={styles.infoValue}>
            {registrationInfo
              ? registrationInfo.isPhysicalDevice
                ? "Perangkat Fisik"
                : "Non-Fisik / Web / Emulator"
              : "Belum diperiksa"}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Saluran Android</Text>
          <Text style={[styles.infoValue, { fontSize: 12 }]}>
            {ANDROID_TACTICAL_CHANNEL_ID} (MAX)
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Status Izin</Text>
          <Text style={styles.infoValue}>
            {registrationInfo?.permissionStatus ?? "Belum diminta"}
          </Text>
        </View>
        <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
          <Text style={styles.infoLabel}>EAS Project ID</Text>
          <Text style={[styles.infoValue, { fontSize: 11, maxWidth: 190 }]} numberOfLines={1}>
            {registrationInfo?.projectId ?? "Default Expo Go / Belum diset"}
          </Text>
        </View>

        <View style={localStyles.tokenBox}>
          <Text style={localStyles.tokenLabel}>ExponentPushToken:</Text>
          <Text style={localStyles.tokenValue} selectable>
            {expoPushToken ?? "Belum terdaftar — tekan tombol di bawah"}
          </Text>
        </View>

        {registrationInfo?.error ? (
          <View style={styles.authNoticeBox}>
            <Text style={styles.authNoticeText}>{registrationInfo.error}</Text>
          </View>
        ) : null}

        <View style={localStyles.twoColRow}>
          <Pressable
            style={[styles.primaryButton, { flex: 1.3, marginRight: 0 }]}
            onPress={handleRegister}
            disabled={isRegistering}
          >
            {isRegistering ? (
              <ActivityIndicator color="#0b1020" size="small" />
            ) : (
              <>
                <Ionicons name="radio-outline" size={18} color="#0b1020" />
                <Text style={styles.primaryButtonText}>Ambil Token Push</Text>
              </>
            )}
          </Pressable>

          <Pressable
            style={[
              styles.secondaryButton,
              { flex: 0.9, flexDirection: "row", gap: 6, opacity: expoPushToken ? 1 : 0.5 },
            ]}
            onPress={handleCopyToken}
            disabled={!expoPushToken}
          >
            <Ionicons name="copy-outline" size={17} color="#facc15" />
            <Text style={[styles.secondaryButtonText, { color: "#facc15" }]}>
              Salin
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Step 5: Pengujian Push Jarak Jauh via Expo Push API / Web Tool */}
      <View style={[styles.card, { marginBottom: 14 }]}>
        <Text style={localStyles.sectionTitle}>
          <Ionicons name="cloud-upload-outline" size={16} color="#38bdf8" /> Pengujian Push Jarak Jauh
        </Text>
        <Text style={localStyles.mutedNote}>
          Anda dapat menguji lewat https://expo.dev/notifications menggunakan token di atas, atau langsung mengirim HTTP POST ke https://exp.host/--/api/v2/push/send di bawah ini:
        </Text>

        <Text style={styles.authLabel}>Target ExponentPushToken</Text>
        <TextInput
          style={styles.authInput}
          value={targetToken}
          onChangeText={setCustomTokenInput}
          placeholder="ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]"
          placeholderTextColor="#64748b"
          autoCapitalize="none"
        />

        <Text style={styles.authLabel}>Judul Push</Text>
        <TextInput
          style={styles.authInput}
          value={pushTitle}
          onChangeText={setPushTitle}
        />

        <Text style={styles.authLabel}>Isi Pesan Push</Text>
        <TextInput
          style={styles.authInput}
          value={pushBody}
          onChangeText={setPushBody}
        />

        <View style={[localStyles.rowBetween, { marginTop: 12 }]}>
          <Text style={[styles.authLabel, { marginTop: 0 }]}>
            Muatan Data (JSON Deep-Link)
          </Text>
          <Pressable onPress={handleCopySamplePayload}>
            <Text style={{ color: "#38bdf8", fontSize: 12, fontWeight: "bold" }}>
              Salin JSON
            </Text>
          </Pressable>
        </View>
        <TextInput
          style={[styles.authInput, { minHeight: 84, textAlignVertical: "top" }]}
          multiline
          value={payloadJson}
          onChangeText={setPayloadJson}
          autoCapitalize="none"
        />

        <View style={[styles.filterRow, { marginTop: 8 }]}>
          {[
            {
              label: "Detail Pemain",
              json: { screen: "/player/[id]", playerId: samplePlayerId, tab: "stats" },
            },
            { label: "Backup", json: { screen: "/backup" } },
            { label: "Profil", json: { screen: "/profile" } },
          ].map((preset) => (
            <Pressable
              key={preset.label}
              style={styles.chip}
              onPress={() => {
                triggerSelectionHaptic();
                setPayloadJson(JSON.stringify(preset.json, null, 2));
              }}
            >
              <Text style={styles.chipText}>Preset: {preset.label}</Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          style={[
            styles.primaryButton,
            localStyles.fullBtn,
            sendingPush && styles.authSubmitBtnDisabled,
          ]}
          onPress={handleSendRemotePush}
          disabled={sendingPush}
        >
          {sendingPush ? (
            <ActivityIndicator color="#0b1020" size="small" />
          ) : (
            <>
              <Ionicons name="send-outline" size={18} color="#0b1020" />
              <Text style={styles.primaryButtonText}>
                Kirim Test Remote Push (Expo API)
              </Text>
            </>
          )}
        </Pressable>
      </View>

      {/* Log Penerima & Perutean */}
      <View style={[styles.card, { marginBottom: 14 }]}>
        <Text style={localStyles.sectionTitle}>
          <Ionicons name="git-branch-outline" size={16} color="#4ade80" /> Log Penerima & Perutean ({notificationLogs.length})
        </Text>
        {notificationLogs.length === 0 ? (
          <Text style={localStyles.mutedNote}>
            Belum ada notifikasi masuk/diketuk pada sesi ini. Kirim notifikasi lokal atau push jarak jauh lalu amati log lifecycle di sini.
          </Text>
        ) : (
          notificationLogs.map((log, idx) => (
            <View key={`${log.id}_${idx}`} style={localStyles.logItem}>
              <Text style={localStyles.logBadge}>{log.lifecycle}</Text>
              <Text style={localStyles.logTitle}>{log.title}</Text>
              <Text style={localStyles.mutedNote}>{log.body}</Text>
              <Text style={localStyles.logMeta}>
                Payload: {JSON.stringify(log.data)}
                {log.routedTo ? ` → Rute: ${log.routedTo}` : ""}
              </Text>
            </View>
          ))
        )}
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
    marginBottom: 8,
  },
  tokenBox: {
    backgroundColor: "#0b1020",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#243055",
    padding: 12,
    marginTop: 10,
  },
  tokenLabel: {
    color: "#94a3b8",
    fontSize: 11,
    marginBottom: 4,
  },
  tokenValue: {
    color: "#4ade80",
    fontFamily: "monospace",
    fontSize: 12,
  },
  twoColRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  fullBtn: {
    flex: 0,
    flexDirection: "row",
    marginRight: 0,
    marginTop: 10,
    paddingVertical: 13,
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
    marginTop: 8,
  },
  logBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(56, 189, 248, 0.16)",
    color: "#38bdf8",
    fontSize: 10,
    fontWeight: "bold",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 4,
    textTransform: "uppercase",
  },
  logTitle: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "bold",
  },
  logMeta: {
    color: "#facc15",
    fontSize: 11,
    marginTop: 3,
    fontFamily: "monospace",
  },
});

import { Ionicons } from "@expo/vector-icons";
import type { DocumentPickerAsset } from "expo-document-picker";
import { Stack, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { styles } from "../constants/styles";
import { BackupSnapshot } from "../constants/types";
import { useAuth } from "../context/AuthContext";
import { useFavorites } from "../context/FavoritesContext";
import { useStats } from "../context/StatsContext";
import {
  DeviceMetadata,
  getDeviceMetadata,
} from "../services/deviceInfoService";
import { dialogService } from "../services/dialogService";
import { listAllBackups } from "../services/playerStatsService";
import {
  exportBackupToFile,
  parseBackupJson,
  pickAndReadBackupFile,
} from "../services/statsStorageService";
import {
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from "../utils/haptics";

function formatTime(iso: string | null): string {
  if (!iso) return "Belum ada";
  try {
    return new Date(iso).toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function BackupScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { favorites } = useFavorites();
  const {
    players,
    syncing,
    syncStatus,
    lastBackupAt,
    pendingSync,
    notice,
    createBackup,
    restoreBackup,
    syncNow,
  } = useStats();

  const [cloudBackups, setCloudBackups] = useState<BackupSnapshot[]>([]);
  const [localBackups, setLocalBackups] = useState<BackupSnapshot[]>([]);
  const [cloudAvailable, setCloudAvailable] = useState<boolean>(false);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<boolean>(false);

  const [pasteModalVisible, setPasteModalVisible] = useState<boolean>(false);
  const [pastedJson, setPastedJson] = useState<string>("");
  const [selectedDocument, setSelectedDocument] =
    useState<DocumentPickerAsset | null>(null);
  const [deviceMeta, setDeviceMeta] = useState<DeviceMetadata | null>(null);

  const loadBackupsHistory = useCallback(async () => {
    setLoadingHistory(true);
    const res = await listAllBackups(user?.id);
    setCloudBackups(res.cloudBackups);
    setLocalBackups(res.localBackups);
    setCloudAvailable(res.cloudAvailable);
    setLoadingHistory(false);
  }, [user?.id]);

  useEffect(() => {
    getDeviceMetadata().then(setDeviceMeta);
    listAllBackups(user?.id).then((res) => {
      setCloudBackups(res.cloudBackups);
      setLocalBackups(res.localBackups);
      setCloudAvailable(res.cloudAvailable);
      setLoadingHistory(false);
    });
  }, [user?.id]);

  const handleManualBackup = async () => {
    setBusyAction(true);
    try {
      const label = deviceMeta
        ? `Backup Manual (${deviceMeta.summaryLabel})`
        : "Backup Manual";
      const res = await createBackup(label);
      await triggerSuccessHaptic();
      dialogService.alert(
        res.cloudSaved ? "Backup Cloud & Lokal Sukses" : "Backup Lokal Sukses",
        res.message
      );
      await loadBackupsHistory();
    } finally {
      setBusyAction(false);
    }
  };

  const handleSyncToSupabase = async () => {
    setBusyAction(true);
    try {
      const res = await syncNow();
      if (res.synced) {
        await triggerSuccessHaptic();
      } else {
        await triggerWarningHaptic();
      }
      dialogService.alert(res.synced ? "Sinkronisasi Berhasil" : "Info Sync", res.message);
      await loadBackupsHistory();
    } finally {
      setBusyAction(false);
    }
  };

  const handleExportJson = async () => {
    setBusyAction(true);
    try {
      const favIds = favorites.map((f) => String(f));
      const res = await exportBackupToFile(
        players,
        favIds,
        user?.email ?? undefined,
        deviceMeta?.summaryLabel
      );
      if (res.success) {
        await triggerSuccessHaptic();
      } else {
        await triggerWarningHaptic();
      }
      dialogService.alert(res.success ? "Export Backup" : "Gagal Export", res.message);
    } catch (err: unknown) {
      await triggerWarningHaptic();
      dialogService.alert(
        "Gagal Export",
        err instanceof Error ? err.message : "Terjadi kesalahan saat mengekspor file"
      );
    } finally {
      setBusyAction(false);
    }
  };

  const confirmAndRestore = (
    snapPlayers: typeof players,
    snapFavs: string[],
    label: string
  ) => {
    const runRestore = async () => {
      setBusyAction(true);
      try {
        const res = await restoreBackup(snapPlayers, snapFavs, label);
        await triggerSuccessHaptic();
        dialogService.alert("Restore Selesai", res.message);
        await loadBackupsHistory();
      } finally {
        setBusyAction(false);
      }
    };

    const msg = `Pulihkan ${snapPlayers.length} data stats dari "${label}"? Snapshot pengaman data saat ini akan dibuat otomatis sebelum restore.`;
    if (Platform.OS === "web") {
      if (typeof window === "undefined" || window.confirm(msg)) {
        runRestore();
      }
    } else {
      Alert.alert("Konfirmasi Restore", msg, [
        { text: "Batal", style: "cancel" },
        { text: "Pulihkan", onPress: runRestore },
      ]);
    }
  };

  const handleImportFile = async () => {
    setBusyAction(true);
    try {
      const picked = await pickAndReadBackupFile();
      if (picked.canceled) return;
      if (picked.asset) {
        setSelectedDocument(picked.asset);
      }
      if (!picked.payload) {
        await triggerWarningHaptic();
        dialogService.alert("File Tidak Valid", picked.error || "Gagal membaca file backup.");
        return;
      }
      await triggerSuccessHaptic();
      confirmAndRestore(
        picked.payload.players,
        picked.payload.favorites,
        picked.fileName || "File JSON"
      );
    } catch (err: unknown) {
      await triggerWarningHaptic();
      dialogService.alert(
        "Gagal Import",
        err instanceof Error ? err.message : "Tidak dapat membaca file JSON"
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleImportPastedJson = () => {
    const parsed = parseBackupJson(pastedJson);
    if (!parsed) {
      triggerWarningHaptic();
      dialogService.alert(
        "JSON Tidak Valid",
        "Pastikan format JSON sesuai dengan hasil export MLBB Stats Hub."
      );
      return;
    }
    triggerSuccessHaptic();
    setPasteModalVisible(false);
    setPastedJson("");
    confirmAndRestore(parsed.players, parsed.favorites, "JSON Text Import");
  };

  const statusMeta =
    syncStatus === "synced"
      ? { color: "#4ade80", label: "Tersinkron ke Supabase + Backup Lokal" }
      : syncStatus === "table_missing"
        ? {
            color: "#fbbf24",
            label: "Backup Lokal Aktif (Tabel SQL Supabase Belum Dibuat)",
          }
        : {
            color: "#38bdf8",
            label: "Mode Backup Lokal (Menunggu Sinkronisasi)",
          };

  return (
    <ScrollView
      style={styles.detailContainer}
      contentContainerStyle={{ paddingBottom: 40 }}
    >
      <Stack.Screen options={{ title: "Backup & Restore Data" }} />

      {/* Status Card */}
      <View style={[styles.card, { marginBottom: 14 }]}>
        <View style={localStyles.rowBetween}>
          <Text style={localStyles.sectionTitle}>
            <Ionicons name="shield-checkmark" size={16} color="#facc15" /> Perlindungan Data
          </Text>
          {syncing || busyAction ? (
            <ActivityIndicator size="small" color="#facc15" />
          ) : null}
        </View>

        <View style={localStyles.statusPill}>
          <View
            style={[localStyles.statusDot, { backgroundColor: statusMeta.color }]}
          />
          <Text style={[localStyles.statusText, { color: statusMeta.color }]}>
            {statusMeta.label}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Total Stats Tersimpan</Text>
          <Text style={styles.infoValue}>{players.length} Pemain</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Auto-Backup Terakhir</Text>
          <Text style={[styles.infoValue, { fontSize: 12 }]}>
            {formatTime(lastBackupAt)}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Perangkat Aktif</Text>
          <Text style={[styles.infoValue, { fontSize: 12, maxWidth: 210 }]} numberOfLines={1}>
            {deviceMeta ? deviceMeta.summaryLabel : "Memeriksa perangkat..."}
          </Text>
        </View>
        <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
          <Text style={styles.infoLabel}>Antrean Sync Cloud</Text>
          <Text
            style={[
              styles.infoValue,
              { color: pendingSync ? "#fbbf24" : "#4ade80" },
            ]}
          >
            {pendingSync ? "Ada perubahan belum di-sync" : "Semua aman tersinkron"}
          </Text>
        </View>

        {notice ? (
          <View style={styles.authNoticeBox}>
            <Text style={styles.authNoticeText}>{notice}</Text>
          </View>
        ) : null}
      </View>

      {/* Metadata File Terpilih (Modul 5: expo-document-picker DocumentPickerAsset) */}
      {selectedDocument ? (
        <View style={[styles.card, { marginBottom: 14 }]}>
          <Text style={localStyles.sectionTitle}>
            <Ionicons name="document-text-outline" size={16} color="#38bdf8" /> Info File Terpilih (Document Picker)
          </Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Nama File</Text>
            <Text style={[styles.infoValue, { maxWidth: 200 }]} numberOfLines={1}>
              {selectedDocument.name}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Ukuran</Text>
            <Text style={styles.infoValue}>
              {selectedDocument.size
                ? `${selectedDocument.size} bytes`
                : "Tidak diketahui"}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>MIME Type</Text>
            <Text style={styles.infoValue}>
              {selectedDocument.mimeType ?? "Tidak diketahui"}
            </Text>
          </View>
          <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
            <Text style={styles.infoLabel}>URI</Text>
            <Text
              style={[styles.infoValue, { fontSize: 11, maxWidth: 210 }]}
              numberOfLines={2}
            >
              {selectedDocument.uri}
            </Text>
          </View>
        </View>
      ) : null}

      {/* Primary Backup Actions */}
      <View style={[styles.card, { marginBottom: 14 }]}>
        <Text style={localStyles.sectionTitle}>
          <Ionicons name="cloud-upload-outline" size={16} color="#facc15" /> Aksi Backup & Sync
        </Text>

        <Pressable
          style={[styles.primaryButton, localStyles.fullBtn]}
          onPress={handleManualBackup}
          disabled={busyAction}
        >
          <Ionicons name="save-outline" size={18} color="#0b1020" />
          <Text style={styles.primaryButtonText}>
            Buat Snapshot Backup (Cloud + Lokal)
          </Text>
        </Pressable>

        <Pressable
          style={[styles.secondaryButton, localStyles.fullBtn]}
          onPress={handleSyncToSupabase}
          disabled={busyAction}
        >
          <Ionicons name="sync-outline" size={18} color="#facc15" />
          <Text style={[styles.secondaryButtonText, { color: "#facc15", marginLeft: 8 }]}>
            Sync / Pulihkan Data Lokal ke Supabase
          </Text>
        </Pressable>

        <View style={localStyles.twoColRow}>
          <Pressable
            style={[styles.secondaryButton, localStyles.halfBtn]}
            onPress={handleExportJson}
            disabled={busyAction}
          >
            <Ionicons name="download-outline" size={17} color="#cbd5e1" />
            <Text style={[styles.secondaryButtonText, { marginLeft: 6, fontSize: 12 }]}>
              Export File JSON
            </Text>
          </Pressable>

          <Pressable
            style={[styles.secondaryButton, localStyles.halfBtn]}
            onPress={handleImportFile}
            disabled={busyAction}
          >
            <Ionicons name="folder-open-outline" size={17} color="#cbd5e1" />
            <Text style={[styles.secondaryButtonText, { marginLeft: 6, fontSize: 12 }]}>
              Import File JSON
            </Text>
          </Pressable>
        </View>

        <Pressable
          style={[styles.secondaryButton, localStyles.fullBtn, { marginTop: 8 }]}
          onPress={() => setPasteModalVisible(true)}
          disabled={busyAction}
        >
          <Ionicons name="code-slash-outline" size={16} color="#94a3b8" />
          <Text style={[styles.secondaryButtonText, { marginLeft: 8, fontSize: 12 }]}>
            Restore dari Teks JSON
          </Text>
        </Pressable>
      </View>

      {/* Cloud Snapshot History */}
      <View style={[styles.card, { marginBottom: 14 }]}>
        <View style={localStyles.rowBetween}>
          <Text style={localStyles.sectionTitle}>
            <Ionicons name="cloud-done-outline" size={16} color="#38bdf8" /> Riwayat Backup Cloud ({cloudBackups.length})
          </Text>
          <Pressable onPress={loadBackupsHistory}>
            <Ionicons name="refresh" size={18} color="#94a3b8" />
          </Pressable>
        </View>

        {loadingHistory ? (
          <ActivityIndicator color="#facc15" style={{ marginVertical: 12 }} />
        ) : !cloudAvailable ? (
          <Text style={localStyles.mutedNote}>
            Backup cloud belum tersedia (pastikan tabel SQL `player_stats_backups` sudah dijalankan di Supabase).
          </Text>
        ) : cloudBackups.length === 0 ? (
          <Text style={localStyles.mutedNote}>
            Belum ada snapshot cloud. Tekan "Buat Snapshot Backup" di atas.
          </Text>
        ) : (
          cloudBackups.map((snap) => (
            <View key={snap.id} style={localStyles.snapItem}>
              <View style={{ flex: 1 }}>
                <Text style={localStyles.snapTitle}>{snap.label}</Text>
                <Text style={localStyles.snapMeta}>
                  {snap.totalPlayers} pemain • {formatTime(snap.createdAt)}
                </Text>
              </View>
              <Pressable
                style={localStyles.restoreBtn}
                onPress={() =>
                  confirmAndRestore(snap.players, snap.favorites, snap.label)
                }
              >
                <Text style={localStyles.restoreBtnText}>Restore</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      {/* Local Snapshot History */}
      <View style={[styles.card, { marginBottom: 14 }]}>
        <Text style={localStyles.sectionTitle}>
          <Ionicons name="phone-portrait-outline" size={16} color="#4ade80" /> Riwayat Snapshot Lokal ({localBackups.length})
        </Text>
        <Text style={localStyles.mutedNote}>
          Otomatis tersimpan di perangkat (termasuk sebelum hapus/restore data).
        </Text>

        {localBackups.length === 0 ? (
          <Text style={[localStyles.mutedNote, { marginTop: 8 }]}>
            Belum ada riwayat snapshot lokal.
          </Text>
        ) : (
          localBackups.map((snap) => (
            <View key={snap.id} style={localStyles.snapItem}>
              <View style={{ flex: 1 }}>
                <Text style={localStyles.snapTitle}>{snap.label}</Text>
                <Text style={localStyles.snapMeta}>
                  {snap.totalPlayers} pemain • {formatTime(snap.createdAt)}
                </Text>
              </View>
              <Pressable
                style={localStyles.restoreBtn}
                onPress={() =>
                  confirmAndRestore(snap.players, snap.favorites, snap.label)
                }
              >
                <Text style={localStyles.restoreBtnText}>Restore</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      <Pressable
        style={[styles.secondaryButton, { flex: 0 }]}
        onPress={() => router.back()}
      >
        <Text style={styles.secondaryButtonText}>Kembali</Text>
      </Pressable>

      {/* Paste JSON Modal */}
      <Modal
        visible={pasteModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPasteModalVisible(false)}
      >
        <View style={localStyles.modalOverlay}>
          <View style={localStyles.modalCard}>
            <Text style={localStyles.sectionTitle}>Paste JSON Backup</Text>
            <Text style={localStyles.mutedNote}>
              Tempel isi file JSON backup MLBB Stats Hub untuk memulihkan data:
            </Text>
            <TextInput
              style={localStyles.jsonInput}
              multiline
              placeholder='{"version": 1, "players": [...]}'
              placeholderTextColor="#64748b"
              value={pastedJson}
              onChangeText={setPastedJson}
              textAlignVertical="top"
            />
            <View style={localStyles.twoColRow}>
              <Pressable
                style={[styles.secondaryButton, { flex: 1 }]}
                onPress={() => setPasteModalVisible(false)}
              >
                <Text style={styles.secondaryButtonText}>Batal</Text>
              </Pressable>
              <Pressable
                style={[styles.primaryButton, { flex: 1, marginRight: 0 }]}
                onPress={handleImportPastedJson}
              >
                <Text style={[styles.primaryButtonText, { marginLeft: 0 }]}>
                  Restore JSON
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const localStyles = StyleSheet.create({
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  sectionTitle: {
    color: "#facc15",
    fontSize: 15,
    fontWeight: "bold",
    marginBottom: 8,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0b1020",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
    flex: 1,
  },
  fullBtn: {
    flex: 0,
    flexDirection: "row",
    marginRight: 0,
    marginTop: 8,
    paddingVertical: 12,
  },
  twoColRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
  },
  halfBtn: {
    flex: 1,
    flexDirection: "row",
    paddingVertical: 11,
  },
  mutedNote: {
    color: "#94a3b8",
    fontSize: 12,
    lineHeight: 18,
  },
  snapItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#243055",
    marginTop: 6,
  },
  snapTitle: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "bold",
  },
  snapMeta: {
    color: "#94a3b8",
    fontSize: 11,
    marginTop: 2,
  },
  restoreBtn: {
    backgroundColor: "rgba(250, 204, 21, 0.16)",
    borderColor: "#facc15",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginLeft: 10,
  },
  restoreBtnText: {
    color: "#facc15",
    fontSize: 12,
    fontWeight: "bold",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    padding: 16,
  },
  modalCard: {
    backgroundColor: "#151c34",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#243055",
  },
  jsonInput: {
    backgroundColor: "#0b1020",
    borderWidth: 1,
    borderColor: "#243055",
    borderRadius: 10,
    color: "#ffffff",
    padding: 10,
    height: 180,
    fontSize: 12,
    marginTop: 10,
    marginBottom: 12,
  },
});

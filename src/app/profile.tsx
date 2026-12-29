import { Ionicons } from "@expo/vector-icons";
import { Link, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import Loading from "../components/Loading";
import { styles } from "../constants/styles";
import { useAuth } from "../context/AuthContext";
import { useFavorites } from "../context/FavoritesContext";
import { useStats } from "../context/StatsContext";
import {
  DeviceMetadata,
  getDeviceMetadata,
} from "../services/deviceInfoService";
import { triggerWarningHaptic } from "../utils/haptics";
import { dialogService } from "../services/dialogService";
import { filterPlayers } from "../utils/helpers";

// ===== SCREEN: PROFIL SAYA (Modul 4 + Modul 5: Device Info) =====
export default function Profile() {
  const router = useRouter();
  const { user, signOut, authActionLoading } = useAuth();
  const { favorites } = useFavorites();
  const { players: allPlayers, loading, syncStatus } = useStats();
  const [deviceMeta, setDeviceMeta] = useState<DeviceMetadata | null>(null);

  useEffect(() => {
    getDeviceMetadata().then(setDeviceMeta);
  }, []);

  const favNames: string = filterPlayers(allPlayers, (p) =>
    favorites.some((f) => String(f) === String(p.id))
  )
    .map((p) => p.name)
    .join(", ");

  const performSignOut = async () => {
    try {
      const { error } = await signOut();
      if (error) { dialogService.alert("Logout gagal", error.message); return; }
      router.replace("/login");
    } catch (e) {
      dialogService.alert("Logout gagal", e instanceof Error ? e.message : "Coba kembali.");
    }
  };

  const handleSignOut = () => {
    triggerWarningHaptic();
    if (Platform.OS === "web") {
      const confirmed =
        typeof window !== "undefined"
          ? window.confirm("Apakah Anda yakin ingin keluar dari akun ini?")
          : true;
      if (confirmed) {
        performSignOut();
      }
    } else {
      Alert.alert(
        "Konfirmasi Keluar",
        "Apakah Anda yakin ingin keluar dari akun ini?",
        [
          { text: "Batal", style: "cancel" },
          {
            text: "Keluar",
            style: "destructive",
            onPress: performSignOut,
          },
        ]
      );
    }
  };

  return (
    <ScrollView style={styles.detailContainer}>
      <View style={{ alignItems: "center", marginBottom: 20 }}>
        <View
          style={{
            width: 80,
            height: 80,
            borderRadius: 40,
            backgroundColor: "#151c34",
            borderWidth: 2,
            borderColor: "#facc15",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 10,
          }}
        >
          <Ionicons name="person" size={40} color="#facc15" />
        </View>
        <Text style={styles.detailName}>Profil Pengguna</Text>

        {/* Badge Status Supabase Auth */}
        <View style={styles.authBadge}>
          <Ionicons name="checkmark-circle" size={14} color="#4ade80" />
          <Text style={styles.authBadgeText}>Terautentikasi (Supabase)</Text>
        </View>
      </View>

      {/* Informasi Akun Supabase */}
      <View style={[styles.card, { marginBottom: 16 }]}>
        <Text
          style={{
            color: "#facc15",
            fontSize: 15,
            fontWeight: "bold",
            marginBottom: 8,
          }}
        >
          <Ionicons name="shield" size={16} color="#facc15" /> Data Akun
        </Text>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Email</Text>
          <Text style={styles.infoValue}>{user?.email || "Tidak ada email"}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>User ID</Text>
          <Text style={[styles.infoValue, { fontSize: 11, maxWidth: 200 }]} numberOfLines={1}>
            {user?.id || "-"}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Terakhir Masuk</Text>
          <Text style={[styles.infoValue, { fontSize: 12 }]}>
            {user?.last_sign_in_at
              ? new Date(user.last_sign_in_at).toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "-"}
          </Text>
        </View>
      </View>

      {/* Statistik Aplikasi */}
      <View style={[styles.card, { marginBottom: 16 }]}>
        <Text
          style={{
            color: "#facc15",
            fontSize: 15,
            fontWeight: "bold",
            marginBottom: 8,
          }}
        >
          <Ionicons name="stats-chart" size={16} color="#facc15" /> Statistik Aplikasi
        </Text>
        {loading ? (
          <Loading message="Memuat info profil..." />
        ) : (
          <>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Aplikasi</Text>
              <Text style={styles.infoValue}>MLBB Stats Hub</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Jumlah Favorit</Text>
              <Text style={styles.infoValue}>{favorites.length}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Pemain Favorit</Text>
              <Text style={[styles.infoValue, { maxWidth: 200 }]} numberOfLines={2}>
                {favNames === "" ? "Belum ada pemain favorit" : favNames}
              </Text>
            </View>
          </>
        )}
      </View>

      {/* Informasi Perangkat (Modul 5: expo-device) */}
      <View style={[styles.card, { marginBottom: 16 }]}>
        <Text
          style={{
            color: "#facc15",
            fontSize: 15,
            fontWeight: "bold",
            marginBottom: 8,
          }}
        >
          <Ionicons name="phone-portrait-outline" size={16} color="#facc15" /> Info Perangkat (expo-device)
        </Text>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Merek / Pabrikan</Text>
          <Text style={styles.infoValue}>
            {deviceMeta ? `${deviceMeta.brand} (${deviceMeta.manufacturer})` : "Memuat..."}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Model Perangkat</Text>
          <Text style={styles.infoValue}>{deviceMeta?.modelName ?? "-"}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Sistem Operasi</Text>
          <Text style={styles.infoValue}>
            {deviceMeta ? `${deviceMeta.osName} ${deviceMeta.osVersion}` : "-"}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Tipe Perangkat</Text>
          <Text style={styles.infoValue}>{deviceMeta?.deviceTypeLabel ?? "-"}</Text>
        </View>
        <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
          <Text style={styles.infoLabel}>Status Hardware</Text>
          <Text style={[styles.infoValue, { color: deviceMeta?.isRealDevice ? "#4ade80" : "#fbbf24" }]}>
            {deviceMeta
              ? deviceMeta.isRealDevice
                ? "Perangkat Fisik / Web"
                : "Emulator / Simulator"
              : "-"}
          </Text>
        </View>
      </View>

      {/* Navigasi Cepat */}
      <Link
        href="/favorites"
        style={{ color: "#facc15", marginTop: 8, fontSize: 15, textAlign: "center" }}
      >
        Lihat Daftar Favorit
      </Link>

      <View style={{ marginTop: 20, marginBottom: 40, gap: 12 }}>
        {/* Tombol Backup & Restore */}
        <Pressable
          style={[
            styles.primaryButton,
            { flexDirection: "row", gap: 6, flex: 0, paddingVertical: 14, marginRight: 0 },
          ]}
          onPress={() => router.push("/backup")}
        >
          <Ionicons name="cloud-upload-outline" size={18} color="#0b1020" />
          <Text style={styles.primaryButtonText}>
            Backup & Restore Data ({syncStatus === "synced" ? "Tersinkron" : "Lokal"})
          </Text>
        </Pressable>

        {/* Tombol Pusat Notifikasi (Modul 6) */}
        <Pressable
          style={[
            styles.secondaryButton,
            { flexDirection: "row", gap: 6, flex: 0, paddingVertical: 14, cursor: "pointer" },
          ]}
          onPress={() => router.push("/notifications")}
        >
          <Ionicons name="notifications-outline" size={18} color="#38bdf8" />
          <Text style={[styles.secondaryButtonText, { color: "#38bdf8" }]}>
            Notifikasi & Token Push (Modul 6)
          </Text>
        </Pressable>

        {/* Tombol ke Home */}
        <Pressable
          style={[
            styles.secondaryButton,
            { flexDirection: "row", gap: 6, flex: 0, paddingVertical: 14, cursor: "pointer" },
          ]}
          onPress={() => router.push("/")}
        >
          <Ionicons name="home-outline" size={18} color="#cbd5e1" />
          <Text style={styles.secondaryButtonText}>Kembali ke Home</Text>
        </Pressable>

        {/* Tombol Logout (Supabase Auth Flow: Sign Out) */}
        <Pressable
          style={[
            styles.primaryButton,
            {
              backgroundColor: "rgba(239, 68, 68, 0.2)",
              borderColor: "#ef4444",
              borderWidth: 1,
              marginRight: 0,
              flex: 0,
              paddingVertical: 14,
              cursor: "pointer",
            },
          ]}
          onPress={handleSignOut}
          disabled={authActionLoading}
        >
          {authActionLoading ? (
            <ActivityIndicator color="#ef4444" size="small" />
          ) : (
            <>
              <Ionicons name="log-out-outline" size={18} color="#ef4444" />
              <Text style={[styles.primaryButtonText, { color: "#ef4444" }]}>
                Keluar (Sign Out)
              </Text>
            </>
          )}
        </Pressable>
      </View>
    </ScrollView>
  );
}

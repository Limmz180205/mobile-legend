import { Ionicons } from "@expo/vector-icons";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import ErrorMessage from "../../components/ErrorMessage";
import Loading from "../../components/Loading";
import { styles } from "../../constants/styles";
import { DetailTab, Player } from "../../constants/types";
import { useFavorites } from "../../context/FavoritesContext";
import { useStats } from "../../context/StatsContext";
import { dialogService } from "../../services/dialogService";
import { getPlayerStatById } from "../../services/playerStatsService";
import {
  triggerImpactHaptic,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from "../../utils/haptics";
import {
  getGrade,
  getKDA,
  getRoleColor,
  getWinRate,
} from "../../utils/helpers";

// ===== DYNAMIC ROUTE: file [id].tsx -> /player/1, /player/101, dst =====
export default function PlayerDetail() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const router = useRouter();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { players, removePlayer, syncing } = useStats();

  const contextPlayer = useMemo(
    () => players.find((p) => String(p.id) === String(id)) ?? null,
    [players, id]
  );

  const [fetchedPlayer, setFetchedPlayer] = useState<Player | null>(null);
  const [loading, setLoading] = useState<boolean>(!contextPlayer);
  const [error, setError] = useState<string | null>(null);

  const activeTab: DetailTab = tab === "profile" ? "profile" : "stats";

  useEffect(() => {
    if (!id || contextPlayer) {
      return;
    }

    let active = true;
    getPlayerStatById(String(id))
      .then((data) => {
        if (!active) return;
        if (!data) {
          setError("Pemain tidak ditemukan");
        } else {
          setFetchedPlayer(data);
        }
        setLoading(false);
      })
      .catch((err: Error) => {
        if (!active) return;
        setError(err.message || "Gagal mengambil detail pemain");
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, contextPlayer]);

  const player = contextPlayer ?? fetchedPlayer;

  const stats = useMemo(() => {
    if (!player) return null;
    const winRate = getWinRate(player);
    const kda = getKDA(player);
    return { winRate, kda, grade: getGrade(winRate, kda) };
  }, [player]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const switchTab = (t: DetailTab) => {
    triggerSelectionHaptic();
    router.setParams({ tab: t });
  };

  const performDelete = async () => {
    if (!player) return;
    const res = await removePlayer(String(player.id));
    await triggerSuccessHaptic();
    dialogService.alert("Dihapus", res.message);
    handleBack();
  };

  const handleDelete = () => {
    if (!player) return;
    triggerWarningHaptic();
    const msg = `Hapus stats "${player.name}"? Snapshot backup otomatis dibuat sebelum penghapusan agar data tetap bisa dipulihkan.`;

    if (Platform.OS === "web") {
      if (typeof window === "undefined" || window.confirm(msg)) {
        performDelete();
      }
    } else {
      Alert.alert("Hapus Stats Pemain", msg, [
        { text: "Batal", style: "cancel" },
        { text: "Hapus", style: "destructive", onPress: performDelete },
      ]);
    }
  };

  if (loading && !player) {
    return (
      <View style={[styles.detailContainer, { justifyContent: "center" }]}>
        <Stack.Screen options={{ title: "Memuat Detail..." }} />
        <Loading message="Mengambil data detail pemain dari Supabase..." />
      </View>
    );
  }

  if ((error && !player) || !player || !stats) {
    return (
      <View style={[styles.detailContainer, { justifyContent: "center" }]}>
        <Stack.Screen options={{ title: "Pemain Tidak Ditemukan" }} />
        <ErrorMessage
          message={error || "Pemain tidak ditemukan"}
          onRetry={handleBack}
        />
      </View>
    );
  }

  const roleColor = getRoleColor(player.role);
  const fav = isFavorite(player.id);

  const rows: { label: string; value: string }[] =
    activeTab === "stats"
      ? [
          { label: "Total Match", value: `${player.matches}` },
          { label: "Menang", value: `${player.wins}` },
          { label: "Kill", value: `${player.kills}` },
          { label: "Death", value: `${player.deaths}` },
          { label: "Assist", value: `${player.assists}` },
          { label: "KDA", value: stats.kda.toFixed(2) },
        ]
      : [
          { label: "Tim", value: player.team },
          { label: "Role", value: player.role },
          { label: "Hero Utama", value: player.mainHero },
          { label: "Rank", value: player.rank },
          { label: "Badge", value: player.badge ?? "-" },
          { label: "Grade", value: stats.grade },
        ];

  return (
    <ScrollView
      style={styles.detailContainer}
      contentContainerStyle={{ paddingBottom: 40 }}
    >
      <Stack.Screen options={{ title: player.name }} />

      <View style={styles.detailHeader}>
        <Image
          source={{
            uri:
              player.avatar ||
              `https://picsum.photos/seed/${player.name}/200`,
          }}
          style={styles.detailAvatar}
        />
        <Text style={styles.detailName}>{player.name}</Text>
        <Text style={{ color: roleColor, fontWeight: "bold" }}>
          {player.role} • {player.mainHero}
        </Text>
      </View>

      <View style={styles.tabRow}>
        <Pressable
          style={[
            styles.tabButton,
            activeTab === "stats" && styles.tabButtonActive,
          ]}
          onPress={() => switchTab("stats")}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "stats" && styles.tabTextActive,
            ]}
          >
            Statistik
          </Text>
        </Pressable>
        <Pressable
          style={[
            styles.tabButton,
            activeTab === "profile" && styles.tabButtonActive,
          ]}
          onPress={() => switchTab("profile")}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "profile" && styles.tabTextActive,
            ]}
          >
            Profil
          </Text>
        </Pressable>
      </View>

      {activeTab === "stats" && (
        <View>
          <Text style={styles.infoLabel}>
            Win Rate: {stats.winRate.toFixed(1)}%
          </Text>
          <View style={styles.progressTrack}>
            <View
              style={{
                width: `${Math.min(stats.winRate, 100)}%`,
                height: "100%",
                backgroundColor: roleColor,
              }}
            />
          </View>
        </View>
      )}

      {rows.map((row) => (
        <View key={row.label} style={styles.infoRow}>
          <Text style={styles.infoLabel}>{row.label}</Text>
          <Text style={styles.infoValue}>{row.value}</Text>
        </View>
      ))}

      {/* CRUD Actions: Edit & Delete */}
      <View style={styles.actionRow}>
        <Pressable
          style={styles.primaryButton}
          onPress={() =>
            router.push({
              pathname: "/stats-form",
              params: { id: String(player.id) },
            })
          }
          disabled={syncing}
        >
          <Ionicons name="create-outline" size={18} color="#0b1020" />
          <Text style={styles.primaryButtonText}>Edit Stats</Text>
        </Pressable>

        <Pressable
          style={[
            styles.secondaryButton,
            {
              flexDirection: "row",
              gap: 6,
              borderColor: "#ef4444",
              backgroundColor: "rgba(239, 68, 68, 0.14)",
            },
          ]}
          onPress={handleDelete}
          disabled={syncing}
        >
          <Ionicons name="trash-outline" size={18} color="#ef4444" />
          <Text style={[styles.secondaryButtonText, { color: "#ef4444" }]}>
            Hapus
          </Text>
        </Pressable>
      </View>

      <View style={[styles.actionRow, { marginTop: 10 }]}>
        <Pressable
          style={[styles.secondaryButton, { flexDirection: "row", gap: 6, marginRight: 8 }]}
          onPress={() => {
            triggerImpactHaptic();
            toggleFavorite(player.id);
          }}
        >
          <Ionicons
            name={fav ? "heart" : "heart-outline"}
            size={18}
            color={fav ? "#ef4444" : "#cbd5e1"}
          />
          <Text style={styles.secondaryButtonText}>
            {fav ? "Hapus Favorit" : "Favorit"}
          </Text>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={handleBack}>
          <Text style={styles.secondaryButtonText}>Kembali</Text>
        </Pressable>
      </View>

      <Pressable
        style={[styles.secondaryButton, { marginTop: 10, flex: 0, flexDirection: "row", gap: 8 }]}
        onPress={() => router.push({ pathname: "/push", params: { playerId: String(player.id) } })}
      >
        <Ionicons name="notifications-outline" color="#facc15" size={18} />
        <Text style={styles.secondaryButtonText}>Ingatkan Review Pemain Ini</Text>
      </Pressable>

      <Pressable
        style={[styles.secondaryButton, { marginTop: 10, flex: 0 }]}
        onPress={() => router.push("/favorites")}
      >
        <Text style={styles.secondaryButtonText}>Lihat Daftar Favorit</Text>
      </Pressable>
    </ScrollView>
  );
}

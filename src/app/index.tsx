import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Button,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  TextInput,
  View,
} from "react-native";
import ErrorMessage from "../components/ErrorMessage";
import Loading from "../components/Loading";
import PlayerCard from "../components/PlayerCard";
import StatCard from "../components/StatCard";
import { styles } from "../constants/styles";
import { Player, Role, SummaryItem } from "../constants/types";
import { useFavorites } from "../context/FavoritesContext";
import { useStats } from "../context/StatsContext";
import {
  triggerImpactHaptic,
  triggerSelectionHaptic,
} from "../utils/haptics";
import * as Helper from "../utils/helpers";
import { getWinRate as hitungWinRate } from "../utils/helpers";

const ROLE_FILTERS: (Role | "All")[] = [
  "All",
  "Tank",
  "Fighter",
  "Assassin",
  "Mage",
  "Marksman",
  "Support",
];

export default function Index() {
  const router = useRouter();
  const { favorites, toggleFavorite, isFavorite } = useFavorites();
  const {
    players: playersData,
    loading,
    syncing,
    error,
    syncStatus,
    pendingSync,
    refreshPlayers,
  } = useStats();

  const appName: string = "MLBB Stats Hub";
  const [search, setSearch] = useState<string>("");
  const [activeRole, setActiveRole] = useState<Role | "All">("All");

  const listRef = useRef<FlatList<Player>>(null);

  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, [search, activeRole]);

  // Filter pemain berdasarkan search bar dan chip role
  const visiblePlayers: Player[] = useMemo(
    () =>
      Helper.filterPlayers(
        playersData,
        (p) =>
          (activeRole === "All" || p.role === activeRole) &&
          p.name.toLowerCase().includes(search.toLowerCase())
      ),
    [playersData, search, activeRole]
  );

  // Data ringkasan (SummaryItem) dihitung dinamis dari visiblePlayers
  const summary: SummaryItem[] = useMemo(() => {
    let totalMatches = 0;
    let totalKills = 0;
    for (let i = 0; i < visiblePlayers.length; i++) {
      totalMatches += visiblePlayers[i].matches;
      totalKills += visiblePlayers[i].kills;
    }
    const avgWinRate =
      visiblePlayers.length > 0
        ? visiblePlayers.reduce((sum, p) => sum + hitungWinRate(p), 0) /
        visiblePlayers.length
        : 0;

    return [
      { id: "s1", label: "Pemain", value: `${visiblePlayers.length}`, icon: "people" },
      {
        id: "s2",
        label: "Total Match",
        value: Helper.formatNumber(totalMatches),
        icon: "game-controller",
      },
      {
        id: "s3",
        label: "Total Kill",
        value: Helper.formatNumber(totalKills),
        icon: "skull",
      },
      {
        id: "s4",
        label: "Rata² WR",
        value: `${avgWinRate.toFixed(1)}%`,
        icon: "trophy",
      },
    ];
  }, [visiblePlayers]);

  const openDetail = (p: Player) => {
    router.push({
      pathname: "/player/[id]",
      params: { id: String(p.id) },
    });
  };

  const resetFilter = () => {
    setSearch("");
    setActiveRole("All");
  };

  const roleChips = [];
  for (let i = 0; i < ROLE_FILTERS.length; i++) {
    const role = ROLE_FILTERS[i];
    const isActive = role === activeRole;
    roleChips.push(
      <Pressable
        key={role}
        onPress={() => {
          triggerSelectionHaptic();
          setActiveRole(role);
        }}
        style={[styles.chip, isActive && styles.chipActive]}
      >
        <Text
          style={{
            fontSize: 12,
            fontWeight: isActive ? "bold" : "600",
            color: isActive ? "#0b1020" : "#cbd5e1",
          }}
        >
          {role}
        </Text>
      </Pressable>
    );
  }

  const syncLabel =
    syncStatus === "synced" && !pendingSync
      ? "Supabase + Backup Lokal Aktif"
      : syncStatus === "table_missing"
        ? "Backup Lokal Aktif (Setup SQL Supabase)"
        : "Backup Lokal Aktif (Ketuk untuk Sync)";

  const syncColor =
    syncStatus === "synced" && !pendingSync ? "#4ade80" : "#fbbf24";

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={{ gap: 10 }}>
          <Text style={styles.title}>
            <Ionicons name="flash" size={24} color="#facc15" /> {appName}
          </Text>

          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            {/* Tambah Stats Pemain (Create) */}
            <Pressable
              style={[
                styles.favLink,
                { backgroundColor: "#facc15", borderColor: "#facc15" },
              ]}
              onPress={() => router.push("/stats-form")}
            >
              <Ionicons name="add" size={16} color="#0b1020" />
              <Text
                style={[styles.favLinkText, { color: "#0b1020", marginLeft: 3 }]}
              >
                Tambah
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Buka pusat notifikasi"
              style={[styles.favLink, { backgroundColor: "#262531", borderColor: "#facc15" }]}
              onPress={() => router.push("/push")}
            >
              <Ionicons name="notifications" size={18} color="#facc15" />
              <Text style={[styles.favLinkText, { color: "#facc15" }]}>Notifikasi</Text>
            </Pressable>

            {/* Backup & Restore */}
            <Pressable
              style={[styles.favLink, { backgroundColor: "#1e293b" }]}
              onPress={() => router.push("/backup")}
            >
              <Ionicons name="cloud-done-outline" size={16} color={syncColor} />
            </Pressable>

            {/* Search Screen */}
            <Pressable
              style={[styles.favLink, { backgroundColor: "#1e293b" }]}
              onPress={() => router.push("/search")}
            >
              <Ionicons name="search" size={16} color="#facc15" />
            </Pressable>

            {/* Favorit */}
            <Pressable
              style={styles.favLink}
              onPress={() => router.push("/favorites")}
            >
              <Ionicons name="heart" size={16} color="#ef4444" />
              <Text style={styles.favLinkText}>{favorites.length}</Text>
            </Pressable>

            {/* Profil */}
            <Pressable
              style={[styles.favLink, { backgroundColor: "#1e293b" }]}
              onPress={() => router.push("/profile")}
            >
              <Ionicons name="person" size={16} color="#facc15" />
            </Pressable>
          </View>
        </View>

        <Pressable
          onPress={() => router.push("/backup")}
          style={{
            flexDirection: "row",
            alignItems: "center",
            marginTop: 6,
            gap: 6,
          }}
        >
          <Ionicons name="shield-checkmark" size={14} color={syncColor} />
          <Text style={[styles.subtitle, { marginTop: 0, color: syncColor }]}>
            {syncLabel}
          </Text>
        </Pressable>
      </View>

      {/* Ringkasan Statistik memakai Reusable Component StatCard */}
      <View style={styles.summaryRow}>
        {summary.map((item) => (
          <StatCard key={item.id} item={item} />
        ))}
      </View>

      <TextInput
        placeholder="Cari nama pemain..."
        placeholderTextColor="#64748b"
        value={search}
        onChangeText={setSearch}
        style={styles.searchInput}
      />

      <View style={styles.filterRow}>{roleChips}</View>

      {/* Conditional Rendering State Asynchronous */}
      {loading ? (
        <Loading message="Mengambil stats dari Supabase & backup lokal..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={refreshPlayers} />
      ) : (
        <FlatList
          ref={listRef}
          data={visiblePlayers}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl
              refreshing={syncing}
              onRefresh={refreshPlayers}
              tintColor="#facc15"
              colors={["#facc15"]}
            />
          }
          renderItem={({ item }) => (
            <PlayerCard
              player={item}
              isFavorite={isFavorite(item.id)}
              onPress={() => openDetail(item)}
              onToggleFavorite={() => {
                triggerImpactHaptic();
                toggleFavorite(item.id);
              }}
            />
          )}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <Text style={styles.emptyText}>Pemain tidak ditemukan 😢</Text>
          }
          ListFooterComponent={
            <View style={{ marginBottom: 24, gap: 8 }}>
              <Button title="Reset Filter" onPress={resetFilter} />
            </View>
          }
        />
      )}
    </View>
  );
}

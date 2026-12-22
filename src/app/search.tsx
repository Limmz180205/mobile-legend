import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Pressable, Text, TextInput, View } from "react-native";
import ErrorMessage from "../components/ErrorMessage";
import Loading from "../components/Loading";
import PlayerCard from "../components/PlayerCard";
import { styles } from "../constants/styles";
import { Player } from "../constants/types";
import { useFavorites } from "../context/FavoritesContext";
import { useStats } from "../context/StatsContext";

// ===== SEARCH SCREEN (Modul 3 + Live Stats Context) =====
export default function SearchScreen() {
  const router = useRouter();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { players: allPlayers, loading, error, refreshPlayers } = useStats();

  const [query, setQuery] = useState<string>("");

  const filteredPlayers = useMemo(() => {
    if (!query.trim()) return allPlayers;
    const lower = query.toLowerCase();
    return allPlayers.filter(
      (p) =>
        p.name.toLowerCase().includes(lower) ||
        p.mainHero.toLowerCase().includes(lower) ||
        p.team.toLowerCase().includes(lower)
    );
  }, [query, allPlayers]);

  const openDetail = (p: Player) => {
    router.push({
      pathname: "/player/[id]",
      params: { id: String(p.id) },
    });
  };

  return (
    <View style={styles.detailContainer}>
      <View style={{ marginBottom: 16 }}>
        <Text style={[styles.detailName, { fontSize: 20 }]}>
          Cari Pemain / Hero
        </Text>
        <Text style={{ color: "#94a3b8", fontSize: 13, marginTop: 4 }}>
          Cari berdasarkan nama pemain, hero utama, atau nama tim
        </Text>
      </View>

      <View style={{ position: "relative", marginBottom: 16 }}>
        <TextInput
          placeholder="Ketik nama pemain / hero..."
          placeholderTextColor="#64748b"
          value={query}
          onChangeText={setQuery}
          style={[styles.searchInput, { paddingLeft: 40 }]}
          autoFocus={false}
        />
        <Ionicons
          name="search"
          size={18}
          color="#94a3b8"
          style={{ position: "absolute", left: 12, top: 12 }}
        />
        {query ? (
          <Pressable
            onPress={() => setQuery("")}
            style={{ position: "absolute", right: 12, top: 12 }}
          >
            <Ionicons name="close-circle" size={18} color="#94a3b8" />
          </Pressable>
        ) : null}
      </View>

      {loading ? (
        <Loading message="Menyiapkan data pencarian..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={refreshPlayers} />
      ) : (
        <FlatList
          data={filteredPlayers}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <PlayerCard
              player={item}
              isFavorite={isFavorite(item.id)}
              onPress={() => openDetail(item)}
              onToggleFavorite={() => toggleFavorite(item.id)}
            />
          )}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              Tidak ditemukan pemain dengan kata kunci "{query}"
            </Text>
          }
        />
      )}
    </View>
  );
}

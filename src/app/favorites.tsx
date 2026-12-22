import { useRouter } from "expo-router";
import { FlatList, Pressable, Text, View } from "react-native";
import Loading from "../components/Loading";
import PlayerCard from "../components/PlayerCard";
import { styles } from "../constants/styles";
import { Player } from "../constants/types";
import { useFavorites } from "../context/FavoritesContext";
import { useStats } from "../context/StatsContext";
import { filterPlayers } from "../utils/helpers";

// ===== FAVORITES SCREEN (Modul 3 + Persistent Backup) =====
export default function Favorites() {
  const router = useRouter();
  const { favorites, toggleFavorite, isFavorite } = useFavorites();
  const { players: allPlayers, loading } = useStats();

  const favPlayers: Player[] = filterPlayers(allPlayers, (p) =>
    favorites.some((f) => String(f) === String(p.id))
  );

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  return (
    <View style={styles.detailContainer}>
      {loading ? (
        <Loading message="Memuat daftar favorit..." />
      ) : (
        <FlatList
          data={favPlayers}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <PlayerCard
              player={item}
              isFavorite={isFavorite(item.id)}
              onPress={() =>
                router.push({
                  pathname: "/player/[id]",
                  params: { id: String(item.id) },
                })
              }
              onToggleFavorite={() => toggleFavorite(item.id)}
            />
          )}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              Belum ada pemain favorit. Tekan ikon hati di kartu pemain untuk menambahkannya.
            </Text>
          }
        />
      )}

      <Pressable
        style={[styles.primaryButton, { marginRight: 0, flex: 0, marginTop: 12 }]}
        onPress={handleBack}
      >
        <Text style={styles.primaryButtonText}>Kembali</Text>
      </Pressable>
    </View>
  );
}

import { Ionicons } from "@expo/vector-icons";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { styles } from "../constants/styles";
import { Player, PlayerInput, Rank, Role } from "../constants/types";
import { useStats } from "../context/StatsContext";
import { dialogService } from "../services/dialogService";
import {
  triggerSelectionHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from "../utils/haptics";
import { getGrade, getKDA, getRoleColor, getWinRate } from "../utils/helpers";

const ROLES: Role[] = [
  "Tank",
  "Fighter",
  "Assassin",
  "Mage",
  "Marksman",
  "Support",
];

const RANKS: Rank[] = ["Epic", "Legend", "Mythic", "Mythical Glory"];

export default function StatsFormScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { players, addPlayer, editPlayer, syncing } = useStats();

  const existingPlayer = useMemo(
    () => (id ? players.find((p) => String(p.id) === String(id)) : undefined),
    [id, players]
  );
  const isEditing = Boolean(existingPlayer);

  const [name, setName] = useState<string>(existingPlayer?.name ?? "");
  const [team, setTeam] = useState<string>(existingPlayer?.team ?? "");
  const [role, setRole] = useState<Role>(existingPlayer?.role ?? "Fighter");
  const [mainHero, setMainHero] = useState<string>(
    existingPlayer?.mainHero ?? ""
  );
  const [rank, setRank] = useState<Rank>(existingPlayer?.rank ?? "Mythic");
  const [matches, setMatches] = useState<string>(
    existingPlayer ? String(existingPlayer.matches) : "100"
  );
  const [wins, setWins] = useState<string>(
    existingPlayer ? String(existingPlayer.wins) : "60"
  );
  const [kills, setKills] = useState<string>(
    existingPlayer ? String(existingPlayer.kills) : "500"
  );
  const [deaths, setDeaths] = useState<string>(
    existingPlayer ? String(existingPlayer.deaths) : "250"
  );
  const [assists, setAssists] = useState<string>(
    existingPlayer ? String(existingPlayer.assists) : "450"
  );
  const [badge, setBadge] = useState<string>(existingPlayer?.badge ?? "");
  const [avatar, setAvatar] = useState<string>(existingPlayer?.avatar ?? "");
  const [formError, setFormError] = useState<string | null>(null);

  const previewStats = useMemo(() => {
    const m = Math.max(0, Number(matches) || 0);
    const w = Math.min(Math.max(0, Number(wins) || 0), m);
    const k = Math.max(0, Number(kills) || 0);
    const d = Math.max(0, Number(deaths) || 0);
    const a = Math.max(0, Number(assists) || 0);

    const mock: Player = {
      id: "preview",
      name: name || "Preview",
      team: team || "-",
      role,
      mainHero: mainHero || "-",
      rank,
      matches: m,
      wins: w,
      kills: k,
      deaths: d,
      assists: a,
    };
    const wr = getWinRate(mock);
    const kda = getKDA(mock);
    const grade = getGrade(wr, kda);
    return { wr, kda, grade };
  }, [name, team, role, mainHero, rank, matches, wins, kills, deaths, assists]);

  const handleSubmit = async () => {
    setFormError(null);

    if (!name.trim() || !mainHero.trim()) {
      await triggerWarningHaptic();
      setFormError("Nama pemain dan Hero utama wajib diisi.");
      return;
    }

    const numMatches = Number(matches);
    const numWins = Number(wins);
    const numKills = Number(kills);
    const numDeaths = Number(deaths);
    const numAssists = Number(assists);

    if (
      [numMatches, numWins, numKills, numDeaths, numAssists].some(
        (n) => !Number.isFinite(n) || n < 0
      )
    ) {
      await triggerWarningHaptic();
      setFormError("Angka statistik tidak boleh negatif atau tidak valid.");
      return;
    }

    if (numWins > numMatches) {
      await triggerWarningHaptic();
      setFormError("Jumlah Menang (Wins) tidak boleh melebihi Total Match.");
      return;
    }

    const payload: PlayerInput = {
      name: name.trim(),
      team: team.trim() || "-",
      role,
      mainHero: mainHero.trim(),
      rank,
      matches: Math.round(numMatches),
      wins: Math.round(numWins),
      kills: Math.round(numKills),
      deaths: Math.round(numDeaths),
      assists: Math.round(numAssists),
      badge: badge.trim() || undefined,
      avatar: avatar.trim() || undefined,
    };

    const result = isEditing && existingPlayer
      ? await editPlayer(String(existingPlayer.id), payload)
      : await addPlayer(payload);

    if (result.success) {
      await triggerSuccessHaptic();
      dialogService.alert("Berhasil", result.message);
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/");
      }
    } else {
      await triggerWarningHaptic();
      setFormError(result.message);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: "#0b1020" }}
    >
      <Stack.Screen
        options={{
          title: isEditing ? `Edit ${existingPlayer?.name}` : "Tambah Stats Pemain",
        }}
      />

      <ScrollView
        style={styles.detailContainer}
        contentContainerStyle={{ paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Live Preview Card */}
        <View style={[styles.card, localStyles.previewCard]}>
          <View style={localStyles.previewTop}>
            <View>
              <Text style={localStyles.previewTitle}>
                {name.trim() || "Nama Pemain"}
              </Text>
              <Text style={styles.playerTeam}>
                {team.trim() || "-"} • {role} • {mainHero.trim() || "Hero"}
              </Text>
            </View>
            <View
              style={[
                styles.gradeBox,
                { backgroundColor: getRoleColor(role) },
              ]}
            >
              <Text style={styles.gradeText}>{previewStats.grade}</Text>
            </View>
          </View>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>
                {previewStats.wr.toFixed(1)}%
              </Text>
              <Text style={styles.statLabel}>Win Rate</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>
                {previewStats.kda.toFixed(2)}
              </Text>
              <Text style={styles.statLabel}>KDA</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{rank}</Text>
              <Text style={styles.statLabel}>Rank</Text>
            </View>
          </View>
        </View>

        <Text style={styles.authLabel}>Nama Pemain *</Text>
        <TextInput
          style={styles.authInput}
          placeholder="Contoh: Sanz, Kiboy, atau Nickname Anda"
          placeholderTextColor="#64748b"
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.authLabel}>Tim / Squad</Text>
        <TextInput
          style={styles.authInput}
          placeholder="Contoh: ONIC Esports"
          placeholderTextColor="#64748b"
          value={team}
          onChangeText={setTeam}
        />

        <Text style={styles.authLabel}>Hero Utama *</Text>
        <TextInput
          style={styles.authInput}
          placeholder="Contoh: Fanny, Beatrix, Valentina"
          placeholderTextColor="#64748b"
          value={mainHero}
          onChangeText={setMainHero}
        />

        <Text style={styles.authLabel}>Role</Text>
        <View style={styles.filterRow}>
          {ROLES.map((item) => {
            const active = role === item;
            return (
              <Pressable
                key={item}
                onPress={() => {
                  triggerSelectionHaptic();
                  setRole(item);
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {item}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.authLabel}>Rank</Text>
        <View style={styles.filterRow}>
          {RANKS.map((item) => {
            const active = rank === item;
            return (
              <Pressable
                key={item}
                onPress={() => {
                  triggerSelectionHaptic();
                  setRank(item);
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {item}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={localStyles.gridRow}>
          <View style={localStyles.gridCol}>
            <Text style={styles.authLabel}>Total Match</Text>
            <TextInput
              style={styles.authInput}
              keyboardType="numeric"
              value={matches}
              onChangeText={setMatches}
            />
          </View>
          <View style={localStyles.gridCol}>
            <Text style={styles.authLabel}>Menang (Wins)</Text>
            <TextInput
              style={styles.authInput}
              keyboardType="numeric"
              value={wins}
              onChangeText={setWins}
            />
          </View>
        </View>

        <View style={localStyles.gridRow}>
          <View style={localStyles.gridCol}>
            <Text style={styles.authLabel}>Kills</Text>
            <TextInput
              style={styles.authInput}
              keyboardType="numeric"
              value={kills}
              onChangeText={setKills}
            />
          </View>
          <View style={localStyles.gridCol}>
            <Text style={styles.authLabel}>Deaths</Text>
            <TextInput
              style={styles.authInput}
              keyboardType="numeric"
              value={deaths}
              onChangeText={setDeaths}
            />
          </View>
          <View style={localStyles.gridCol}>
            <Text style={styles.authLabel}>Assists</Text>
            <TextInput
              style={styles.authInput}
              keyboardType="numeric"
              value={assists}
              onChangeText={setAssists}
            />
          </View>
        </View>

        <Text style={styles.authLabel}>Badge (Opsional)</Text>
        <TextInput
          style={styles.authInput}
          placeholder="Contoh: MVP, Top Global, Savage Master"
          placeholderTextColor="#64748b"
          value={badge}
          onChangeText={setBadge}
        />

        <Text style={styles.authLabel}>URL Avatar (Opsional)</Text>
        <TextInput
          style={styles.authInput}
          placeholder="https://..."
          placeholderTextColor="#64748b"
          autoCapitalize="none"
          value={avatar}
          onChangeText={setAvatar}
        />

        {formError ? (
          <View style={styles.authErrorBox}>
            <Ionicons name="alert-circle" size={18} color="#ef4444" />
            <Text style={styles.authErrorText}>{formError}</Text>
          </View>
        ) : null}

        <Pressable
          style={[
            styles.authSubmitBtn,
            syncing && styles.authSubmitBtnDisabled,
          ]}
          onPress={handleSubmit}
          disabled={syncing}
        >
          {syncing ? (
            <ActivityIndicator color="#0b1020" size="small" />
          ) : (
            <Text style={styles.authSubmitBtnText}>
              {isEditing ? "Simpan Perubahan ke Supabase" : "Simpan Stats Baru"}
            </Text>
          )}
        </Pressable>

        <Pressable
          style={[styles.secondaryButton, { marginTop: 10, flex: 0 }]}
          onPress={() => router.back()}
        >
          <Text style={styles.secondaryButtonText}>Batal</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const localStyles = StyleSheet.create({
  previewCard: {
    borderColor: "#facc15",
    marginBottom: 8,
  },
  previewTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  previewTitle: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "bold",
  },
  gridRow: {
    flexDirection: "row",
    gap: 10,
  },
  gridCol: {
    flex: 1,
  },
});

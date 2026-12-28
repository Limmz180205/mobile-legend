import {
  BackupSnapshot,
  Player,
  PlayerInput,
  Rank,
  Role,
  SyncStatus,
} from "../constants/types";
import { getPlayersFromApi } from "./playerService";
import {
  getLastLocalBackupAt,
  getLocalFavorites,
  getLocalPlayersCache,
  getLocalSnapshots,
  getPendingSyncFlag,
  sanitizePlayersList,
  saveLocalFavorites,
  saveLocalPlayersCache,
  saveLocalSnapshot,
  setPendingSyncFlag,
} from "./statsStorageService";
import { supabase } from "./supabase";

interface SupabasePlayerStatRow {
  id: string;
  user_id: string;
  name: string;
  team: string;
  role: Role;
  main_hero: string;
  rank: Rank;
  matches: number;
  wins: number;
  kills: number;
  deaths: number;
  assists: number;
  badge: string | null;
  avatar: string | null;
  is_favorite: boolean;
  created_at?: string;
  updated_at?: string;
}

interface SupabaseBackupRow {
  id: number;
  user_id: string;
  label: string;
  total_players: number;
  snapshot: {
    players?: Player[];
    favorites?: string[];
  };
  created_at: string;
}

export interface StatsLoadResult {
  players: Player[];
  favorites: string[];
  status: SyncStatus;
  lastBackupAt: string | null;
  pendingSync: boolean;
  notice?: string;
}

export interface CrudActionResult<T = Player> {
  success: boolean;
  data?: T;
  synced: boolean;
  status: SyncStatus;
  message: string;
}

function mapRowToPlayer(row: SupabasePlayerStatRow): Player {
  return {
    id: row.id,
    name: row.name,
    team: row.team,
    role: row.role,
    mainHero: row.main_hero,
    rank: row.rank,
    matches: row.matches,
    wins: row.wins,
    kills: row.kills,
    deaths: row.deaths,
    assists: row.assists,
    badge: row.badge ?? undefined,
    avatar: row.avatar ?? undefined,
  };
}

function mapPlayerToRow(
  player: Player,
  userId: string,
  favoritesSet: Set<string>
): SupabasePlayerStatRow {
  return {
    id: String(player.id),
    user_id: userId,
    name: player.name.trim(),
    team: player.team.trim() || "-",
    role: player.role,
    main_hero: player.mainHero.trim(),
    rank: player.rank,
    matches: Math.max(0, Math.round(player.matches)),
    wins: Math.min(Math.max(0, Math.round(player.wins)), Math.max(0, Math.round(player.matches))),
    kills: Math.max(0, Math.round(player.kills)),
    deaths: Math.max(0, Math.round(player.deaths)),
    assists: Math.max(0, Math.round(player.assists)),
    badge: player.badge?.trim() ? player.badge.trim() : null,
    avatar: player.avatar?.trim() ? player.avatar.trim() : null,
    is_favorite: favoritesSet.has(String(player.id)),
  };
}

export function isTableMissingError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; message?: string };
  const msg = (err.message || "").toLowerCase();
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table") ||
    msg.includes("schema cache")
  );
}

async function resolveUserId(explicitUserId?: string): Promise<string | null> {
  if (explicitUserId) return explicitUserId;
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

/**
 * Mengambil seluruh data stats dari Supabase.
 * Jika Supabase kosong -> auto-restore dari backup lokal atau seed data awal.
 * Jika offline / tabel belum ada -> aman mengambil dari backup lokal agar data tidak hilang.
 */
export async function loadStatsWithBackup(
  explicitUserId?: string,
  userEmail?: string
): Promise<StatsLoadResult> {
  const userId = await resolveUserId(explicitUserId);
  const scopeId = userId || "guest";
  const localPlayers = await getLocalPlayersCache(scopeId);
  const localFavorites = await getLocalFavorites(scopeId);
  const pendingSync = await getPendingSyncFlag(scopeId);

  if (!userId) {
    const fallbackPlayers =
      localPlayers.length > 0 ? localPlayers : await getPlayersFromApi();
    const lastBackupAt = await saveLocalPlayersCache(
      scopeId,
      fallbackPlayers,
      localFavorites,
      userEmail
    );
    return {
      players: fallbackPlayers,
      favorites: localFavorites,
      status: "local_only",
      lastBackupAt,
      pendingSync: true,
      notice: "Sesi belum aktif. Menampilkan data dari backup lokal.",
    };
  }

  try {
    const { data, error } = await supabase
      .from("player_stats")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });

    if (error) {
      throw error;
    }

    const rows = (data || []) as SupabasePlayerStatRow[];

    // Jika sebelumnya ada perubahan lokal yang belum tersinkron, dorong ke Supabase dulu
    if (pendingSync && localPlayers.length > 0) {
      const synced = await upsertPlayersToSupabase(
        userId,
        localPlayers,
        localFavorites
      );
      if (synced.success) {
        await setPendingSyncFlag(userId, false);
        const lastBackupAt = await saveLocalPlayersCache(
          userId,
          localPlayers,
          localFavorites,
          userEmail
        );
        return {
          players: localPlayers,
          favorites: localFavorites,
          status: "synced",
          lastBackupAt,
          pendingSync: false,
          notice: "Perubahan lokal berhasil disinkronkan ke Supabase.",
        };
      }
    }

    if (rows.length > 0) {
      const players = rows.map(mapRowToPlayer);
      const dbFavs = rows
        .filter((r) => r.is_favorite)
        .map((r) => String(r.id));
      const mergedFavs =
        dbFavs.length > 0 || localFavorites.length === 0
          ? dbFavs
          : localFavorites;

      const lastBackupAt = await saveLocalPlayersCache(
        userId,
        players,
        mergedFavs,
        userEmail
      );
      await setPendingSyncFlag(userId, false);

      return {
        players,
        favorites: mergedFavs,
        status: "synced",
        lastBackupAt,
        pendingSync: false,
      };
    }

    // Supabase tabel kosong -> cek backup lokal dulu agar data tidak hilang, lalu seed jika belum ada
    const seedSource =
      localPlayers.length > 0 ? localPlayers : await getPlayersFromApi();
    const seedFavorites =
      localFavorites.length > 0 ? localFavorites : ["1", "4"];

    const upsertRes = await upsertPlayersToSupabase(
      userId,
      seedSource,
      seedFavorites
    );
    const lastBackupAt = await saveLocalPlayersCache(
      userId,
      seedSource,
      seedFavorites,
      userEmail
    );

    return {
      players: seedSource,
      favorites: seedFavorites,
      status: upsertRes.success ? "synced" : "local_only",
      lastBackupAt,
      pendingSync: !upsertRes.success,
      notice: upsertRes.success
        ? localPlayers.length > 0
          ? "Data dipulihkan dari backup lokal ke Supabase."
          : "Data awal stats berhasil di-seed ke Supabase."
        : "Menggunakan data lokal sementara.",
    };
  } catch (error: unknown) {
    const tableMissing = isTableMissingError(error);
    const fallbackPlayers =
      localPlayers.length > 0 ? localPlayers : await getPlayersFromApi();
    const fallbackFavs =
      localFavorites.length > 0 ? localFavorites : ["1", "4"];

    const lastBackupAt =
      (await getLastLocalBackupAt(scopeId)) ||
      (await saveLocalPlayersCache(
        scopeId,
        fallbackPlayers,
        fallbackFavs,
        userEmail
      ));

    return {
      players: fallbackPlayers,
      favorites: fallbackFavs,
      status: tableMissing ? "table_missing" : "offline",
      lastBackupAt,
      pendingSync: true,
      notice: tableMissing
        ? "Tabel 'player_stats' belum dibuat di Supabase. Jalankan file supabase_player_stats.sql di SQL Editor. Sementara semua data aman tersimpan di backup lokal."
        : "Koneksi Supabase sedang offline. Menampilkan data dari backup lokal.",
    };
  }
}

export async function getPlayerStatById(
  id: string,
  explicitUserId?: string
): Promise<Player | null> {
  const userId = await resolveUserId(explicitUserId);
  const scopeId = userId || "guest";

  if (userId) {
    try {
      const { data, error } = await supabase
        .from("player_stats")
        .select("*")
        .eq("user_id", userId)
        .eq("id", String(id))
        .maybeSingle();

      if (!error && data) {
        return mapRowToPlayer(data as SupabasePlayerStatRow);
      }
    } catch {
      // Fallback ke cache lokal
    }
  }

  const local = await getLocalPlayersCache(scopeId);
  const foundLocal = local.find((p) => String(p.id) === String(id));
  if (foundLocal) return foundLocal;

  const apiPlayers = await getPlayersFromApi();
  return apiPlayers.find((p) => String(p.id) === String(id)) ?? null;
}

async function upsertPlayersToSupabase(
  userId: string,
  players: Player[],
  favorites: string[]
): Promise<{ success: boolean; error?: unknown }> {
  if (players.length === 0) return { success: true };
  const favSet = new Set(favorites.map((f) => String(f)));
  const rows = players.map((p) => mapPlayerToRow(p, userId, favSet));

  const { error } = await supabase
    .from("player_stats")
    .upsert(rows, { onConflict: "user_id,id" });

  if (error) return { success: false, error };
  return { success: true };
}

/**
 * CREATE: Tambah pemain / stats baru ke Supabase + Auto-Backup lokal
 */
export async function createPlayerStat(
  input: PlayerInput,
  explicitUserId?: string,
  userEmail?: string
): Promise<CrudActionResult> {
  const userId = await resolveUserId(explicitUserId);
  const scopeId = userId || "guest";

  const newPlayer: Player = {
    id: `stat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: input.name.trim(),
    team: input.team.trim() || "-",
    role: input.role,
    mainHero: input.mainHero.trim(),
    rank: input.rank,
    matches: Math.max(0, Math.round(input.matches)),
    wins: Math.min(Math.max(0, Math.round(input.wins)), Math.max(0, Math.round(input.matches))),
    kills: Math.max(0, Math.round(input.kills)),
    deaths: Math.max(0, Math.round(input.deaths)),
    assists: Math.max(0, Math.round(input.assists)),
    badge: input.badge?.trim() || undefined,
    avatar: input.avatar?.trim() || undefined,
  };

  const currentLocal = await getLocalPlayersCache(scopeId);
  const currentFavs = await getLocalFavorites(scopeId);
  const updatedLocal = [newPlayer, ...currentLocal];
  await saveLocalPlayersCache(scopeId, updatedLocal, currentFavs, userEmail);

  if (!userId) {
    await setPendingSyncFlag(scopeId, true);
    return {
      success: true,
      data: newPlayer,
      synced: false,
      status: "local_only",
      message: "Stats disimpan di backup lokal (login diperlukan untuk sync Supabase).",
    };
  }

  try {
    const row = mapPlayerToRow(newPlayer, userId, new Set(currentFavs));
    const { error } = await supabase.from("player_stats").insert(row);
    if (error) throw error;

    return {
      success: true,
      data: newPlayer,
      synced: true,
      status: "synced",
      message: "Stats pemain berhasil ditambahkan ke Supabase & backup lokal.",
    };
  } catch (error) {
    await setPendingSyncFlag(scopeId, true);
    const tableMissing = isTableMissingError(error);
    return {
      success: true,
      data: newPlayer,
      synced: false,
      status: tableMissing ? "table_missing" : "offline",
      message: tableMissing
        ? "Disimpan ke backup lokal. Jalankan supabase_player_stats.sql agar tersinkron ke Supabase."
        : "Disimpan ke backup lokal & akan disinkronkan saat koneksi Supabase pulih.",
    };
  }
}

/**
 * UPDATE: Perbarui stats pemain di Supabase + Auto-Backup lokal
 */
export async function updatePlayerStat(
  id: string,
  input: PlayerInput,
  explicitUserId?: string,
  userEmail?: string
): Promise<CrudActionResult> {
  const userId = await resolveUserId(explicitUserId);
  const scopeId = userId || "guest";

  const updatedPlayer: Player = {
    id: String(id),
    name: input.name.trim(),
    team: input.team.trim() || "-",
    role: input.role,
    mainHero: input.mainHero.trim(),
    rank: input.rank,
    matches: Math.max(0, Math.round(input.matches)),
    wins: Math.min(Math.max(0, Math.round(input.wins)), Math.max(0, Math.round(input.matches))),
    kills: Math.max(0, Math.round(input.kills)),
    deaths: Math.max(0, Math.round(input.deaths)),
    assists: Math.max(0, Math.round(input.assists)),
    badge: input.badge?.trim() || undefined,
    avatar: input.avatar?.trim() || undefined,
  };

  const currentLocal = await getLocalPlayersCache(scopeId);
  const currentFavs = await getLocalFavorites(scopeId);
  const existsLocally = currentLocal.some((p) => String(p.id) === String(id));
  const nextLocal = existsLocally
    ? currentLocal.map((p) => (String(p.id) === String(id) ? updatedPlayer : p))
    : [updatedPlayer, ...currentLocal];

  await saveLocalPlayersCache(scopeId, nextLocal, currentFavs, userEmail);

  if (!userId) {
    await setPendingSyncFlag(scopeId, true);
    return {
      success: true,
      data: updatedPlayer,
      synced: false,
      status: "local_only",
      message: "Perubahan disimpan ke backup lokal.",
    };
  }

  try {
    const row = mapPlayerToRow(updatedPlayer, userId, new Set(currentFavs));
    const { error } = await supabase
      .from("player_stats")
      .upsert(row, { onConflict: "user_id,id" });
    if (error) throw error;

    return {
      success: true,
      data: updatedPlayer,
      synced: true,
      status: "synced",
      message: "Stats pemain berhasil diperbarui di Supabase & backup lokal.",
    };
  } catch (error) {
    await setPendingSyncFlag(scopeId, true);
    const tableMissing = isTableMissingError(error);
    return {
      success: true,
      data: updatedPlayer,
      synced: false,
      status: tableMissing ? "table_missing" : "offline",
      message: tableMissing
        ? "Perubahan aman di backup lokal. Jalankan supabase_player_stats.sql untuk sync Supabase."
        : "Perubahan aman di backup lokal & ditandai untuk sinkronisasi.",
    };
  }
}

/**
 * DELETE: Simpan snapshot pengaman terlebih dahulu agar tidak hilang, lalu hapus dari Supabase + cache
 */
export async function deletePlayerStat(
  id: string,
  explicitUserId?: string,
  userEmail?: string
): Promise<CrudActionResult<null>> {
  const userId = await resolveUserId(explicitUserId);
  const scopeId = userId || "guest";

  const currentLocal = await getLocalPlayersCache(scopeId);
  const currentFavs = await getLocalFavorites(scopeId);
  const target = currentLocal.find((p) => String(p.id) === String(id));

  // Auto-snapshot sebelum menghapus agar bisa dipulihkan jika terhapus tidak sengaja
  if (currentLocal.length > 0) {
    await saveLocalSnapshot(
      scopeId,
      `Sebelum Hapus (${target?.name || id})`,
      currentLocal,
      currentFavs
    );
  }

  const remaining = currentLocal.filter((p) => String(p.id) !== String(id));
  const remainingFavs = currentFavs.filter((f) => String(f) !== String(id));
  await saveLocalPlayersCache(scopeId, remaining, remainingFavs, userEmail);

  if (!userId) {
    await setPendingSyncFlag(scopeId, true);
    return {
      success: true,
      data: null,
      synced: false,
      status: "local_only",
      message: "Data dihapus (backup snapshot otomatis dibuat).",
    };
  }

  try {
    const { error } = await supabase
      .from("player_stats")
      .delete()
      .eq("user_id", userId)
      .eq("id", String(id));
    if (error) throw error;

    return {
      success: true,
      data: null,
      synced: true,
      status: "synced",
      message: "Data berhasil dihapus dari Supabase (snapshot pemulihan tersimpan).",
    };
  } catch (error) {
    await setPendingSyncFlag(scopeId, true);
    const tableMissing = isTableMissingError(error);
    return {
      success: true,
      data: null,
      synced: false,
      status: tableMissing ? "table_missing" : "offline",
      message:
        "Dihapus di tampilan lokal (snapshot pemulihan tersimpan, menunggu sync Supabase).",
    };
  }
}

export async function syncFavoriteToSupabase(
  playerId: string | number,
  isFav: boolean,
  allFavorites: (string | number)[],
  explicitUserId?: string
): Promise<void> {
  const userId = await resolveUserId(explicitUserId);
  const scopeId = userId || "guest";
  await saveLocalFavorites(scopeId, allFavorites);

  if (!userId) return;
  try {
    await supabase
      .from("player_stats")
      .update({ is_favorite: isFav })
      .eq("user_id", userId)
      .eq("id", String(playerId));
  } catch {
    // Tetap aman karena sudah tersimpan di local storage
  }
}

/**
 * Membuat Backup Snapshot ke Lokal DAN ke tabel cloud player_stats_backups Supabase
 */
export async function createBackupSnapshot(
  label: string,
  players: Player[],
  favorites: string[],
  explicitUserId?: string,
  userEmail?: string
): Promise<{
  localSnapshot: BackupSnapshot;
  cloudSaved: boolean;
  message: string;
}> {
  const userId = await resolveUserId(explicitUserId);
  const scopeId = userId || "guest";

  await saveLocalPlayersCache(scopeId, players, favorites, userEmail);
  const localSnapshot = await saveLocalSnapshot(
    scopeId,
    label,
    players,
    favorites
  );

  if (!userId) {
    return {
      localSnapshot,
      cloudSaved: false,
      message: "Backup lokal berhasil dibuat.",
    };
  }

  try {
    const { error } = await supabase.from("player_stats_backups").insert({
      user_id: userId,
      label,
      total_players: players.length,
      snapshot: {
        players,
        favorites,
      },
    });
    if (error) throw error;

    return {
      localSnapshot,
      cloudSaved: true,
      message: "Backup berhasil disimpan ke Cloud Supabase & Penyimpanan Lokal!",
    };
  } catch (error) {
    const tableMissing = isTableMissingError(error);
    return {
      localSnapshot,
      cloudSaved: false,
      message: tableMissing
        ? "Backup lokal tersimpan! Jalankan supabase_player_stats.sql untuk mengaktifkan backup cloud."
        : "Backup lokal tersimpan (cloud Supabase sedang offline).",
    };
  }
}

/**
 * Mengambil gabungan riwayat backup dari Cloud Supabase & Lokal
 */
export async function listAllBackups(explicitUserId?: string): Promise<{
  cloudBackups: BackupSnapshot[];
  localBackups: BackupSnapshot[];
  cloudAvailable: boolean;
}> {
  const userId = await resolveUserId(explicitUserId);
  const scopeId = userId || "guest";
  const localBackups = await getLocalSnapshots(scopeId);

  if (!userId) {
    return { cloudBackups: [], localBackups, cloudAvailable: false };
  }

  try {
    const { data, error } = await supabase
      .from("player_stats_backups")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(15);

    if (error) throw error;

    const rows = (data || []) as SupabaseBackupRow[];
    const cloudBackups: BackupSnapshot[] = rows.map((row) => ({
      id: `cloud_${row.id}`,
      label: row.label,
      source: "cloud",
      createdAt: row.created_at,
      totalPlayers: row.total_players,
      players: sanitizePlayersList(row.snapshot?.players || []),
      favorites: Array.isArray(row.snapshot?.favorites)
        ? row.snapshot.favorites.map((id) => String(id))
        : [],
    }));

    return { cloudBackups, localBackups, cloudAvailable: true };
  } catch {
    return { cloudBackups: [], localBackups, cloudAvailable: false };
  }
}

/**
 * Memulihkan data dari snapshot (lokal/cloud/file JSON) ke aplikasi dan menyinkronkannya ke Supabase
 */
export async function restoreFromBackup(
  players: Player[],
  favorites: string[],
  label: string,
  explicitUserId?: string,
  userEmail?: string
): Promise<CrudActionResult<Player[]>> {
  const userId = await resolveUserId(explicitUserId);
  const scopeId = userId || "guest";

  const sanitized = sanitizePlayersList(players);
  const currentLocal = await getLocalPlayersCache(scopeId);
  const currentFavs = await getLocalFavorites(scopeId);

  if (currentLocal.length > 0) {
    await saveLocalSnapshot(
      scopeId,
      "Safety Snapshot Sebelum Restore",
      currentLocal,
      currentFavs
    );
  }

  await saveLocalPlayersCache(scopeId, sanitized, favorites, userEmail);

  if (!userId) {
    await setPendingSyncFlag(scopeId, true);
    return {
      success: true,
      data: sanitized,
      synced: false,
      status: "local_only",
      message: `${sanitized.length} data stats dipulihkan secara lokal (${label}).`,
    };
  }

  try {
    // Sinkronkan isi restore ke Supabase (upsert seluruh pemain dari backup)
    const res = await upsertPlayersToSupabase(userId, sanitized, favorites);
    if (!res.success) throw res.error;

    await setPendingSyncFlag(userId, false);
    return {
      success: true,
      data: sanitized,
      synced: true,
      status: "synced",
      message: `${sanitized.length} data stats dipulihkan & disinkronkan ke Supabase!`,
    };
  } catch (error) {
    await setPendingSyncFlag(scopeId, true);
    const tableMissing = isTableMissingError(error);
    return {
      success: true,
      data: sanitized,
      synced: false,
      status: tableMissing ? "table_missing" : "offline",
      message: `${sanitized.length} data dipulihkan ke lokal. Sync ke Supabase tertunda.`,
    };
  }
}

/**
 * Push paksa data lokal saat ini ke Supabase (Anti-Hilang Sync)
 */
export async function syncLocalToSupabase(
  explicitUserId?: string,
  userEmail?: string
): Promise<CrudActionResult<Player[]>> {
  const userId = await resolveUserId(explicitUserId);
  if (!userId) {
    return {
      success: false,
      synced: false,
      status: "local_only",
      message: "Anda harus login untuk menyinkronkan data ke Supabase.",
    };
  }

  const localPlayers = await getLocalPlayersCache(userId);
  const localFavs = await getLocalFavorites(userId);

  try {
    const res = await upsertPlayersToSupabase(userId, localPlayers, localFavs);
    if (!res.success) throw res.error;

    await setPendingSyncFlag(userId, false);
    await saveLocalPlayersCache(userId, localPlayers, localFavs, userEmail);
    return {
      success: true,
      data: localPlayers,
      synced: true,
      status: "synced",
      message: `${localPlayers.length} data stats berhasil disinkronkan ke Supabase!`,
    };
  } catch (error) {
    const tableMissing = isTableMissingError(error);
    return {
      success: false,
      synced: false,
      status: tableMissing ? "table_missing" : "offline",
      message: tableMissing
        ? "Tabel 'player_stats' belum ada di Supabase. Jalankan file supabase_player_stats.sql dahulu."
        : "Gagal sinkronisasi ke Supabase. Periksa koneksi internet Anda.",
    };
  }
}

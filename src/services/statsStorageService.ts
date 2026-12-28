import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import {
  BackupSnapshot,
  ExportBackupPayload,
  Player,
  Rank,
  Role,
} from "../constants/types";

const MAX_LOCAL_SNAPSHOTS = 10;

const VALID_ROLES: Role[] = [
  "Tank",
  "Fighter",
  "Assassin",
  "Mage",
  "Marksman",
  "Support",
];

const VALID_RANKS: Rank[] = ["Epic", "Legend", "Mythic", "Mythical Glory"];

function getKeys(userId: string) {
  const scope = userId || "guest";
  return {
    players: `mlbb_stats_cache_${scope}`,
    favorites: `mlbb_favorites_cache_${scope}`,
    snapshots: `mlbb_local_snapshots_${scope}`,
    pendingSync: `mlbb_pending_sync_${scope}`,
    lastBackupAt: `mlbb_last_backup_at_${scope}`,
    mirrorFile: `mlbb_auto_backup_${scope}.json`,
  };
}

function normalizeRole(value: unknown): Role {
  if (typeof value === "string") {
    const matched = VALID_ROLES.find(
      (r) => r.toLowerCase() === value.trim().toLowerCase()
    );
    if (matched) return matched;
  }
  return "Fighter";
}

function normalizeRank(value: unknown): Rank {
  if (typeof value === "string") {
    const matched = VALID_RANKS.find(
      (r) => r.toLowerCase() === value.trim().toLowerCase()
    );
    if (matched) return matched;
  }
  return "Mythic";
}

function toSafeInt(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed);
}

export function sanitizePlayersList(rawPlayers: unknown[]): Player[] {
  const result: Player[] = [];
  rawPlayers.forEach((item, index) => {
    if (!item || typeof item !== "object") return;
    const obj = item as Record<string, unknown>;
    const name = typeof obj.name === "string" ? obj.name.trim() : "";
    if (!name) return;

    const matches = toSafeInt(obj.matches);
    const wins = Math.min(toSafeInt(obj.wins), matches);

    result.push({
      id:
        obj.id !== undefined && obj.id !== null && String(obj.id).trim() !== ""
          ? String(obj.id)
          : `restored_${Date.now()}_${index}`,
      name,
      team:
        typeof obj.team === "string" && obj.team.trim()
          ? obj.team.trim()
          : "-",
      role: normalizeRole(obj.role),
      mainHero:
        typeof obj.mainHero === "string" && obj.mainHero.trim()
          ? obj.mainHero.trim()
          : typeof obj.main_hero === "string" && obj.main_hero.trim()
            ? obj.main_hero.trim()
            : "-",
      rank: normalizeRank(obj.rank),
      matches,
      wins,
      kills: toSafeInt(obj.kills),
      deaths: toSafeInt(obj.deaths),
      assists: toSafeInt(obj.assists),
      badge:
        typeof obj.badge === "string" && obj.badge.trim()
          ? obj.badge.trim()
          : undefined,
      avatar:
        typeof obj.avatar === "string" && obj.avatar.trim()
          ? obj.avatar.trim()
          : undefined,
    });
  });
  return result;
}

async function writeMirrorFile(
  userId: string,
  payload: ExportBackupPayload
): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    const keys = getKeys(userId);
    const file = new File(Paths.document, keys.mirrorFile);
    if (!file.exists) {
      file.create({ intermediates: true, overwrite: true });
    }
    file.write(JSON.stringify(payload, null, 2));
  } catch (err) {
    console.warn("[Backup] Gagal menulis mirror file lokal:", err);
  }
}

async function readMirrorFile(
  userId: string
): Promise<ExportBackupPayload | null> {
  if (Platform.OS === "web") return null;
  try {
    const keys = getKeys(userId);
    const file = new File(Paths.document, keys.mirrorFile);
    if (!file.exists) return null;
    const raw = await file.text();
    return parseBackupJson(raw);
  } catch (err) {
    console.warn("[Backup] Gagal membaca mirror file lokal:", err);
    return null;
  }
}

export async function saveLocalPlayersCache(
  userId: string,
  players: Player[],
  favorites?: string[],
  userEmail?: string
): Promise<string> {
  const keys = getKeys(userId);
  const now = new Date().toISOString();

  await AsyncStorage.setItem(keys.players, JSON.stringify(players));
  await AsyncStorage.setItem(keys.lastBackupAt, now);

  let favIds = favorites;
  if (!favIds) {
    favIds = await getLocalFavorites(userId);
  } else {
    await AsyncStorage.setItem(keys.favorites, JSON.stringify(favIds));
  }

  await writeMirrorFile(userId, {
    version: 1,
    app: "MLBB Stats Hub",
    exportedAt: now,
    userEmail,
    players,
    favorites: favIds,
  });

  return now;
}

export async function getLocalPlayersCache(userId: string): Promise<Player[]> {
  const keys = getKeys(userId);
  try {
    const raw = await AsyncStorage.getItem(keys.players);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return sanitizePlayersList(parsed);
      }
    }
  } catch (err) {
    console.warn("[Backup] Gagal membaca AsyncStorage cache:", err);
  }

  // Fallback kedua: baca dari persistent document file jika AsyncStorage kosong
  const mirror = await readMirrorFile(userId);
  if (mirror && mirror.players.length > 0) {
    await AsyncStorage.setItem(keys.players, JSON.stringify(mirror.players));
    return mirror.players;
  }

  return [];
}

export async function saveLocalFavorites(
  userId: string,
  favorites: (string | number)[]
): Promise<void> {
  const keys = getKeys(userId);
  const normalized = favorites.map((id) => String(id));
  await AsyncStorage.setItem(keys.favorites, JSON.stringify(normalized));
}

export async function getLocalFavorites(userId: string): Promise<string[]> {
  const keys = getKeys(userId);
  try {
    const raw = await AsyncStorage.getItem(keys.favorites);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((id) => String(id));
      }
    }
  } catch (err) {
    console.warn("[Backup] Gagal membaca favorit lokal:", err);
  }
  return [];
}

export async function setPendingSyncFlag(
  userId: string,
  pending: boolean
): Promise<void> {
  const keys = getKeys(userId);
  await AsyncStorage.setItem(keys.pendingSync, pending ? "true" : "false");
}

export async function getPendingSyncFlag(userId: string): Promise<boolean> {
  const keys = getKeys(userId);
  const value = await AsyncStorage.getItem(keys.pendingSync);
  return value === "true";
}

export async function getLastLocalBackupAt(
  userId: string
): Promise<string | null> {
  const keys = getKeys(userId);
  return AsyncStorage.getItem(keys.lastBackupAt);
}

export async function saveLocalSnapshot(
  userId: string,
  label: string,
  players: Player[],
  favorites: string[]
): Promise<BackupSnapshot> {
  const keys = getKeys(userId);
  const snapshot: BackupSnapshot = {
    id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    label,
    source: "local",
    createdAt: new Date().toISOString(),
    totalPlayers: players.length,
    players,
    favorites,
  };

  const existing = await getLocalSnapshots(userId);
  const updated = [snapshot, ...existing].slice(0, MAX_LOCAL_SNAPSHOTS);
  await AsyncStorage.setItem(keys.snapshots, JSON.stringify(updated));
  return snapshot;
}

export async function getLocalSnapshots(
  userId: string
): Promise<BackupSnapshot[]> {
  const keys = getKeys(userId);
  try {
    const raw = await AsyncStorage.getItem(keys.snapshots);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as BackupSnapshot[];
  } catch (err) {
    console.warn("[Backup] Gagal membaca riwayat snapshot lokal:", err);
    return [];
  }
}

export function buildExportJson(
  players: Player[],
  favorites: string[],
  userEmail?: string,
  deviceInfo?: string
): string {
  const payload: ExportBackupPayload = {
    version: 1,
    app: "MLBB Stats Hub",
    exportedAt: new Date().toISOString(),
    userEmail,
    deviceInfo,
    players,
    favorites,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJson(rawText: string): ExportBackupPayload | null {
  try {
    const parsed = JSON.parse(rawText);
    if (Array.isArray(parsed)) {
      const players = sanitizePlayersList(parsed);
      if (players.length === 0) return null;
      return {
        version: 1,
        app: "MLBB Stats Hub",
        exportedAt: new Date().toISOString(),
        players,
        favorites: [],
      };
    }

    if (parsed && typeof parsed === "object" && Array.isArray(parsed.players)) {
      const players = sanitizePlayersList(parsed.players);
      const favorites = Array.isArray(parsed.favorites)
        ? parsed.favorites.map((id: unknown) => String(id))
        : [];
      return {
        version: Number(parsed.version) || 1,
        app: typeof parsed.app === "string" ? parsed.app : "MLBB Stats Hub",
        exportedAt:
          typeof parsed.exportedAt === "string"
            ? parsed.exportedAt
            : new Date().toISOString(),
        userEmail:
          typeof parsed.userEmail === "string" ? parsed.userEmail : undefined,
        deviceInfo:
          typeof parsed.deviceInfo === "string" ? parsed.deviceInfo : undefined,
        players,
        favorites,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function exportBackupToFile(
  players: Player[],
  favorites: string[],
  userEmail?: string,
  deviceInfo?: string
): Promise<{ success: boolean; message: string; fileName?: string }> {
  const json = buildExportJson(players, favorites, userEmail, deviceInfo);
  const stamp = new Date().toISOString().slice(0, 10);
  const fileName = `mlbb-stats-backup-${stamp}.json`;

  if (Platform.OS === "web") {
    if (typeof document === "undefined" || typeof Blob === "undefined") {
      return {
        success: false,
        message: "Browser tidak mendukung unduhan file.",
      };
    }
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return {
      success: true,
      message: `File backup ${fileName} berhasil diunduh.`,
      fileName,
    };
  }

  const exportFile = new File(Paths.cache, fileName);
  if (!exportFile.exists) {
    exportFile.create({ intermediates: true, overwrite: true });
  }
  exportFile.write(json);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    return {
      success: true,
      message: `Backup disimpan di penyimpanan internal (${exportFile.uri}).`,
      fileName,
    };
  }

  await Sharing.shareAsync(exportFile.uri, {
    mimeType: "application/json",
    dialogTitle: "Simpan / Bagikan Backup Stats MLBB",
    UTI: "public.json",
  });

  return {
    success: true,
    message: "Backup JSON siap disimpan atau dibagikan.",
    fileName,
  };
}

export async function pickAndReadBackupFile(): Promise<{
  canceled: boolean;
  payload: ExportBackupPayload | null;
  asset?: DocumentPicker.DocumentPickerAsset;
  fileName?: string;
  error?: string;
}> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["application/json", "text/plain", "*/*"],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return { canceled: true, payload: null };
  }

  const asset = result.assets[0];
  let content = "";

  if (Platform.OS === "web") {
    if (asset.file) {
      content = await asset.file.text();
    } else if (asset.uri) {
      const response = await fetch(asset.uri);
      content = await response.text();
    }
  } else {
    const pickedFile = new File(asset.uri);
    content = await pickedFile.text();
  }

  const payload = parseBackupJson(content);
  if (!payload) {
    return {
      canceled: false,
      payload: null,
      asset,
      fileName: asset.name,
      error:
        "Format file backup tidak valid. Pastikan file berasal dari ekspor JSON MLBB Stats Hub.",
    };
  }

  return {
    canceled: false,
    payload,
    asset,
    fileName: asset.name,
  };
}

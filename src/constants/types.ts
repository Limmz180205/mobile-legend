// ===== TYPE & INTERFACE (Modul 1 - 5.5 B) =====

// Union type: nilainya hanya boleh salah satu dari pilihan ini
export type Role =
  | "Tank"
  | "Fighter"
  | "Assassin"
  | "Mage"
  | "Marksman"
  | "Support";

export type Rank = "Epic" | "Legend" | "Mythic" | "Mythical Glory";

// Interface: bentuk/struktur objek pemain
export interface Player {
  readonly id: string | number; // readonly: tidak bisa diubah setelah dibuat
  name: string;
  team: string;
  role: Role;
  mainHero: string;
  rank: Rank;
  matches: number;
  wins: number;
  kills: number;
  deaths: number;
  assists: number;
  badge?: string; // opsional (tanda "?")
  avatar?: string; // opsional: avatar dari API
}

// Interface untuk kotak ringkasan di bagian atas
export interface SummaryItem {
  id: string;
  label: string;
  value: string;
  icon: "people" | "game-controller" | "skull" | "trophy";
}

// ===== MODUL 2 =====

// Tab di halaman detail pemain (dikirim lewat parameter route ?tab=...)
export type DetailTab = "stats" | "profile";

// Bentuk data yang dibagikan lewat Context (Modul 2 - useContext)
export interface FavoritesContextType {
  favorites: (string | number)[];
  toggleFavorite: (id: string | number) => void;
  isFavorite: (id: string | number) => boolean;
  setFavoritesList: (ids: (string | number)[]) => void;
}

// ===== CRUD & BACKUP TYPES (Supabase + Local Backup) =====
export interface PlayerInput {
  name: string;
  team: string;
  role: Role;
  mainHero: string;
  rank: Rank;
  matches: number;
  wins: number;
  kills: number;
  deaths: number;
  assists: number;
  badge?: string;
  avatar?: string;
}

export type SyncStatus = "synced" | "local_only" | "offline" | "table_missing";

export interface BackupSnapshot {
  id: string;
  label: string;
  source: "local" | "cloud";
  createdAt: string;
  totalPlayers: number;
  players: Player[];
  favorites: string[];
}

export interface ExportBackupPayload {
  version: number;
  app: string;
  exportedAt: string;
  userEmail?: string;
  deviceInfo?: string;
  players: Player[];
  favorites: string[];
}

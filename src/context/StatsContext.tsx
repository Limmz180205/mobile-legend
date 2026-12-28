import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  BackupSnapshot,
  Player,
  PlayerInput,
  SyncStatus,
} from "../constants/types";
import {
  createBackupSnapshot,
  createPlayerStat,
  CrudActionResult,
  deletePlayerStat,
  loadStatsWithBackup,
  restoreFromBackup,
  syncLocalToSupabase,
  updatePlayerStat,
} from "../services/playerStatsService";
import { useAuth } from "./AuthContext";
import { useFavorites } from "./FavoritesContext";

export interface StatsContextType {
  players: Player[];
  loading: boolean;
  syncing: boolean;
  error: string | null;
  syncStatus: SyncStatus;
  lastBackupAt: string | null;
  pendingSync: boolean;
  notice: string | null;
  refreshPlayers: () => Promise<void>;
  addPlayer: (input: PlayerInput) => Promise<CrudActionResult>;
  editPlayer: (id: string, input: PlayerInput) => Promise<CrudActionResult>;
  removePlayer: (id: string) => Promise<CrudActionResult<null>>;
  createBackup: (
    label?: string
  ) => Promise<{ localSnapshot: BackupSnapshot; cloudSaved: boolean; message: string }>;
  restoreBackup: (
    restoredPlayers: Player[],
    restoredFavorites: string[],
    label: string
  ) => Promise<CrudActionResult<Player[]>>;
  syncNow: () => Promise<CrudActionResult<Player[]>>;
}

const StatsContext = createContext<StatsContextType | undefined>(undefined);

export function StatsProvider({ children }: { children: ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const { favorites, setFavoritesList } = useFavorites();

  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local_only");
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [pendingSync, setPendingSync] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadFromService = useCallback(
    async (userId?: string, userEmail?: string) => {
      try {
        const result = await loadStatsWithBackup(userId, userEmail);
        setPlayers(result.players);
        setSyncStatus(result.status);
        setLastBackupAt(result.lastBackupAt);
        setPendingSync(result.pendingSync);
        setNotice(result.notice ?? null);
        setError(null);
        if (result.favorites.length > 0) {
          setFavoritesList(result.favorites);
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : "Gagal memuat data statistik";
        setError(msg);
      } finally {
        setLoading(false);
      }
    },
    [setFavoritesList]
  );

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    loadStatsWithBackup(user?.id, user?.email ?? undefined)
      .then((result) => {
        if (!active) return;
        setPlayers(result.players);
        setSyncStatus(result.status);
        setLastBackupAt(result.lastBackupAt);
        setPendingSync(result.pendingSync);
        setNotice(result.notice ?? null);
        setError(null);
        if (result.favorites.length > 0) {
          setFavoritesList(result.favorites);
        }
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Gagal memuat data statistik"
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authLoading, user?.id, user?.email, setFavoritesList]);

  const refreshPlayers = useCallback(async () => {
    setSyncing(true);
    await loadFromService(user?.id, user?.email ?? undefined);
    setSyncing(false);
  }, [loadFromService, user?.id, user?.email]);

  const addPlayer = useCallback(
    async (input: PlayerInput): Promise<CrudActionResult> => {
      setSyncing(true);
      try {
        const res = await createPlayerStat(
          input,
          user?.id,
          user?.email ?? undefined
        );
        if (res.data) {
          const created = res.data;
          setPlayers((prev) => [created, ...prev]);
        }
        setSyncStatus(res.status);
        setPendingSync(!res.synced);
        setLastBackupAt(new Date().toISOString());
        return res;
      } finally {
        setSyncing(false);
      }
    },
    [user?.id, user?.email]
  );

  const editPlayer = useCallback(
    async (id: string, input: PlayerInput): Promise<CrudActionResult> => {
      setSyncing(true);
      try {
        const res = await updatePlayerStat(
          id,
          input,
          user?.id,
          user?.email ?? undefined
        );
        if (res.data) {
          const updated = res.data;
          setPlayers((prev) => {
            const exists = prev.some((p) => String(p.id) === String(id));
            return exists
              ? prev.map((p) => (String(p.id) === String(id) ? updated : p))
              : [updated, ...prev];
          });
        }
        setSyncStatus(res.status);
        setPendingSync(!res.synced);
        setLastBackupAt(new Date().toISOString());
        return res;
      } finally {
        setSyncing(false);
      }
    },
    [user?.id, user?.email]
  );

  const removePlayer = useCallback(
    async (id: string): Promise<CrudActionResult<null>> => {
      setSyncing(true);
      try {
        const res = await deletePlayerStat(
          id,
          user?.id,
          user?.email ?? undefined
        );
        setPlayers((prev) => prev.filter((p) => String(p.id) !== String(id)));
        setSyncStatus(res.status);
        setPendingSync(!res.synced);
        setLastBackupAt(new Date().toISOString());
        return res;
      } finally {
        setSyncing(false);
      }
    },
    [user?.id, user?.email]
  );

  const createBackup = useCallback(
    async (label = "Backup Manual") => {
      setSyncing(true);
      try {
        const favStrings = favorites.map((f) => String(f));
        const res = await createBackupSnapshot(
          label,
          players,
          favStrings,
          user?.id,
          user?.email ?? undefined
        );
        setLastBackupAt(new Date().toISOString());
        return res;
      } finally {
        setSyncing(false);
      }
    },
    [favorites, players, user?.id, user?.email]
  );

  const restoreBackup = useCallback(
    async (
      restoredPlayers: Player[],
      restoredFavorites: string[],
      label: string
    ) => {
      setSyncing(true);
      try {
        const res = await restoreFromBackup(
          restoredPlayers,
          restoredFavorites,
          label,
          user?.id,
          user?.email ?? undefined
        );
        if (res.data) {
          setPlayers(res.data);
        }
        setFavoritesList(restoredFavorites);
        setSyncStatus(res.status);
        setPendingSync(!res.synced);
        setLastBackupAt(new Date().toISOString());
        return res;
      } finally {
        setSyncing(false);
      }
    },
    [setFavoritesList, user?.id, user?.email]
  );

  const syncNow = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await syncLocalToSupabase(user?.id, user?.email ?? undefined);
      setSyncStatus(res.status);
      setPendingSync(!res.synced);
      if (res.synced) {
        setNotice(null);
      }
      setLastBackupAt(new Date().toISOString());
      return res;
    } finally {
      setSyncing(false);
    }
  }, [user?.id, user?.email]);

  return (
    <StatsContext.Provider
      value={{
        players,
        loading,
        syncing,
        error,
        syncStatus,
        lastBackupAt,
        pendingSync,
        notice,
        refreshPlayers,
        addPlayer,
        editPlayer,
        removePlayer,
        createBackup,
        restoreBackup,
        syncNow,
      }}
    >
      {children}
    </StatsContext.Provider>
  );
}

export function useStats(): StatsContextType {
  const ctx = useContext(StatsContext);
  if (!ctx) {
    throw new Error("useStats harus dipakai di dalam <StatsProvider>");
  }
  return ctx;
}

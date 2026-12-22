import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { FavoritesContextType } from "../constants/types";
import { syncFavoriteToSupabase } from "../services/playerStatsService";
import {
  getLocalFavorites,
  saveLocalFavorites,
} from "../services/statsStorageService";
import { useAuth } from "./AuthContext";

// ===== useContext (Modul 2 + Modul 4 Persistent Backup) =====
const FavoritesContext = createContext<FavoritesContextType | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [favorites, setFavorites] = useState<(string | number)[]>([]);

  useEffect(() => {
    let active = true;
    const scopeId = user?.id || "guest";

    getLocalFavorites(scopeId).then((stored) => {
      if (active) {
        setFavorites(stored);
      }
    });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const setFavoritesList = useCallback(
    (ids: (string | number)[]) => {
      const normalized = ids.map((id) => String(id));
      setFavorites(normalized);
      saveLocalFavorites(user?.id || "guest", normalized);
    },
    [user?.id]
  );

  const toggleFavorite = useCallback(
    (id: string | number) => {
      const targetId = String(id);
      setFavorites((prev) => {
        const exists = prev.some((f) => String(f) === targetId);
        const next = exists
          ? prev.filter((f) => String(f) !== targetId)
          : [...prev, targetId];

        syncFavoriteToSupabase(targetId, !exists, next, user?.id);
        return next;
      });
    },
    [user?.id]
  );

  const isFavorite = useCallback(
    (id: string | number): boolean =>
      favorites.some((f) => String(f) === String(id)),
    [favorites]
  );

  return (
    <FavoritesContext.Provider
      value={{ favorites, toggleFavorite, isFavorite, setFavoritesList }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites(): FavoritesContextType {
  const ctx = useContext(FavoritesContext);
  if (ctx === null) {
    throw new Error("useFavorites harus dipakai di dalam FavoritesProvider");
  }
  return ctx;
}

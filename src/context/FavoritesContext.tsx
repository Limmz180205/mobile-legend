<<<<<<< HEAD
import { createContext, ReactNode, useContext, useState, useEffect } from "react";
import { useAuth } from "./AuthContext";
=======
import { createContext, ReactNode, useContext, useState } from "react";
>>>>>>> 7f168c6b4aa4b1b8108bbf70d0d7cc5438d81937
import { FavoritesContextType } from "../constants/types";

// ===== useContext (Modul 2 - 2.4) =====
// 1. createContext: bikin "wadah" data. Nilai default null = belum ada Provider.
const FavoritesContext = createContext<FavoritesContextType | null>(null);

// 2. Provider: membungkus layar, semua child bisa mengakses value-nya
//    tanpa prop drilling (index, detail, dan favorites memakai data yang sama).
export function FavoritesProvider({ children }: { children: ReactNode }) {
    // useState: daftar id favorit. Kalau berubah, layar yang memakainya re-render.
    const [favorites, setFavorites] = useState<(string | number)[]>([]);

<<<<<<< HEAD
    const { user } = useAuth();
    useEffect(() => { setFavorites([]); }, [user?.id]);

    const toggleFavorite = (id: string | number) => {
        setFavorites(previous => previous.includes(id) ? previous.filter(f => f !== id) : [...previous, id]);
=======
    const toggleFavorite = (id: string | number) => {
        if (favorites.includes(id)) {
            setFavorites(favorites.filter((f) => f !== id));
        } else {
            setFavorites([...favorites, id]);
        }
>>>>>>> 7f168c6b4aa4b1b8108bbf70d0d7cc5438d81937
    };

    const isFavorite = (id: string | number): boolean => favorites.includes(id);

    return (
        <FavoritesContext.Provider value={{ favorites, toggleFavorite, isFavorite }}>
            {children}
        </FavoritesContext.Provider>
    );
}

// 3. Custom hook: pembungkus useContext supaya pemakaian di layar lebih ringkas
export function useFavorites(): FavoritesContextType {
    const ctx = useContext(FavoritesContext);
    if (ctx === null) {
        throw new Error("useFavorites harus dipakai di dalam FavoritesProvider");
    }
    return ctx;
}

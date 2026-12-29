import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";
import Loading from "../components/Loading";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { FavoritesProvider } from "../context/FavoritesContext";
import { NotificationProvider } from "../context/NotificationContext";
import { StatsProvider } from "../context/StatsContext";

function RootLayoutNav() {
  const { session, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const currentSegment = segments[0];
    const inAuthRoute =
      currentSegment === "login" || currentSegment === "register";

    if (!session && !inAuthRoute) {
      router.replace("/login");
    } else if (session && inAuthRoute) {
      router.replace("/");
    }
  }, [session, isLoading, segments, router]);

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#0b1020",
        }}
      >
        <Loading message="Memeriksa sesi autentikasi..." />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: "#0b1020" },
        headerTintColor: "#facc15",
        headerTitleStyle: { fontWeight: "bold" },
        contentStyle: { backgroundColor: "#0b1020" },
      }}
    >
      {/* Layar Utama (Protected) */}
      <Stack.Screen
        name="index"
        options={{ title: "Home", headerShown: false }}
      />
      {/* Layar Autentikasi (Public) */}
      <Stack.Screen
        name="login"
        options={{ title: "Masuk", headerShown: false }}
      />
      <Stack.Screen
        name="register"
        options={{ title: "Daftar Akun", headerShown: false }}
      />
      {/* Layar Aplikasi Lainnya (Protected) */}
      <Stack.Screen name="search" options={{ title: "Cari Karakter" }} />
      <Stack.Screen name="player/[id]" options={{ title: "Detail Pemain" }} />
      <Stack.Screen name="favorites" options={{ title: "Pemain Favorit" }} />
      <Stack.Screen name="profile" options={{ title: "Profil Saya" }} />
      <Stack.Screen
        name="stats-form"
        options={{ title: "Kelola Stats Pemain" }}
      />
      <Stack.Screen
        name="backup"
        options={{ title: "Backup & Restore Data" }}
      />
      <Stack.Screen name="device" options={{ title: "Device Access" }} />
      <Stack.Screen name="camera" options={{ title: "Kamera" }} />
      <Stack.Screen name="document" options={{ title: "Dokumen" }} />
      <Stack.Screen name="location" options={{ title: "GPS" }} />
      <Stack.Screen name="files" options={{ title: "File Saya" }} />
      <Stack.Screen name="notes" options={{ title: "Catatan MLBB" }} />
      <Stack.Screen
        name="notifications"
        options={{ title: "Pusat Notifikasi (Modul 6)" }}
      />
      <Stack.Screen
        name="local"
        options={{ title: "Notifikasi Lokal & Terjadwal" }}
      />
      <Stack.Screen
        name="push"
        options={{ title: "Token & Remote Push" }}
      />
      <Stack.Screen
        name="alert-monitor"
        options={{ title: "Monitor Kondisi Win Rate" }}
      />
    </Stack>
  );
}

// ===== ROOT LAYOUT =====
export default function RootLayout() {
  return (
    <AuthProvider>
      <FavoritesProvider>
        <StatsProvider>
          <NotificationProvider>
            <RootLayoutNav />
          </NotificationProvider>
        </StatsProvider>
      </FavoritesProvider>
    </AuthProvider>
  );
}

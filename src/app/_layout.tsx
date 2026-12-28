import { Stack, useRootNavigationState, useRouter, useSegments } from "expo-router";
import { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import Loading from "../components/Loading";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { FavoritesProvider } from "../context/FavoritesContext";
import { StatsProvider } from "../context/StatsContext";
import { NotificationProvider, useNotificationActivity } from "../context/NotificationContext";

function RootLayoutNav() {
  const { session, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  const navigation = useRootNavigationState();
  const { pendingDestination, consumeDestination } = useNotificationActivity();
  const redirectingFromAuth = useRef(false);
  const inAuthRoute = segments[0] === "login" || segments[0] === "register";

  // Satu pintu untuk guard dan deep link notifikasi. Tunggu navigator serta sesi.
  useEffect(() => {
    if (isLoading || !navigation?.key) return;
    if (!session) {
      redirectingFromAuth.current = false;
      if (!inAuthRoute) router.replace("/login");
      return; // Simpan tujuan push sampai pengguna login.
    }
    if (!inAuthRoute) redirectingFromAuth.current = false;
    if (pendingDestination) {
      if (inAuthRoute) {
        redirectingFromAuth.current = true;
        router.replace(pendingDestination);
      }
      else router.navigate(pendingDestination);
      consumeDestination();
    } else if (inAuthRoute && !redirectingFromAuth.current) {
      router.replace("/");
    }
  }, [session, isLoading, inAuthRoute, navigation?.key, pendingDestination, consumeDestination, router]);

  const showLoading = isLoading || (!session && !inAuthRoute) || (!!session && inAuthRoute);
  return (
    <View style={{ flex: 1 }}>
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
      <Stack.Screen name="push" options={{ title: "Notifikasi MLBB" }} />
      <Stack.Screen name="Camera" options={{ title: "Kamera" }} />
      <Stack.Screen name="profile" options={{ title: "Profil Saya" }} />
      <Stack.Screen
        name="stats-form"
        options={{ title: "Kelola Stats Pemain" }}
      />
      <Stack.Screen
        name="backup"
        options={{ title: "Backup & Restore Data" }}
      />
    </Stack>
    {showLoading && <View style={[StyleSheet.absoluteFill, { justifyContent: "center", alignItems: "center", backgroundColor: "#0b1020" }]}><Loading message="Memeriksa sesi autentikasi..." /></View>}
    </View>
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

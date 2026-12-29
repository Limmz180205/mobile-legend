import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { Platform } from "react-native";

export const ANDROID_TACTICAL_CHANNEL_ID = "mlbb-tactical-alerts";

export interface NotificationPayloadData {
  screen?: string;
  playerId?: string;
  tab?: "stats" | "profile";
  action?: string;
  [key: string]: unknown;
}

export interface PushRegistrationResult {
  token: string | null;
  granted: boolean;
  permissionStatus: string;
  isPhysicalDevice: boolean;
  projectId: string | null;
  channelConfigured: boolean;
  error?: string;
}

export interface RemotePushRequest {
  to: string;
  title: string;
  body: string;
  data?: NotificationPayloadData;
}

export interface RemotePushResponse {
  success: boolean;
  message: string;
  receipt?: unknown;
}

/**
 * 1. Konfigurasi perilaku notifikasi saat aplikasi sedang aktif di Foreground.
 * Menggunakan properti SDK 58 (shouldShowBanner & shouldShowList).
 */
export function configureForegroundNotificationHandler(): void {
  if (Platform.OS === "web") return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/**
 * 2. Menyiapkan Saluran Notifikasi Android (wajib sejak Android 8.0 / API 26+)
 * dengan AndroidImportance.MAX agar muncul sebagai Heads-Up Banner.
 */
export async function setupAndroidNotificationChannel(): Promise<boolean> {
  if (Platform.OS !== "android") return true;
  try {
    await Notifications.setNotificationChannelAsync(ANDROID_TACTICAL_CHANNEL_ID, {
      name: "MLBB Tactical Notifications",
      description: "Notifikasi statistik pemain, pengingat match, dan alert push MLBB Stats Hub",
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#facc15",
      sound: "default",
    });
    return true;
  } catch (err) {
    console.warn("[Notifications] Gagal mengatur Android channel:", err);
    return false;
  }
}

/**
 * 3. Memeriksa dan meminta izin notifikasi dari sistem operasi.
 */
export async function ensureNotificationPermissions(): Promise<{
  granted: boolean;
  status: string;
}> {
  if (Platform.OS === "web") {
    return { granted: false, status: "unsupported_web" };
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  return {
    granted: finalStatus === "granted",
    status: finalStatus,
  };
}

/**
 * 4. Pendaftaran Token Push Jarak Jauh (Modul 6 Section 3.2 - 3.3):
 *    - Validasi perangkat fisik (Device.isDevice)
 *    - Konfigurasi saluran Android
 *    - Permintaan izin notifikasi
 *    - Mengambil ExponentPushToken melalui getExpoPushTokenAsync
 */
export async function registerForPushNotificationsAsync(): Promise<PushRegistrationResult> {
  const projectId =
    (Constants?.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas
      ?.projectId ??
    Constants?.easConfig?.projectId ??
    null;

  if (Platform.OS === "web") {
    return {
      token: null,
      granted: false,
      permissionStatus: "unsupported_web",
      isPhysicalDevice: false,
      projectId,
      channelConfigured: false,
      error:
        "Push notification native tidak tersedia di browser Web. Jalankan pada perangkat Android/iOS fisik menggunakan Expo Go atau Development Build.",
    };
  }

  const channelConfigured = await setupAndroidNotificationChannel();

  if (!Device.isDevice) {
    return {
      token: null,
      granted: false,
      permissionStatus: "emulator",
      isPhysicalDevice: false,
      projectId,
      channelConfigured,
      error:
        "Pendaftaran ExponentPushToken memerlukan perangkat fisik Android/iOS (emulator/simulator tidak memiliki token push perangkat keras).",
    };
  }

  const perm = await ensureNotificationPermissions();
  if (!perm.granted) {
    return {
      token: null,
      granted: false,
      permissionStatus: perm.status,
      isPhysicalDevice: true,
      projectId,
      channelConfigured,
      error: "Izin notifikasi ditolak oleh pengguna. Aktifkan izin notifikasi di pengaturan perangkat.",
    };
  }

  try {
    const pushTokenData = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    return {
      token: pushTokenData.data,
      granted: true,
      permissionStatus: perm.status,
      isPhysicalDevice: true,
      projectId,
      channelConfigured,
    };
  } catch (err: unknown) {
    const rawMsg =
      err instanceof Error ? err.message : "Gagal mengambil ExponentPushToken";
    const hint = !projectId
      ? " (Catatan: projectId EAS belum dikonfigurasi di app.json atau jalankan lewat Expo Go dengan akun Expo)."
      : "";
    return {
      token: null,
      granted: true,
      permissionStatus: perm.status,
      isPhysicalDevice: true,
      projectId,
      channelConfigured,
      error: `${rawMsg}${hint}`,
    };
  }
}

/**
 * 5A. Pemberitahuan Lokal Instan (trigger: null)
 */
export async function triggerInstantLocalNotification(
  title: string,
  body: string,
  data?: NotificationPayloadData
): Promise<string> {
  if (Platform.OS === "web") {
    throw new Error("Notifikasi lokal native hanya tersedia pada Android dan iOS.");
  }

  await setupAndroidNotificationChannel();
  const perm = await ensureNotificationPermissions();
  if (!perm.granted) {
    throw new Error("Izin notifikasi belum diberikan oleh pengguna.");
  }

  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: "default",
      data: data ?? {},
    },
    trigger: null,
  });
}

/**
 * 5B. Pemberitahuan Lokal Tertunda (TIME_INTERVAL)
 */
export async function scheduleDelayedLocalNotification(
  seconds: number,
  title: string,
  body: string,
  data?: NotificationPayloadData
): Promise<string> {
  if (Platform.OS === "web") {
    throw new Error("Penjadwalan notifikasi lokal hanya tersedia pada Android dan iOS.");
  }

  await setupAndroidNotificationChannel();
  const perm = await ensureNotificationPermissions();
  if (!perm.granted) {
    throw new Error("Izin notifikasi belum diberikan oleh pengguna.");
  }

  const safeSeconds = Math.max(1, Math.round(seconds));
  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: "default",
      data: data ?? {},
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: safeSeconds,
      repeats: false,
      ...(Platform.OS === "android"
        ? { channelId: ANDROID_TACTICAL_CHANNEL_ID }
        : {}),
    },
  });
}

/**
 * 5C. Pengingat Harian Berulang (Codelab 1: SchedulableTriggerInputTypes.DAILY)
 */
export async function scheduleDailyReminderNotification(
  hour: number,
  minute: number,
  title: string,
  body: string,
  data?: NotificationPayloadData
): Promise<string> {
  if (Platform.OS === "web") {
    throw new Error("Pengingat harian hanya tersedia pada Android dan iOS.");
  }

  await setupAndroidNotificationChannel();
  const perm = await ensureNotificationPermissions();
  if (!perm.granted) {
    throw new Error("Izin notifikasi belum diberikan oleh pengguna.");
  }

  const safeHour = Math.min(23, Math.max(0, Math.round(hour)));
  const safeMinute = Math.min(59, Math.max(0, Math.round(minute)));

  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: "default",
      data: data ?? {},
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: safeHour,
      minute: safeMinute,
      ...(Platform.OS === "android"
        ? { channelId: ANDROID_TACTICAL_CHANNEL_ID }
        : {}),
    },
  });
}

/**
 * 6. Membatalkan notifikasi terjadwal spesifik berdasarkan ID (Codelab 2)
 */
export async function cancelScheduledNotificationById(
  notificationId: string
): Promise<void> {
  if (Platform.OS === "web") return;
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

/**
 * 7. Membatalkan seluruh notifikasi terjadwal & membersihkan tray notifikasi
 */
export async function clearAllScheduledAndTrayNotifications(): Promise<void> {
  if (Platform.OS === "web") return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.dismissAllNotificationsAsync();
}

export async function getScheduledNotificationsList(): Promise<
  Notifications.NotificationRequest[]
> {
  if (Platform.OS === "web") return [];
  return Notifications.getAllScheduledNotificationsAsync();
}

/**
 * 8. Pengujian Remote Push melalui Expo Push API (Modul 6 Section 3.5)
 */
export async function sendTestRemotePushViaExpo(
  req: RemotePushRequest
): Promise<RemotePushResponse> {
  const token = req.to.trim();
  if (!token.startsWith("ExponentPushToken[") && !token.startsWith("ExpoPushToken[")) {
    return {
      success: false,
      message: "Token harus berformat ExponentPushToken[...] yang valid.",
    };
  }

  try {
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to: token,
        title: req.title.trim() || "MLBB Stats Hub Alert",
        body: req.body.trim() || "Notifikasi push jarak jauh dari Expo Push Service.",
        sound: "default",
        channelId: ANDROID_TACTICAL_CHANNEL_ID,
        data: req.data ?? { screen: "/push" },
      }),
    });

    const json = await response.json();
    if (!response.ok) {
      return {
        success: false,
        message: `HTTP ${response.status}: Gagal mengirim ke Expo Push API.`,
        receipt: json,
      };
    }

    const ticket = Array.isArray(json?.data) ? json.data[0] : json?.data;
    if (ticket?.status === "error") {
      return {
        success: false,
        message: ticket.message || "Expo Push Service mengembalikan status error.",
        receipt: json,
      };
    }

    return {
      success: true,
      message: "Muatan push berhasil dikirim ke Expo Push Server!",
      receipt: json,
    };
  } catch (err: unknown) {
    return {
      success: false,
      message:
        err instanceof Error
          ? err.message
          : "Gagal menghubungi server Expo Push API.",
    };
  }
}

export type ResolvedNotificationTarget =
  | { pathname: "/player/[id]"; params: { id: string; tab?: "stats" | "profile" } }
  | {
    pathname:
    | "/"
    | "/local"
    | "/push"
    | "/notifications"
    | "/alert-monitor"
    | "/backup"
    | "/profile"
    | "/favorites"
    | "/search"
    | "/stats-form"
    | "/device";
  };

const ALLOWED_STATIC_ROUTES = new Set([
  "/",
  "/local",
  "/push",
  "/notifications",
  "/alert-monitor",
  "/backup",
  "/profile",
  "/favorites",
  "/search",
  "/stats-form",
  "/device",
]);

/**
 * 9. Codelab 3: Dispatcher Taktis — mengekstrak payload muatan notifikasi
 *    menjadi target navigasi Expo Router yang aman.
 *    Kembali ke "/" jika tujuan tidak ditentukan atau tidak valid.
 */
export function resolveNotificationTarget(
  rawData: Record<string, unknown> | undefined
): ResolvedNotificationTarget {
  if (!rawData) {
    return { pathname: "/" };
  }

  const rawScreen =
    typeof rawData.screen === "string" ? rawData.screen.trim() : "";
  const rawPlayerId =
    rawData.playerId !== undefined && rawData.playerId !== null
      ? String(rawData.playerId).trim()
      : "";
  const rawTab = rawData.tab === "profile" ? "profile" : "stats";

  if (rawScreen.startsWith("/player/")) {
    const extractedId = rawScreen.replace("/player/", "").split("?")[0].trim();
    if (extractedId) {
      return {
        pathname: "/player/[id]",
        params: { id: extractedId, tab: rawTab },
      };
    }
  }

  if (rawPlayerId && (!rawScreen || rawScreen === "/player/[id]")) {
    return {
      pathname: "/player/[id]",
      params: { id: rawPlayerId, tab: rawTab },
    };
  }

  if (rawScreen && ALLOWED_STATIC_ROUTES.has(rawScreen)) {
    return {
      pathname: rawScreen as Exclude<
        ResolvedNotificationTarget,
        { pathname: "/player/[id]" }
      >["pathname"],
    };
  }

  return { pathname: "/" };
}

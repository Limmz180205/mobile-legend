import { isRunningInExpoGo } from "expo";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { AndroidImportance, IosAuthorizationStatus } from "expo-notifications";
import { Platform } from "react-native";
import { isExpoPushToken, type NotificationDestination, toPayload } from "../utils/notificationPayload";

export const NOTIFICATION_CHANNEL = "mlbb-reminders";
export const supportsNotifications = Platform.OS === "android" || Platform.OS === "ios";
export const isAndroidExpoGo = Platform.OS === "android" && isRunningInExpoGo();
export const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

if (supportsNotifications) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export function assertNative() {
  if (!supportsNotifications) throw new Error("Notifikasi sistem tersedia di aplikasi Android/iOS, bukan browser.");
}

let channelReady = false;
let channelAttempt: Promise<void> | undefined;

export async function setupChannel(): Promise<void> {
  assertNative();
  if (Platform.OS !== "android" || channelReady) return;
  if (!channelAttempt) {
    channelAttempt = (async () => {
      // Expo Go can reject optional native channel fields. Try a minimal channel first.
      try {
        await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL, {
          name: "Pengingat MLBB Stats",
          importance: AndroidImportance.MAX,
        });
        channelReady = true;
      } catch {
        // Let Expo use its system fallback channel instead of blocking permission checks.
        channelReady = false;
      }
    })().finally(() => { channelAttempt = undefined; });
  }
  await channelAttempt;
}

export function getActiveNotificationChannel(): string | undefined {
  return Platform.OS === "android" && channelReady ? NOTIFICATION_CHANNEL : undefined;
}

export function permissionGranted(permission: Notifications.NotificationPermissionsStatus) {
  if (Platform.OS === "ios" && permission.ios) {
    return [
      IosAuthorizationStatus.AUTHORIZED,
      IosAuthorizationStatus.PROVISIONAL,
      IosAuthorizationStatus.EPHEMERAL,
    ].includes(permission.ios.status);
  }
  return permission.granted;
}

export async function getNotificationPermission() {
  await setupChannel();
  return Notifications.getPermissionsAsync();
}
export async function ensureNotificationPermission() {
  let status = await getNotificationPermission();
  if (!permissionGranted(status) && status.canAskAgain) {
    status = await Notifications.requestPermissionsAsync();
  }
  if (!permissionGranted(status)) {
    throw new Error("Izin notifikasi ditolak. Aktifkan melalui Pengaturan aplikasi, kemudian coba lagi.");
  }
  return status;
}

export async function registerForPushNotificationsAsync(): Promise<string> {
  assertNative();
  if (isAndroidExpoGo) throw new Error("Push jarak jauh Android tidak didukung Expo Go. Gunakan development build yang sudah dikonfigurasi Firebase.");
  if (!Device.isDevice) throw new Error("Gunakan HP fisik untuk pendaftaran token push sesuai Modul 6.");
  if (typeof projectId !== "string" || !projectId.trim()) {
    throw new Error("Project ID EAS belum ada. Jalankan npx eas-cli@latest init, lalu build ulang.");
  }
  await ensureNotificationPermission();
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  if (!isExpoPushToken(data)) throw new Error("Token dari Expo tidak valid.");
  return data;
}

export async function scheduleLocalNotification(
  title: string, body: string, destination: NotificationDestination, seconds?: number
): Promise<string> {
  if (!title.trim() || !body.trim()) throw new Error("Judul dan pesan wajib diisi.");
  if (seconds !== undefined && (!Number.isSafeInteger(seconds) || seconds < 1 || seconds > 86400)) {
    throw new Error("Waktu pengingat harus 1–86400 detik.");
  }
  await ensureNotificationPermission();
  const scheduledFor = seconds === undefined ? Date.now() : Date.now() + seconds * 1000;
  const channelId = getActiveNotificationChannel();
  const trigger: Notifications.NotificationTriggerInput =
    seconds === undefined
      ? channelId ? { channelId } : null
      : { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, repeats: false, ...(channelId ? { channelId } : {}) };
  return Notifications.scheduleNotificationAsync({
    content: {
      title: title.trim(), body: body.trim(), sound: "default",
      data: { ...toPayload(destination), kind: "mlbb-reminder", scheduledFor },
    },
    trigger,
  });
}

export async function listScheduledNotifications(): Promise<Notifications.NotificationRequest[]> {
  assertNative();
  const requests = await Notifications.getAllScheduledNotificationsAsync();
  return requests.sort((a, b) => Number(a.content.data?.scheduledFor ?? 0) - Number(b.content.data?.scheduledFor ?? 0));
}
export async function cancelScheduledNotification(identifier: string) {
  assertNative();
  await Notifications.cancelScheduledNotificationAsync(identifier);
}
export async function cancelAllScheduledNotifications() {
  assertNative();
  await Notifications.cancelAllScheduledNotificationsAsync();
}

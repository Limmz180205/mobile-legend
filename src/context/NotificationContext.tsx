import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Platform } from "react-native";
import {
  cancelScheduledNotificationById,
  clearAllScheduledAndTrayNotifications,
  configureForegroundNotificationHandler,
  getScheduledNotificationsList,
  PushRegistrationResult,
  registerForPushNotificationsAsync,
  resolveNotificationTarget,
} from "../services/notificationService";
import { triggerImpactHaptic, triggerSuccessHaptic } from "../utils/haptics";
import { useAuth } from "./AuthContext";

// Konfigurasi handler foreground di level atas (sesuai Modul 6 Section 2.1)
configureForegroundNotificationHandler();

export interface NotificationLogEntry {
  id: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  lifecycle: "foreground" | "background_or_tap" | "cold_start";
  routedTo?: string;
  receivedAt: string;
}

export interface NotificationContextType {
  expoPushToken: string | null;
  registrationInfo: PushRegistrationResult | null;
  isRegistering: boolean;
  scheduledNotifications: Notifications.NotificationRequest[];
  lastScheduledId: string | null;
  notificationLogs: NotificationLogEntry[];
  registerPushToken: () => Promise<PushRegistrationResult>;
  refreshScheduledNotifications: () => Promise<void>;
  setLastScheduledId: (id: string | null) => void;
  cancelNotification: (id: string) => Promise<void>;
  clearAllNotifications: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(
  undefined
);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { session, isLoading: authLoading } = useAuth();

  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [registrationInfo, setRegistrationInfo] =
    useState<PushRegistrationResult | null>(null);
  const [isRegistering, setIsRegistering] = useState<boolean>(false);
  const [scheduledNotifications, setScheduledNotifications] = useState<
    Notifications.NotificationRequest[]
  >([]);
  const [lastScheduledId, setLastScheduledId] = useState<string | null>(null);
  const [notificationLogs, setNotificationLogs] = useState<
    NotificationLogEntry[]
  >([]);

  const handledResponseIdsRef = useRef<Set<string>>(new Set());

  const appendLog = useCallback((entry: NotificationLogEntry) => {
    setNotificationLogs((prev) => [entry, ...prev].slice(0, 15));
  }, []);

  const refreshScheduledNotifications = useCallback(async () => {
    try {
      const items = await getScheduledNotificationsList();
      setScheduledNotifications(items);
    } catch (err) {
      console.warn("[Notifications] Gagal mengambil daftar terjadwal:", err);
    }
  }, []);

  const registerPushToken =
    useCallback(async (): Promise<PushRegistrationResult> => {
      setIsRegistering(true);
      try {
        const res = await registerForPushNotificationsAsync();
        setRegistrationInfo(res);
        if (res.token) {
          setExpoPushToken(res.token);
          await triggerSuccessHaptic();
        }
        return res;
      } finally {
        setIsRegistering(false);
      }
    }, []);

  const cancelNotification = useCallback(
    async (id: string) => {
      await cancelScheduledNotificationById(id);
      if (lastScheduledId === id) {
        setLastScheduledId(null);
      }
      await refreshScheduledNotifications();
    },
    [lastScheduledId, refreshScheduledNotifications]
  );

  const clearAllNotifications = useCallback(async () => {
    await clearAllScheduledAndTrayNotifications();
    setLastScheduledId(null);
    await refreshScheduledNotifications();
  }, [refreshScheduledNotifications]);

  // Helper Dispatcher Taktis: merutekan respons ketukan notifikasi ke layar dalam aplikasi
  const routeFromResponse = useCallback(
    (
      response: Notifications.NotificationResponse,
      lifecycle: "background_or_tap" | "cold_start"
    ) => {
      const notifId = response.notification.request.identifier;
      const dedupKey = `${notifId}_${response.actionIdentifier}`;
      if (handledResponseIdsRef.current.has(dedupKey)) {
        return;
      }
      handledResponseIdsRef.current.add(dedupKey);

      const content = response.notification.request.content;
      const payload = (content.data ?? {}) as Record<string, unknown>;
      const target = resolveNotificationTarget(payload);

      appendLog({
        id: notifId,
        title: content.title || "Notifikasi",
        body: content.body || "-",
        data: payload,
        lifecycle,
        routedTo:
          target.pathname === "/player/[id]"
            ? `/player/${target.params.id}`
            : target.pathname,
        receivedAt: new Date().toISOString(),
      });

      if (target.pathname === "/player/[id]") {
        router.push({
          pathname: "/player/[id]",
          params: target.params,
        });
      } else {
        router.push(target.pathname);
      }
    },
    [appendLog, router]
  );

  // Sinkronkan daftar notifikasi terjadwal saat mount
  useEffect(() => {
    if (Platform.OS === "web") return;
    getScheduledNotificationsList()
      .then(setScheduledNotifications)
      .catch(() => {});
  }, []);

  // Siklus Hidup Notifikasi: Cold-Start, Foreground Listener, & Tap Response Listener
  useEffect(() => {
    if (Platform.OS === "web" || authLoading || !session) {
      return;
    }

    // 1. Cold-Start: cek apakah aplikasi diluncurkan dengan mengetuk notifikasi dari kondisi mati
    try {
      const lastResponse = Notifications.getLastNotificationResponse();
      if (lastResponse) {
        routeFromResponse(lastResponse, "cold_start");
        Notifications.clearLastNotificationResponse();
      }
    } catch (err) {
      console.warn("[Notifications] Cold-start check error:", err);
    }

    // 2. Foreground: notifikasi tiba saat aplikasi sedang dibuka di layar
    const receivedSubscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        const content = notification.request.content;
        const payload = (content.data ?? {}) as Record<string, unknown>;

        triggerImpactHaptic();
        appendLog({
          id: notification.request.identifier,
          title: content.title || "Notifikasi Masuk",
          body: content.body || "-",
          data: payload,
          lifecycle: "foreground",
          receivedAt: new Date().toISOString(),
        });
        refreshScheduledNotifications();
      }
    );

    // 3. Background / Tap: pengguna mengetuk spanduk notifikasi di baki sistem
    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        routeFromResponse(response, "background_or_tap");
        refreshScheduledNotifications();
      });

    // Pembersihan langganan agar tidak terjadi memory leak / zombie listener
    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
    };
  }, [
    authLoading,
    session,
    appendLog,
    refreshScheduledNotifications,
    routeFromResponse,
  ]);

  return (
    <NotificationContext.Provider
      value={{
        expoPushToken,
        registrationInfo,
        isRegistering,
        scheduledNotifications,
        lastScheduledId,
        notificationLogs,
        registerPushToken,
        refreshScheduledNotifications,
        setLastScheduledId,
        cancelNotification,
        clearAllNotifications,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications(): NotificationContextType {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error(
      "useNotifications harus digunakan di dalam <NotificationProvider>"
    );
  }
  return ctx;
}

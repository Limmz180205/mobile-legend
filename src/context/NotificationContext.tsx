import * as Notifications from "expo-notifications";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { supportsNotifications, setupChannel } from "../services/notificationService";
import { parseDestination, type NotificationDestination } from "../utils/notificationPayload";

export type NotificationActivity = {
  title: string;
  body: string;
  destination: NotificationDestination;
  at: number;
  source: "foreground" | "tap" | "cold-start";
};
type ContextValue = {
  lastReceived: NotificationActivity | null;
  lastTapped: NotificationActivity | null;
  pendingDestination: NotificationDestination | null;
  consumeDestination: () => void;
};
const NotificationContext = createContext<ContextValue | null>(null);

function getActivity(notification: Notifications.Notification, source: NotificationActivity["source"]): NotificationActivity {
  const content = notification.request.content;
  return {
    title: content.title || "Notifikasi MLBB", body: content.body || "",
    destination: parseDestination(content.data), at: Date.now(), source,
  };
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [lastReceived, setLastReceived] = useState<NotificationActivity | null>(null);
  const [lastTapped, setLastTapped] = useState<NotificationActivity | null>(null);
  const [pendingDestination, setPendingDestination] = useState<NotificationDestination | null>(null);
  const seen = useRef(new Set<string>());

  useEffect(() => {
    if (!supportsNotifications) return;
    let active = true;
    let hadLiveTap = false;
    void setupChannel().catch((error) => console.warn("Notification channel:", error));

    function onTap(response: Notifications.NotificationResponse, source: "tap" | "cold-start") {
      if (!active || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
      const key = response.notification.request.identifier + ":" + response.actionIdentifier;
      if (seen.current.has(key)) return;
      seen.current.add(key);
      const activity = getActivity(response.notification, source);
      setLastTapped(activity);
      setPendingDestination(activity.destination);
    }

    const received = Notifications.addNotificationReceivedListener((notification) => {
      if (active) setLastReceived(getActivity(notification, "foreground"));
    });
    const tapped = Notifications.addNotificationResponseReceivedListener((response) => {
      hadLiveTap = true;
      onTap(response, "tap");
    });
    // Cold start: listener dipasang dulu supaya respons baru tidak hilang.
    void Notifications.getLastNotificationResponseAsync()
      .then((response) => { if (active && response && !hadLiveTap) onTap(response, "cold-start"); })
      .catch((error) => console.warn("Cold start notification:", error));

    return () => {
      active = false;
      received.remove();
      tapped.remove();
    };
  }, []);

  const consumeDestination = useCallback(() => {
    setPendingDestination(null);
    if (supportsNotifications) {
      void Notifications.clearLastNotificationResponseAsync().catch((error) => console.warn("Clear notification:", error));
    }
  }, []);

  return <NotificationContext.Provider value={{ lastReceived, lastTapped, pendingDestination, consumeDestination }}>{children}</NotificationContext.Provider>;
}
export function useNotificationActivity() {
  const context = useContext(NotificationContext);
  if (!context) throw new Error("NotificationProvider tidak ditemukan.");
  return context;
}

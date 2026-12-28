// Payload yang boleh membuka layar aplikasi. Jangan meneruskan URL arbitrer dari push.
export type SimpleScreen = "/" | "/favorites" | "/backup" | "/stats-form" | "/profile" | "/search" | "/push";
export type NotificationDestination =
  | { pathname: SimpleScreen }
  | { pathname: "/player/[id]"; params: { id: string; tab: "stats" | "profile" } };

const simpleScreens = ["/", "/favorites", "/backup", "/stats-form", "/profile", "/search", "/push"] as const;

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function parseDestination(payload: unknown): NotificationDestination {
  const data = record(payload);
  const screen = data.screen;
  if (typeof screen === "string") {
    if (simpleScreens.some((item) => item === screen)) {
      return { pathname: screen as SimpleScreen };
    }
    // Mendukung screen /player/[id] + playerId, atau /player/123.
    const match = /^\/player\/([A-Za-z0-9_-]+)$/.exec(screen);
    const rawId = screen === "/player/[id]" ? data.playerId ?? data.id : match?.[1];
    if (typeof rawId === "string" || typeof rawId === "number") {
      const id = String(rawId);
      if (/^[A-Za-z0-9_-]{1,128}$/.test(id)) {
        return { pathname: "/player/[id]", params: { id, tab: data.tab === "profile" ? "profile" : "stats" } };
      }
    }
  }
  return { pathname: "/" };
}

export function destinationLabel(destination: NotificationDestination): string {
  if (destination.pathname === "/player/[id]") return "Detail pemain (" + destination.params.id + ")";
  const labels: Record<SimpleScreen, string> = {
    "/": "Beranda", "/favorites": "Pemain favorit", "/backup": "Backup & restore",
    "/stats-form": "Tambah statistik", "/profile": "Profil", "/search": "Cari pemain", "/push": "Notifikasi",
  };
  return labels[destination.pathname];
}

export function toPayload(destination: NotificationDestination): Record<string, string> {
  return destination.pathname === "/player/[id]"
    ? { screen: destination.pathname, playerId: destination.params.id, tab: destination.params.tab }
    : { screen: destination.pathname };
}

export function parseDelay(value: string): number {
  if (!/^\d+$/.test(value.trim())) throw new Error("Masukkan detik dalam angka bulat.");
  const seconds = Number(value);
  if (!Number.isSafeInteger(seconds) || seconds < 1 || seconds > 86400) {
    throw new Error("Waktu pengingat harus 1–86400 detik.");
  }
  return seconds;
}

export function isExpoPushToken(value: string): boolean {
  return /^(ExpoPushToken|ExponentPushToken)\[[A-Za-z0-9_\-]+\]$/.test(value.trim());
}

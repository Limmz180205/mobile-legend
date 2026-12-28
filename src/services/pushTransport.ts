// HTTP ke Expo Push Service; tidak menganggap tiket sukses sebagai bukti pesan diterima HP.
export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data: Record<string, string>;
  channelId?: string;
  sound: "default";
  priority: "high";
}
export type PushReceipt = { status: "pending" | "ok" | "error"; message: string };
type ExpoResult = { status?: string; id?: string; message?: string; details?: { error?: string } };
type ExpoResponse = { data?: ExpoResult | ExpoResult[] | Record<string, ExpoResult>; errors?: { message?: string }[] };

async function post(path: string, payload: unknown, fetcher: typeof fetch): Promise<ExpoResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetcher("https://exp.host/--/api/v2/push/" + path, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const json = (await response.json()) as ExpoResponse;
    if (!response.ok || json.errors?.length) {
      throw new Error(json.errors?.[0]?.message || "Expo Push Service: HTTP " + response.status);
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}
function resultError(result: ExpoResult): string {
  return [result.details?.error, result.message].filter(Boolean).join(": ") || "Expo menolak pesan push.";
}
export async function sendPushMessage(message: PushMessage, fetcher = fetch): Promise<string> {
  const json = await post("send", message, fetcher);
  const result = (Array.isArray(json.data) ? json.data[0] : json.data) as ExpoResult | undefined;
  if (!result || result.status !== "ok" || !result.id) throw new Error(result ? resultError(result) : "Tiket push tidak ditemukan.");
  return result.id;
}
export async function checkPushReceipt(ticket: string, fetcher = fetch): Promise<PushReceipt> {
  const json = await post("getReceipts", { ids: [ticket] }, fetcher);
  const result = (json.data as Record<string, ExpoResult> | undefined)?.[ticket];
  if (!result) return { status: "pending", message: "Receipt belum tersedia. Coba periksa beberapa menit lagi." };
  if (result.status === "ok") return { status: "ok", message: "Expo melaporkan pesan diterima layanan FCM/APNs; periksa notifikasi di HP." };
  return { status: "error", message: resultError(result) };
}

// Pengirim dari komputer/server independen (Node.js 24), bukan notifikasi lokal.
// Token dikirim ke Expo hanya ketika script dijalankan secara eksplisit.
import { isExpoPushToken, parseDestination, toPayload } from "../src/utils/notificationPayload.ts";
import { checkPushReceipt, sendPushMessage } from "../src/services/pushTransport.ts";

const [arg, screen = "/favorites", playerId] = process.argv.slice(2);
try {
  if (arg === "--receipt") {
    if (screen === "/favorites") throw new Error("Sertakan ID tiket setelah --receipt.");
    const receipt = await checkPushReceipt(screen);
    console.log(receipt.status + ": " + receipt.message);
    if (receipt.status === "error") process.exitCode = 1;
  } else {
    const token = arg || process.env.EXPO_PUSH_TOKEN || "";
    if (!isExpoPushToken(token)) {
      throw new Error('Penggunaan: npm run push:send -- "ExponentPushToken[...]" /favorites\nDetail: npm run push:send -- "ExpoPushToken[...]" "/player/[id]" 1\nReceipt: npm run push:send -- --receipt ID_TIKET');
    }
    const destination = parseDestination({ screen, playerId });
    const ticket = await sendPushMessage({
      to: token.trim(),
      title: "MLBB Stats Hub",
      body: "Waktunya cek statistik pemain dan pengingatmu.",
      data: toPayload(destination),
      channelId: "mlbb-reminders",
      sound: "default",
      priority: "high",
    });
    console.log("Tiket diterima Expo: " + ticket);
    console.log("Periksa banner di HP. Receipt dapat diminta dengan npm run push:send -- --receipt " + ticket);
  }
} catch (err) {
  console.error("Push gagal:", err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
}

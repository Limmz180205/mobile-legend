// Contract test: mengganti native module Expo dengan stub. Tidak mengklaim OS/FCM benar-benar mengirim.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
const calls = [];
const state = { granted: false, canAskAgain: true, requestGranted: true, device: true, scheduled: [], channelFails: true };
globalThis.__nativeNotificationTest = { state, calls };
const mockSources = {
  expo: 'export const isRunningInExpoGo = () => false;',
  "expo-constants": 'export default { expoConfig: {extra:{eas:{projectId:"example-id"}}} };',
  "expo-device": 'export const isDevice = true;',
  "react-native": 'export const Platform = { OS: "android" };',
  "expo-notifications": `
    const { state, calls } = globalThis.__nativeNotificationTest;
    export const AndroidImportance = { MAX: 5 };
    export const IosAuthorizationStatus = { AUTHORIZED:2, PROVISIONAL:3, EPHEMERAL:4 };
    export const SchedulableTriggerInputTypes = { TIME_INTERVAL:"timeInterval" };
    export function setNotificationHandler(h) { calls.push(["handler", h]); }
    export async function setNotificationChannelAsync(id, config) { calls.push(["channel", id, config]); if (state.channelFails) throw new Error("NullPointerException"); }
    export async function getPermissionsAsync() { calls.push(["getPermission"]); return {granted:state.granted,canAskAgain:state.canAskAgain}; }
    export async function requestPermissionsAsync() { calls.push(["requestPermission"]); state.granted=state.requestGranted; return {granted:state.granted,canAskAgain:state.canAskAgain}; }
    export async function getExpoPushTokenAsync(options) { calls.push(["token",options]); return {data:"ExpoPushToken[device-test]"}; }
    export async function scheduleNotificationAsync(req) { const id="id-"+(state.scheduled.length+1); calls.push(["schedule", req]); if(req.trigger?.seconds) state.scheduled.push({identifier:id, content:req.content}); return id; }
    export async function getAllScheduledNotificationsAsync() { return [...state.scheduled]; }
    export async function cancelScheduledNotificationAsync(id) { calls.push(["cancel",id]); state.scheduled=state.scheduled.filter(n=>n.identifier!==id); }
    export async function cancelAllScheduledNotificationsAsync() { calls.push(["cancelAll"]); state.scheduled=[]; }
  `,
};
const hook = registerHooks({
  resolve(specifier, context, next) {
    if (Object.hasOwn(mockSources, specifier)) return { shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(mockSources[specifier]) };
    if (specifier.endsWith("/notificationPayload")) return next(specifier + ".ts", context);
    return next(specifier, context);
  },
});
const service = await import("../src/services/notificationService.ts");
hook.deregister();
const dest = { pathname: "/favorites" };
test("foreground handler aktifkan banner, suara, dan daftar", async () => {
  const handler = calls.find(c => c[0] === "handler")[1];
  assert.deepEqual(await handler.handleNotification(), { shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false });
});
test("channel native gagal: izin tetap diperiksa dan trigger fallback digunakan", async () => {
  calls.length = 0;
  await service.scheduleLocalNotification("Review", "Cek", dest);
  assert.deepEqual(calls.map(c=>c[0]), ["channel", "getPermission", "requestPermission", "schedule"]);
  assert.equal(calls.at(-1)[1].trigger, null);
  state.channelFails = false;
  state.granted = false;
});
test("channel Android dibuat sebelum meminta izin; trigger instan benar", async () => {
  calls.length = 0;
  await service.scheduleLocalNotification("Review", "Cek favorit", dest);
  assert.deepEqual(calls.map(c=>c[0]), ["channel", "getPermission", "requestPermission", "schedule"]);
  assert.equal(calls[0][1], "mlbb-reminders");
  assert.equal(calls[0][2].importance, 5);
  assert.deepEqual(calls[3][1].trigger, { channelId: "mlbb-reminders" });
  assert.equal(calls[3][1].content.data.screen, "/favorites");
});
test("jadwalkan dua, batalkan satu menurut ID, batalkan semua", async () => {
  const first = await service.scheduleLocalNotification("Backup", "Simpan data", { pathname: "/backup" }, 10);
  const second = await service.scheduleLocalNotification("Favorit", "Cek", dest, 60);
  assert.equal((await service.listScheduledNotifications()).length, 2);
  assert.equal(calls.filter(c => c[0] === "schedule").at(-1)[1].trigger.seconds, 60);
  await service.cancelScheduledNotification(first);
  assert.deepEqual((await service.listScheduledNotifications()).map(n => n.identifier), [second]);
  await service.cancelAllScheduledNotifications();
  assert.deepEqual(await service.listScheduledNotifications(), []);
});
test("izin ditolak tidak menjadwalkan atau memunculkan prompt berulang", async () => {
  calls.length=0;
  state.granted=false; state.canAskAgain=false;
  await assert.rejects(service.scheduleLocalNotification("Review", "Cek", dest), /Izin notifikasi ditolak/);
  assert.equal(calls.some(c=>c[0]==="schedule" || c[0]==="requestPermission"), false);
  state.canAskAgain=true; state.requestGranted=false;
  await assert.rejects(service.registerForPushNotificationsAsync(), /Izin notifikasi ditolak/);
  assert.equal(calls.some(c=>c[0]==="token"), false);
});
test("token didapatkan dengan projectId setelah izin berhasil", async () => {
  state.requestGranted=true;
  assert.equal(await service.registerForPushNotificationsAsync(), "ExpoPushToken[device-test]");
  assert.deepEqual(calls.find(c => c[0]==="token")[1], { projectId: "example-id" });
});
test("judul/pesan kosong dan delay salah tidak dikirim ke native", async () => {
  calls.length=0;
  await assert.rejects(service.scheduleLocalNotification("", "Cek", dest), /wajib/);
  await assert.rejects(service.scheduleLocalNotification("Cek", "Cek", dest, -1), /86400/);
  assert.deepEqual(calls, []);
});

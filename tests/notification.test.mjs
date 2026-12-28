import test from "node:test";
import assert from "node:assert/strict";
import { parseDestination, toPayload, parseDelay, isExpoPushToken, destinationLabel } from "../src/utils/notificationPayload.ts";
import { sendPushMessage, checkPushReceipt } from "../src/services/pushTransport.ts";

test("tujuan semua layar yang sah", () => {
  for (const screen of ["/", "/favorites", "/backup", "/stats-form", "/profile", "/search", "/push"]) {
    assert.deepEqual(parseDestination({ screen }), { pathname: screen });
  }
});
test("detail pemain menerima ID numerik, UUID serta tab profil", () => {
  for (const id of [1, "g1", "c1f43061-6f10-4d9f-a22b-4aaaee733b02"]) {
    const dest = parseDestination({ screen: "/player/[id]", playerId: id, tab: "profile" });
    assert.deepEqual(dest, { pathname: "/player/[id]", params: { id: String(id), tab: "profile" } });
    assert.deepEqual(parseDestination(toPayload(dest)), dest);
    assert.match(destinationLabel(dest), /Detail pemain/);
  }
  assert.deepEqual(parseDestination({ screen: "/player/123" }), { pathname: "/player/[id]", params: { id: "123", tab: "stats" } });
});
test("payload kosong, rusak atau tidak diizinkan menuju beranda", () => {
  for (const data of [null, false, {}, [], { screen: "https://evil.example" }, { screen: "/login" }, { screen: "/player/[id]" }, { screen: "/player/[id]", playerId: "../backup" }, { screen: "/player/no?query" }]) {
    assert.deepEqual(parseDestination(data), { pathname: "/" });
  }
});
test("validasi waktu pengingat", () => {
  assert.equal(parseDelay("10"), 10);
  assert.equal(parseDelay(" 86400 "), 86400);
  for (const bad of ["", "0", "-2", "1.5", "1e3", "86401", "abc", "99999999999"]) assert.throws(() => parseDelay(bad));
});
test("validasi token Expo", () => {
  assert.equal(isExpoPushToken("ExponentPushToken[abc_123-abc]"), true);
  assert.equal(isExpoPushToken("ExpoPushToken[abc]"), true);
  for (const invalid of ["", "fake", "ExpoPushToken[]", "ExpoPushToken[not valid]"]) assert.equal(isExpoPushToken(invalid), false);
});

const message = { to: "ExpoPushToken[test]", title: "Test", body: "Review", data: { screen: "/favorites" }, channelId: "mlbb-reminders", sound: "default", priority: "high" };
const response = (payload, status = 200) => async () => new Response(JSON.stringify(payload), { status });
test("HTTP send POST dengan payload dan ID tiket nyata dari respons", async () => {
  const ticket = await sendPushMessage(message, async (url, init) => {
    assert.equal(url, "https://exp.host/--/api/v2/push/send");
    assert.equal(init.method, "POST");
    assert.deepEqual(JSON.parse(init.body), message);
    return new Response(JSON.stringify({ data: { status: "ok", id: "ticket-1" } }));
  });
  assert.equal(ticket, "ticket-1");
});
test("tiket error dan HTTP failure dilaporkan", async () => {
  await assert.rejects(sendPushMessage(message, response({ data: { status: "error", details: { error: "DeviceNotRegistered" }, message: "token invalid" } })), /DeviceNotRegistered/);
  await assert.rejects(sendPushMessage(message, response({ errors: [{ message: "Unauthorized" }] }, 401)), /Unauthorized/);
  await assert.rejects(sendPushMessage(message, response({ data: {} })));
});
test("receipt pending, berhasil, gagal", async () => {
  assert.equal((await checkPushReceipt("t", response({ data: {} }))).status, "pending");
  assert.equal((await checkPushReceipt("t", response({ data: { t: { status: "ok" } } }))).status, "ok");
  const failed = await checkPushReceipt("t", response({ data: { t: { status: "error", details: { error: "InvalidCredentials" } } } }));
  assert.equal(failed.status, "error");
  assert.match(failed.message, /InvalidCredentials/);
});

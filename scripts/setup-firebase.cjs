// Jalankan setelah mengunduh google-services.json dari Firebase Console.
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const configPath = path.join(root, "app.json");
try {
  const firebase = JSON.parse(fs.readFileSync(path.join(root, "google-services.json"), "utf8"));
  const app = JSON.parse(fs.readFileSync(configPath, "utf8"));
  const pkg = app.expo.android.package;
  if (!firebase.client?.some((item) => item.client_info?.android_client_info?.package_name === pkg)) {
    throw new Error("Package di google-services.json harus sama dengan " + pkg + ".");
  }
  app.expo.android.googleServicesFile = "./google-services.json";
  fs.writeFileSync(configPath, JSON.stringify(app, null, 2) + "\n");
  console.log("Firebase client dikonfigurasi. Unggah service account FCM V1 melalui EAS credentials; jangan masukkan service account ke aplikasi.");
} catch (error) {
  console.error("Setup Firebase gagal:", error.message);
  process.exitCode = 1;
}

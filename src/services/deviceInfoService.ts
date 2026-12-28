import * as Device from "expo-device";
import { Platform } from "react-native";

export interface DeviceMetadata {
  brand: string;
  manufacturer: string;
  modelName: string;
  deviceName: string;
  osName: string;
  osVersion: string;
  deviceTypeLabel: string;
  isRealDevice: boolean;
  summaryLabel: string;
}

function mapDeviceType(type: Device.DeviceType): string {
  switch (type) {
    case Device.DeviceType.PHONE:
      return "Ponsel";
    case Device.DeviceType.TABLET:
      return "Tablet";
    case Device.DeviceType.DESKTOP:
      return "Desktop";
    case Device.DeviceType.TV:
      return "TV";
    default:
      return "Tidak Diketahui";
  }
}

/**
 * Mengambil informasi perangkat keras dan sistem operasi menggunakan expo-device.
 */
export async function getDeviceMetadata(): Promise<DeviceMetadata> {
  let detectedType = Device.deviceType ?? Device.DeviceType.UNKNOWN;
  try {
    detectedType = await Device.getDeviceTypeAsync();
  } catch {
    // Fallback ke Device.deviceType jika async check tidak tersedia
  }

  const brand = Device.brand || "-";
  const manufacturer = Device.manufacturer || "-";
  const modelName = Device.modelName || (Platform.OS === "web" ? "Web Browser" : "-");
  const deviceName = Device.deviceName || modelName;
  const osName = Device.osName || Platform.OS;
  const osVersion = Device.osVersion || "-";
  const deviceTypeLabel = mapDeviceType(detectedType);

  const deviceTitle =
    brand !== "-" && modelName !== "-"
      ? `${brand} ${modelName}`
      : modelName !== "-"
        ? modelName
        : osName;

  const summaryLabel = `${deviceTitle} (${osName} ${osVersion})`.trim();

  return {
    brand,
    manufacturer,
    modelName,
    deviceName,
    osName,
    osVersion,
    deviceTypeLabel,
    isRealDevice: Device.isDevice,
    summaryLabel,
  };
}

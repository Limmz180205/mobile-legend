import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

/**
 * Wrapper aman untuk expo-haptics (Taptic Engine iOS / Vibrator Android).
 * Menghindari error pada platform web atau perangkat tanpa motor getar.
 */
export async function triggerSelectionHaptic(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    await Haptics.selectionAsync();
  } catch {
    // Abaikan jika perangkat tidak mendukung haptic
  }
}

export async function triggerImpactHaptic(
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light
): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    await Haptics.impactAsync(style);
  } catch {
    // Abaikan jika perangkat tidak mendukung haptic
  }
}

export async function triggerSuccessHaptic(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Abaikan jika perangkat tidak mendukung haptic
  }
}

export async function triggerWarningHaptic(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  } catch {
    // Abaikan jika perangkat tidak mendukung haptic
  }
}

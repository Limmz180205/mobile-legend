import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export function DevicePage({ title, children }: { title: string; children: ReactNode }) {
  return <ScrollView style={deviceStyles.page} contentContainerStyle={deviceStyles.content}><Text style={deviceStyles.title}>{title}</Text>{children}</ScrollView>;
}
export function DeviceButton({ title, onPress, disabled = false }: { title: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[deviceStyles.button, disabled && { opacity: 0.45 }]}><Text style={deviceStyles.buttonText}>{title}</Text></Pressable>;
}
export function DeviceMessage({ children }: { children: ReactNode }) {
  return <Text selectable style={deviceStyles.text}>{children}</Text>;
}
export function DeviceBusy() { return <View><ActivityIndicator color="#facc15" /></View>; }
export const deviceStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0b1020' },
  content: { padding: 18, paddingBottom: 40, gap: 14 },
  title: { color: '#facc15', fontSize: 24, fontWeight: 'bold' },
  text: { color: '#e2e8f0', fontSize: 15, lineHeight: 22 },
  button: { backgroundColor: '#facc15', padding: 13, borderRadius: 10, alignItems: 'center' },
  buttonText: { color: '#0b1020', fontWeight: 'bold', fontSize: 15 },
  panel: { padding: 14, borderRadius: 10, backgroundColor: '#151c34', gap: 10 },
});

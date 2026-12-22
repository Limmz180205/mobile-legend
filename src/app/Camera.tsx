import { CameraType, CameraView, useCameraPermissions } from "expo-camera";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

export default function CameraScreen() {
    const [permission, requestPermission] = useCameraPermissions();
    const [facing, setFacing] = useState<CameraType>("back");

    function toggleCameraFacing() {
        setFacing((current) => (current === "back" ? "front" : "back"));
    }

    if (!permission) {
        return (
            <View style={styles.permissionContainer}>
                <Text style={styles.permissionText}>Memeriksa permission kamera...</Text>
            </View>
        );
    }

    if (!permission.granted) {
        return (
            <View style={styles.permissionContainer}>
                <Text style={styles.permissionText}>
                    Aplikasi membutuhkan akses kamera
                </Text>
                <Pressable style={styles.permissionButton} onPress={requestPermission}>
                    <Text style={styles.buttonText}>Izinkan Kamera</Text>
                </Pressable>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <CameraView style={styles.camera} facing={facing} />
            <View style={styles.controls}>
                <Pressable style={styles.switchButton} onPress={toggleCameraFacing}>
                    <Text style={styles.buttonText}>Ganti Kamera</Text>
                </Pressable>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#000000",
    },
    camera: {
        flex: 1,
    },
    controls: {
        position: "absolute",
        bottom: 40,
        left: 24,
        right: 24,
        alignItems: "center",
    },
    switchButton: {
        backgroundColor: "#1f1f1f",
        paddingVertical: 14,
        paddingHorizontal: 28,
        borderRadius: 10,
    },
    permissionContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 24,
        backgroundColor: "#f5f5f5",
    },
    permissionText: {
        fontSize: 16,
        color: "#222222",
        marginBottom: 16,
        textAlign: "center",
    },
    permissionButton: {
        backgroundColor: "#1f1f1f",
        paddingVertical: 14,
        paddingHorizontal: 24,
        borderRadius: 10,
    },
    buttonText: {
        color: "#ffffff",
        fontSize: 16,
        fontWeight: "600",
    },
});